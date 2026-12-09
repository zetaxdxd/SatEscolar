const { query } = require("../config/postgres");

const ESTADOS_FLUJO = new Set(["nuevo", "asignado", "en_atencion", "derivado", "cerrado"]);
const PRIORIDADES = new Set(["baja", "media", "alta", "critica"]);

function normalizarPrioridad(valor) {
  const p = String(valor || "").toLowerCase();
  return PRIORIDADES.has(p) ? p : "media";
}

function estadoLegacy(estadoFlujo) {
  if (estadoFlujo === "cerrado") return "cerrado";
  if (estadoFlujo === "nuevo") return "abierto";
  return "en_seguimiento";
}

async function buscarCasoActivo(estudianteId) {
  const r = await query(
    `SELECT * FROM casos_seguimiento
     WHERE estudiante_id = $1 AND estado IN ('abierto', 'en_seguimiento')
     ORDER BY fecha_actualizacion DESC LIMIT 1`,
    [estudianteId]
  );
  return r.rows[0] || null;
}

async function crearCasoDesdeIncidencia({
  estudianteId,
  colegioId = 1,
  incidenciaId = null,
  descripcion = null,
  origen = "alerta_docente",
  prioridad = "media",
  creadoPor = null,
  docenteId = null,
  plazoHoras = 72
}) {
  const existente = await buscarCasoActivo(estudianteId);
  if (existente) {
    const r = await query(
      `UPDATE casos_seguimiento
       SET fecha_actualizacion = NOW(),
           nivel_prioridad = CASE
             WHEN nivel_prioridad = 'critica' THEN 'critica'
             WHEN $2 = 'critica' THEN 'critica'
             WHEN nivel_prioridad = 'alta' THEN 'alta'
             WHEN $2 = 'alta' THEN 'alta'
             ELSE nivel_prioridad END,
           descripcion = COALESCE(descripcion, $3)
       WHERE id = $1 RETURNING *`,
      [existente.id, normalizarPrioridad(prioridad), descripcion]
    );
    if (incidenciaId) {
      await query(`UPDATE incidencias SET caso_id = $1 WHERE id = $2`, [existente.id, incidenciaId]);
    }
    return { caso: r.rows[0], reutilizado: true };
  }

  const r = await query(
    `INSERT INTO casos_seguimiento
      (estudiante_id, psicologo_id, colegio_id, estado, estado_flujo, nivel_prioridad,
       origen, incidencia_id, descripcion, creado_por, docente_id, plazo_atencion, fecha_actualizacion)
     VALUES ($1, NULL, $2, 'abierto', 'nuevo', $3, $4, $5, $6, $7, $8,
             NOW() + ($9::text || ' hours')::interval, NOW())
     RETURNING *`,
    [estudianteId, colegioId, normalizarPrioridad(prioridad), origen, incidenciaId, descripcion, creadoPor, docenteId, Number(plazoHoras) || 72]
  );
  if (incidenciaId) {
    await query(`UPDATE incidencias SET caso_id = $1 WHERE id = $2`, [r.rows[0].id, incidenciaId]);
  }
  return { caso: r.rows[0], reutilizado: false };
}

async function asignarCaso(casoId, psicologoId, { prioridad, plazoHoras, actorId } = {}) {
  const ps = await query(
    `SELECT p.* FROM psicologos p
     JOIN casos_seguimiento c ON c.colegio_id = p.colegio_id
     WHERE p.id = $1 AND p.activo = TRUE AND c.id = $2`,
    [Number(psicologoId), Number(casoId)]
  );
  if (!ps.rows[0]) {
    const error = new Error("El psicólogo no existe, no está activo o pertenece a otro colegio");
    error.status = 400;
    throw error;
  }
  const r = await query(
    `UPDATE casos_seguimiento
     SET psicologo_id = $2,
         estado = 'en_seguimiento',
         estado_flujo = 'asignado',
         nivel_prioridad = COALESCE($3::varchar, nivel_prioridad),
         asignado_en = NOW(),
         plazo_atencion = NOW() + (COALESCE($4, 72)::text || ' hours')::interval,
         fecha_actualizacion = NOW()
     WHERE id = $1
     RETURNING *`,
    [Number(casoId), Number(psicologoId), prioridad ? normalizarPrioridad(prioridad) : null, Number(plazoHoras) || 72]
  );
  if (!r.rows[0]) {
    const error = new Error("Caso no encontrado");
    error.status = 404;
    throw error;
  }
  return r.rows[0];
}

async function cambiarEstadoCaso(casoId, estadoFlujo, motivo = null, actorId = null) {
  const estado = String(estadoFlujo || "").toLowerCase();
  if (!ESTADOS_FLUJO.has(estado)) {
    const error = new Error("estado_flujo inválido");
    error.status = 400;
    throw error;
  }
  const r = await query(
    `UPDATE casos_seguimiento
     SET estado_flujo = $2::varchar,
         estado = $3::varchar,
         motivo_cierre = CASE WHEN $2::varchar = 'cerrado' THEN $4::text ELSE motivo_cierre END,
         cerrado_en = CASE WHEN $2::varchar = 'cerrado' THEN NOW() ELSE NULL END,
         fecha_actualizacion = NOW()
     WHERE id = $1
     RETURNING *`,
    [Number(casoId), estado, estadoLegacy(estado), motivo || null]
  );
  if (!r.rows[0]) {
    const error = new Error("Caso no encontrado");
    error.status = 404;
    throw error;
  }
  return r.rows[0];
}

async function registrarAccion(casoId, {
  psicologoId = null,
  creadoPor = null,
  docenteId = null,
  tipoIntervencion,
  descripcion,
  acuerdos = null,
  proximaFecha = null,
  evidenciaBase64 = null,
  evidenciaTipo = null,
  evidenciaNombre = null
}) {
  const caso = await query("SELECT * FROM casos_seguimiento WHERE id = $1", [Number(casoId)]);
  const c = caso.rows[0];
  if (!c) {
    const error = new Error("Caso no encontrado");
    error.status = 404;
    throw error;
  }
  if (!String(descripcion || "").trim()) {
    const error = new Error("La descripción de la acción es obligatoria");
    error.status = 400;
    throw error;
  }
  const psicologo = psicologoId || c.psicologo_id || null;
  const r = await query(
    `INSERT INTO seguimientos_psicopedagogicos
      (caso_id, estudiante_id, psicologo_id, creado_por, docente_id, tipo_intervencion, descripcion,
       acuerdos, proxima_fecha, evidencia_base64, evidencia_tipo, evidencia_nombre)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     RETURNING *`,
    [Number(casoId), c.estudiante_id, psicologo, creadoPor, docenteId, String(tipoIntervencion || "Seguimiento"),
     String(descripcion).trim(), acuerdos || null, proximaFecha || null,
     evidenciaBase64 || null, evidenciaTipo || null, evidenciaNombre || null]
  );
  await query(
    `UPDATE casos_seguimiento
     SET estado_flujo = CASE WHEN estado_flujo IN ('nuevo','asignado') THEN 'en_atencion' ELSE estado_flujo END,
         estado = CASE WHEN estado = 'abierto' THEN 'en_seguimiento' ELSE estado END,
         fecha_actualizacion = NOW()
     WHERE id = $1`,
    [Number(casoId)]
  );
  return r.rows[0];
}

async function crearDerivacionCaso(casoId, {
  destino,
  tipo = "interna",
  motivo,
  informe = null,
  institucion = null,
  contacto = null,
  referencia = null,
  archivos = [],
  origenId = null,
  docenteId = null,
  origenRol = null,
  origenNombre = null
}) {
  const casoRes = await query(
    `SELECT c.*, s.colegio_id AS colegio_id FROM casos_seguimiento c
     JOIN estudiantes e ON e.id = c.estudiante_id
     JOIN secciones s ON s.id = e.seccion_id
     WHERE c.id = $1`,
    [Number(casoId)]
  );
  const caso = casoRes.rows[0];
  if (!caso) {
    const error = new Error("Caso no encontrado");
    error.status = 404;
    throw error;
  }
  const destinoFinal = tipo === "externa" ? "externa" : destino;
  if (!["psicologo", "tutor", "direccion", "externa"].includes(destinoFinal)) {
    const error = new Error("Destino de derivación inválido");
    error.status = 400;
    throw error;
  }
  if (!String(motivo || "").trim()) {
    const error = new Error("El motivo de derivación es obligatorio");
    error.status = 400;
    throw error;
  }
  const expediente = { caso_id: caso.id, codigo: caso.codigo, fecha: new Date().toISOString() };
  const r = await query(
    `INSERT INTO derivaciones
      (caso_id, colegio_id, incidencia_id, estudiante_id, origen_id, docente_id, origen_rol, origen_nombre, destino, tipo,
       motivo, informe, institucion, contacto, referencia, archivos, estado, expediente)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'pendiente',$17)
     RETURNING *`,
    [caso.id, caso.colegio_id, caso.incidencia_id || null, caso.estudiante_id,
     origenId, docenteId, origenRol, origenNombre, destinoFinal, tipo === "externa" ? "externa" : "interna",
     String(motivo).trim(), informe || null, institucion || null, contacto || null,
     referencia || null, JSON.stringify(archivos || []), JSON.stringify(expediente)]
  );
  await query(
    `UPDATE casos_seguimiento SET estado_flujo = 'derivado', estado = 'en_seguimiento', fecha_actualizacion = NOW() WHERE id = $1`,
    [caso.id]
  );
  return r.rows[0];
}

async function listarCasos({ colegioId = 1, estado = null, prioridad = null, psicologoId = null, q = null, page = 1, limit = 30 } = {}) {
  const params = [Number(colegioId)];
  const where = ["c.colegio_id = $1"];
  if (estado) { params.push(String(estado)); where.push(`c.estado_flujo = $${params.length}`); }
  if (prioridad) { params.push(String(prioridad)); where.push(`c.nivel_prioridad = $${params.length}`); }
  if (psicologoId) { params.push(Number(psicologoId)); where.push(`c.psicologo_id = $${params.length}`); }
  if (q && String(q).trim()) {
    params.push(`%${String(q).trim()}%`);
    where.push(`(e.nombres ILIKE $${params.length} OR e.apellidos ILIKE $${params.length} OR e.correo ILIKE $${params.length} OR c.codigo ILIKE $${params.length})`);
  }
  const pagina = Math.max(1, Number(page) || 1);
  const porPagina = Math.min(100, Math.max(1, Number(limit) || 30));
  params.push(porPagina, (pagina - 1) * porPagina);
  const r = await query(
    `SELECT c.*, e.nombres, e.apellidos, e.correo, s.nombre AS seccion, s.nivel, s.grado, s.letra,
            p.nombres AS psicologo_nombres, p.apellidos AS psicologo_apellidos,
            (SELECT COUNT(*)::int FROM seguimientos_psicopedagogicos sp WHERE sp.caso_id = c.id) AS total_acciones,
            (SELECT MAX(sp.fecha_intervencion) FROM seguimientos_psicopedagogicos sp WHERE sp.caso_id = c.id) AS ultima_accion,
            (SELECT COUNT(*)::int FROM derivaciones d WHERE d.caso_id = c.id) AS total_derivaciones,
            CASE WHEN c.plazo_atencion IS NOT NULL AND c.plazo_atencion < NOW() AND c.estado_flujo <> 'cerrado'
                 THEN TRUE ELSE FALSE END AS vencido
     FROM casos_seguimiento c
     JOIN estudiantes e ON e.id = c.estudiante_id
     JOIN secciones s ON s.id = e.seccion_id
     LEFT JOIN psicologos p ON p.id = c.psicologo_id
     WHERE ${where.join(" AND ")}
     ORDER BY CASE c.estado_flujo
                WHEN 'nuevo' THEN 0 WHEN 'asignado' THEN 1 WHEN 'en_atencion' THEN 2
                WHEN 'derivado' THEN 3 ELSE 4 END,
              CASE c.nivel_prioridad WHEN 'critica' THEN 0 WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
              c.fecha_actualizacion DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  const total = await query(
    `SELECT COUNT(*)::int AS total
     FROM casos_seguimiento c
     JOIN estudiantes e ON e.id = c.estudiante_id
     WHERE ${where.join(" AND ")}`,
    params.slice(0, params.length - 2)
  );
  return {
    casos: r.rows,
    total: total.rows[0]?.total || 0,
    pagina,
    paginas: Math.ceil((total.rows[0]?.total || 0) / porPagina)
  };
}

async function obtenerDetalleCaso(casoId, { soloResumen = false } = {}) {
  const casoRes = await query(
    `SELECT c.*, e.nombres, e.apellidos, e.correo, s.nombre AS seccion, s.nivel, s.grado, s.letra,
            p.nombres AS psicologo_nombres, p.apellidos AS psicologo_apellidos,
            u.nombres AS creador_nombres, u.apellidos AS creador_apellidos
     FROM casos_seguimiento c
     JOIN estudiantes e ON e.id = c.estudiante_id
     JOIN secciones s ON s.id = e.seccion_id
     LEFT JOIN psicologos p ON p.id = c.psicologo_id
     LEFT JOIN usuarios u ON u.id = c.creado_por
     WHERE c.id = $1`,
    [Number(casoId)]
  );
  const caso = casoRes.rows[0];
  if (!caso) return null;

  const incidencia = caso.incidencia_id
    ? (await query(
        `SELECT i.*, u.correo AS creador_correo
         FROM incidencias i LEFT JOIN usuarios u ON u.id = i.creado_por
         WHERE i.id = $1`, [caso.incidencia_id]
      )).rows[0] || null
    : null;

  if (soloResumen) {
    return {
      caso: {
        id: caso.id, codigo: caso.codigo, estado: caso.estado, estado_flujo: caso.estado_flujo,
        nivel_prioridad: caso.nivel_prioridad, fecha_creacion: caso.fecha_creacion,
        fecha_actualizacion: caso.fecha_actualizacion, plazo_atencion: caso.plazo_atencion,
        asignado_en: caso.asignado_en, cerrado_en: caso.cerrado_en,
        colegio_id: caso.colegio_id, psicologo_id: caso.psicologo_id, docente_id: caso.docente_id,
        creado_por: caso.creado_por,
        estudiante_id: caso.estudiante_id, nombres: caso.nombres, apellidos: caso.apellidos,
        correo: caso.correo, seccion: caso.seccion, nivel: caso.nivel, grado: caso.grado, letra: caso.letra,
        psicologo_nombres: caso.psicologo_nombres, psicologo_apellidos: caso.psicologo_apellidos
      },
      incidencia: incidencia ? {
        id: incidencia.id, categoria_protocolo: incidencia.categoria_protocolo,
        subcategoria: incidencia.subcategoria, fecha_incidencia: incidencia.fecha_incidencia,
        gravedad: incidencia.gravedad, requiere_denuncia: incidencia.requiere_denuncia
      } : null,
      acciones: [],
      derivaciones: [],
      resumen: true
    };
  }

  const acciones = await query(
    `SELECT sp.*, p.nombres AS psicologo_nombres, p.apellidos AS psicologo_apellidos,
            u.nombres AS creador_nombres, u.apellidos AS creador_apellidos
     FROM seguimientos_psicopedagogicos sp
     LEFT JOIN psicologos p ON p.id = sp.psicologo_id
     LEFT JOIN usuarios u ON u.id = sp.creado_por
     WHERE sp.caso_id = $1 ORDER BY sp.fecha_intervencion DESC, sp.id DESC`,
    [Number(casoId)]
  );
  const derivaciones = await query(
    `SELECT d.*, u.correo AS origen_correo
     FROM derivaciones d LEFT JOIN usuarios u ON u.id = d.origen_id
     WHERE d.caso_id = $1 ORDER BY d.fecha_derivacion DESC`,
    [Number(casoId)]
  );
  const archivos = incidencia
    ? (await query(`SELECT id, nombre_archivo, tipo_mime, created_at FROM incidencia_archivos WHERE incidencia_id = $1`, [incidencia.id])).rows
    : [];
  return { caso, incidencia, archivos, acciones: acciones.rows, derivaciones: derivaciones.rows, resumen: false };
}

async function resumenCasos(colegioId = 1) {
  const r = await query(
    `SELECT
       COUNT(*) FILTER (WHERE estado_flujo <> 'cerrado')::int AS abiertos,
       COUNT(*) FILTER (WHERE estado_flujo = 'nuevo')::int AS nuevos,
       COUNT(*) FILTER (WHERE estado_flujo = 'asignado')::int AS asignados,
       COUNT(*) FILTER (WHERE estado_flujo = 'en_atencion')::int AS en_atencion,
       COUNT(*) FILTER (WHERE estado_flujo = 'derivado')::int AS derivados,
       COUNT(*) FILTER (WHERE estado_flujo = 'cerrado')::int AS cerrados,
       COUNT(*) FILTER (WHERE estado_flujo <> 'cerrado' AND plazo_atencion IS NOT NULL AND plazo_atencion < NOW())::int AS vencidos
     FROM casos_seguimiento WHERE colegio_id = $1`,
    [Number(colegioId)]
  );
  return r.rows[0];
}

async function sugerirPsicologo(colegioId = 1) {
  const r = await query(
    `SELECT p.id, p.nombres, p.apellidos, p.tipo,
            COUNT(c.id) FILTER (WHERE c.estado_flujo <> 'cerrado')::int AS carga
     FROM psicologos p
     LEFT JOIN casos_seguimiento c ON c.psicologo_id = p.id AND c.colegio_id = p.colegio_id
     WHERE p.activo = TRUE AND p.colegio_id = $1
     GROUP BY p.id
     ORDER BY carga ASC, p.apellidos, p.nombres
     LIMIT 1`,
    [Number(colegioId)]
  );
  return r.rows[0] || null;
}

module.exports = {
  ESTADOS_FLUJO,
  PRIORIDADES,
  normalizarPrioridad,
  buscarCasoActivo,
  crearCasoDesdeIncidencia,
  asignarCaso,
  cambiarEstadoCaso,
  registrarAccion,
  crearDerivacionCaso,
  listarCasos,
  obtenerDetalleCaso,
  resumenCasos,
  sugerirPsicologo
};
