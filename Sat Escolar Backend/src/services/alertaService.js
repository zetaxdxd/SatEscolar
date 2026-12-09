const { query } = require("../config/postgres");
const casoService = require("./casoService");
const protocoloService = require("./protocoloService");
const notificacionService = require("./notificacionService");
const { crearNotificacion } = notificacionService;

const TIPO_LEGACY = {
  acoso_escolar: "agresion",
  violencia_escolar_psi_fisica: "agresion",
  violencia_armas: "agresion",
  violencia_sexual_escolar: "otro",
  violencia_personal_ie_psi_fisica: "agresion",
  violencia_sexual_personal_ie: "otro",
  violencia_familiar_otra: "otro"
};

function tipoIncidencia(categoria) {
  return TIPO_LEGACY[categoria?.codigo] || "otro";
}

function textoCategoria(categoria) {
  return categoria?.nombre || "Situación reportada";
}

function validarArchivos(archivos) {
  if (!Array.isArray(archivos)) return [];
  return archivos.slice(0, 3).map(a => ({
    nombre: String(a?.nombre || a?.nombre_archivo || "evidencia").slice(0, 220),
    tipo: String(a?.tipo || a?.tipo_mime || "application/octet-stream").slice(0, 100),
    base64: String(a?.base64 || a?.contenido_base64 || "")
  })).filter(a => a.base64);
}

async function obtenerEstudianteDelColegio(estudianteId, colegioId) {
  const r = await query(
    `SELECT e.*, s.nombre AS seccion, s.nivel, s.grado, s.letra, s.colegio_id
     FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id
     WHERE e.id = $1 AND e.activo = TRUE AND s.colegio_id = $2`,
    [Number(estudianteId), Number(colegioId)]
  );
  return r.rows[0] || null;
}

async function crearAlertaDocente({
  colegio,
  estudianteId,
  categoriaCodigo,
  subcategoria = null,
  descripcion,
  docenteNombre = null,
  docenteCorreo = null,
  docenteId = null,
  creadoPor = null,
  fechaIncidencia = null,
  gravedad = "media",
  acciones = null,
  requiereDenuncia = false,
  testigos = null,
  lugar = null,
  archivos = [],
  ip = null
}) {
  const colegioId = colegio?.id || 1;
  if (!estudianteId) {
    const e = new Error("Debes seleccionar al estudiante");
    e.status = 400;
    throw e;
  }
  if (!String(descripcion || "").trim() || String(descripcion).trim().length < 10) {
    const e = new Error("Describe lo ocurrido con al menos 10 caracteres");
    e.status = 400;
    throw e;
  }
  const estudiante = await obtenerEstudianteDelColegio(estudianteId, colegioId);
  if (!estudiante) {
    const e = new Error("El estudiante no pertenece al colegio seleccionado");
    e.status = 404;
    throw e;
  }
  const categoria = await protocoloService.obtenerCategoria(categoriaCodigo);
  if (!categoria) {
    const e = new Error("Selecciona una categoría del protocolo");
    e.status = 400;
    throw e;
  }
  const reglas = protocoloService.reglas(categoria);
  const prioridad = gravedad === "critica"
    ? "critica"
    : gravedad === "alta"
      ? (reglas.prioridad === "critica" ? "critica" : "alta")
      : (reglas.prioridad || "media");

  const inc = await query(
    `INSERT INTO incidencias
      (estudiante_id, colegio_id, tipo, categoria_protocolo, subcategoria, descripcion,
       creado_por, docente_id, creado_por_nombre, creado_por_correo, fecha_incidencia,
       origen, gravedad, acciones_inmediatas, requiere_denuncia, derivada_director,
       testigos, lugar, alerta_director, estado_revision)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,COALESCE($11::date, CURRENT_DATE),
             'alerta_docente',$12,$13,$14,$15,$16,$17,$18,'pendiente')
     RETURNING *`,
    [estudiante.id, colegioId, tipoIncidencia(categoria), categoria.codigo, subcategoria,
     String(descripcion).trim(), creadoPor, docenteId, docenteNombre, docenteCorreo,
     fechaIncidencia || null, gravedad, acciones, Boolean(requiereDenuncia || reglas.requiere_denuncia),
     Boolean(reglas.alerta_director || categoria.codigo.includes("sexual")), testigos, lugar,
     Boolean(reglas.alerta_director || categoria.codigo.includes("sexual"))]
  );
  const incidencia = inc.rows[0];

  for (const a of validarArchivos(archivos)) {
    await query(
      `INSERT INTO incidencia_archivos (incidencia_id, nombre_archivo, tipo_mime, contenido_base64)
       VALUES ($1,$2,$3,$4)`,
      [incidencia.id, a.nombre, a.tipo, a.base64]
    );
  }

  let caso = null;
  let reutilizado = false;
  if (reglas.genera_caso) {
    const resultado = await casoService.crearCasoDesdeIncidencia({
      estudianteId: estudiante.id,
      colegioId,
      incidenciaId: incidencia.id,
      descripcion: `${textoCategoria(categoria)}: ${String(descripcion).trim()}`.slice(0, 2000),
      origen: "alerta_docente",
      prioridad,
      creadoPor,
      docenteId,
      plazoHoras: reglas.plazo_horas
    });
    caso = resultado.caso;
    reutilizado = resultado.reutilizado;
  } else {
    await query(
      `UPDATE incidencias SET derivada_director = TRUE, estado_revision = 'derivada' WHERE id = $1`,
      [incidencia.id]
    );
  }

  const mensajeBase = `${docenteNombre || "Un docente"} reportó ${textoCategoria(categoria).toLowerCase()} de ${estudiante.nombres} ${estudiante.apellidos} (${estudiante.seccion}).${caso ? ` Caso ${caso.codigo}.` : " Derivado a dirección."}`;
  const esSexual = categoria.codigo.includes("sexual");
  const notificaciones = [];

  if (esSexual) {
    const n = await notificacionService.notificarRoles({
      colegioId,
      roles: ["director"],
      tipo: "alerta_protocolo",
      titulo: "Alerta reservada de protocolo",
      mensaje: mensajeBase,
      incidenciaId: incidencia.id,
      casoId: caso?.id || null
    });
    notificaciones.push(...n);
  } else {
    const n = await notificacionService.notificarRoles({
      colegioId,
      roles: ["psicologo"],
      tipo: "alerta_docente",
      titulo: "Nueva alerta docente",
      mensaje: mensajeBase,
      incidenciaId: incidencia.id,
      casoId: caso?.id || null
    });
    notificaciones.push(...n);
    if (reglas.alerta_director) {
      const nd = await notificacionService.notificarRoles({
        colegioId,
        roles: ["director"],
        tipo: "alerta_protocolo",
        titulo: "Alerta de protocolo para dirección",
        mensaje: mensajeBase,
        incidenciaId: incidencia.id,
        casoId: caso?.id || null
      });
      notificaciones.push(...nd);
    }
  }

  if (docenteId) {
    const confirmacion = await crearNotificacion({
      docenteId,
      colegioId,
      tipo: "alerta_confirmada",
      titulo: "Alerta registrada",
      mensaje: `Tu alerta fue registrada. ${caso ? `Caso ${caso.codigo}.` : "Fue derivada a dirección."}`,
      casoId: caso?.id || null,
      incidenciaId: incidencia.id,
      email: docenteCorreo,
      enviarEmail: Boolean(docenteCorreo)
    });
    notificaciones.push(confirmacion);
  }

  await query(
    `INSERT INTO auditoria_accesos (usuario_id, rol, accion, estudiante_id, detalle)
     VALUES ($1,$2,'alerta_docente',$3,$4)`,
    [creadoPor, docenteId ? "docente" : "publico", estudiante.id,
     `IP ${ip || "-"} · ${categoria.codigo} · incidencia ${incidencia.id}${caso ? ` · caso ${caso.codigo}` : ""}`]
  ).catch(() => {});

  return {
    incidencia,
    caso,
    reutilizado,
    categoria: { codigo: categoria.codigo, nombre: categoria.nombre },
    reglas,
    notificaciones: notificaciones.length
  };
}

async function listarAlertas({ colegioId = 1, categoria = null, estado = null, estudianteId = null, q = null, incluirReservadas = true, page = 1, limit = 40 } = {}) {
  const params = [Number(colegioId)];
  const where = ["i.colegio_id = $1"];
  if (categoria) { params.push(categoria); where.push(`i.categoria_protocolo = $${params.length}`); }
  if (estado) { params.push(estado); where.push(`i.estado_revision = $${params.length}`); }
  if (estudianteId) { params.push(Number(estudianteId)); where.push(`i.estudiante_id = $${params.length}`); }
  if (!incluirReservadas) where.push("(i.categoria_protocolo IS NULL OR i.categoria_protocolo NOT LIKE '%sexual%')");
  if (q && String(q).trim()) {
    params.push(`%${String(q).trim()}%`);
    where.push(`(e.nombres ILIKE $${params.length} OR e.apellidos ILIKE $${params.length} OR i.descripcion ILIKE $${params.length})`);
  }
  const pagina = Math.max(1, Number(page) || 1);
  const porPagina = Math.min(100, Math.max(1, Number(limit) || 40));
  params.push(porPagina, (pagina - 1) * porPagina);
  const r = await query(
    `SELECT i.*, e.nombres, e.apellidos, e.correo, s.nombre AS seccion,
            s.nivel, s.grado, s.letra, c.codigo AS caso_codigo, c.estado_flujo AS caso_estado,
            (SELECT COUNT(*)::int FROM incidencia_archivos a WHERE a.incidencia_id = i.id) AS total_archivos
     FROM incidencias i
     JOIN estudiantes e ON e.id = i.estudiante_id
     JOIN secciones s ON s.id = e.seccion_id
     LEFT JOIN casos_seguimiento c ON c.id = i.caso_id
     WHERE ${where.join(" AND ")}
     ORDER BY i.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  const total = await query(
    `SELECT COUNT(*)::int AS total FROM incidencias i
     JOIN estudiantes e ON e.id = i.estudiante_id
     WHERE ${where.join(" AND ")}`,
    params.slice(0, params.length - 2)
  );
  return { alertas: r.rows, total: total.rows[0]?.total || 0, pagina, paginas: Math.ceil((total.rows[0]?.total || 0) / porPagina) };
}

async function obtenerAlerta(id, colegioId = 1) {
  const r = await query(
    `SELECT i.*, e.nombres, e.apellidos, e.correo, s.nombre AS seccion, s.nivel, s.grado, s.letra,
            c.codigo AS caso_codigo, c.estado_flujo AS caso_estado
     FROM incidencias i
     JOIN estudiantes e ON e.id = i.estudiante_id
     JOIN secciones s ON s.id = e.seccion_id
     LEFT JOIN casos_seguimiento c ON c.id = i.caso_id
     WHERE i.id = $1 AND i.colegio_id = $2`,
    [Number(id), Number(colegioId)]
  );
  if (!r.rows[0]) return null;
  const archivos = await query(
    `SELECT id, nombre_archivo, tipo_mime, created_at,
            CASE WHEN tipo_mime LIKE 'image/%' THEN contenido_base64 ELSE NULL END AS preview_base64
     FROM incidencia_archivos WHERE incidencia_id = $1`,
    [Number(id)]
  );
  return { alerta: r.rows[0], archivos: archivos.rows };
}

async function actualizarRevision(id, estado, colegioId = 1, actor = null) {
  const permitidos = new Set(["pendiente", "revisada", "derivada", "cerrada"]);
  const nuevo = String(estado || "").toLowerCase();
  if (!permitidos.has(nuevo)) {
    const e = new Error("Estado de revisión inválido");
    e.status = 400;
    throw e;
  }
  const r = await query(
    `UPDATE incidencias SET estado_revision = $3
     WHERE id = $1 AND colegio_id = $2 RETURNING *`,
    [Number(id), Number(colegioId), nuevo]
  );
  if (!r.rows[0]) {
    const e = new Error("Alerta no encontrada");
    e.status = 404;
    throw e;
  }
  await query(
    `INSERT INTO auditoria_accesos (usuario_id, rol, accion, estudiante_id, detalle)
     VALUES ($1,'psicologo','alerta_revision',$2,$3)`,
    [actor, r.rows[0].estudiante_id, `incidencia ${id} → ${nuevo}`]
  ).catch(() => {});
  return r.rows[0];
}

async function resumenAlertas(colegioId = 1, { incluirReservadas = true } = {}) {
  const filtro = incluirReservadas ? "" : "AND (categoria_protocolo IS NULL OR categoria_protocolo NOT LIKE '%sexual%')";
  const r = await query(
    `SELECT COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE estado_revision = 'pendiente')::int AS pendientes,
            COUNT(*) FILTER (WHERE derivada_director = TRUE)::int AS derivadas_director,
            COUNT(*) FILTER (WHERE categoria_protocolo LIKE '%sexual%')::int AS reservadas,
            COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::int AS ultima_semana
     FROM incidencias WHERE colegio_id = $1 ${filtro}`,
    [Number(colegioId)]
  );
  return r.rows[0];
}

async function buscarEstudiantesPublico(colegioId, q) {
  const term = String(q || "").trim();
  if (term.length < 3) return [];
  const r = await query(
    `SELECT e.id, e.nombres, e.apellidos, s.nombre AS seccion, s.nivel, s.grado, s.letra
     FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id
     WHERE s.colegio_id = $1 AND e.activo = TRUE
       AND (e.nombres ILIKE $2 OR e.apellidos ILIKE $2 OR (e.nombres || ' ' || e.apellidos) ILIKE $2)
     ORDER BY e.apellidos, e.nombres LIMIT 20`,
    [Number(colegioId), `%${term}%`]
  );
  return r.rows;
}

module.exports = {
  crearAlertaDocente,
  listarAlertas,
  obtenerAlerta,
  actualizarRevision,
  resumenAlertas,
  buscarEstudiantesPublico
};
