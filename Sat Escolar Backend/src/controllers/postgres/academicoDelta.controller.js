const { query } = require("../../config/postgres");
const docenteModel = require("../../models/postgres/docenteModel");
const notaSimpleModel = require("../../models/postgres/notaSimpleModel");
const academicoService = require("../../services/academicoDeltaService");
const notificacionService = require("../../services/notificacionService");
const { programarRecalculoRiesgo } = require("../../utils/recalculoRiesgo");
const { respuestaError } = require("../../utils/respuestaError");

const LETRAS = { AD: 20, A: 16, B: 12, C: 6 };

function numeroNota(valor) {
  if (typeof valor === "string") {
    const letra = valor.trim().toUpperCase();
    if (LETRAS[letra] !== undefined) return LETRAS[letra];
  }
  const n = Number(valor);
  return Number.isFinite(n) && n >= 0 && n <= 20 ? n : null;
}

async function docenteDeReq(req) {
  return docenteModel.obtenerDocentePorUserId(req.user?.id, req.user?.email || req.user?.username);
}

async function seccionesDeReq(req) {
  const docente = await docenteDeReq(req);
  if (!docente) return [];
  const filas = await docenteModel.listarSeccionesDeDocente(req.user.id, req.user.email || req.user.username);
  return filas.map(f => Number(f.seccion_id));
}

async function accesoEstudiante(req, estudianteId) {
  if (req.user?.role === "estudiante") return Number(req.user.studentId || req.user.id) === Number(estudianteId);
  if (["psicologo", "director"].includes(req.user?.role)) {
    const r = await query(
      `SELECT 1 FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id
       WHERE e.id = $1 AND s.colegio_id = $2`,
      [Number(estudianteId), req.colegioId]
    );
    return Boolean(r.rows[0]);
  }
  if (req.user?.role === "docente") {
    const secciones = await seccionesDeReq(req);
    if (!secciones.length) return false;
    const r = await query(
      `SELECT 1 FROM estudiantes WHERE id = $1 AND seccion_id = ANY($2::int[])`,
      [Number(estudianteId), secciones]
    );
    return Boolean(r.rows[0]);
  }
  return false;
}

async function resumenEstudiante(req, res) {
  try {
    const estudianteId = Number(req.params.estudianteId || req.params.id || req.user.studentId || req.user.id);
    if (!(await accesoEstudiante(req, estudianteId))) {
      return res.status(403).json({ error: "no autorizado para ver este resumen" });
    }
    const data = await academicoService.resumenEstudiante(estudianteId);
    const estudiante = await query(
      `SELECT e.nombres, e.apellidos, s.nombre AS seccion FROM estudiantes e
       JOIN secciones s ON s.id = e.seccion_id WHERE e.id = $1`,
      [estudianteId]
    );
    res.json({ ...data, estudiante: estudiante.rows[0] || null });
  } catch (error) { respuestaError(res, error); }
}

async function miResumen(req, res) {
  try {
    const estudianteId = Number(req.user.studentId || req.user.id);
    if (req.user.role !== "estudiante") return res.status(403).json({ error: "solo estudiantes" });
    const data = await academicoService.resumenEstudiante(estudianteId);
    res.json(data);
  } catch (error) { respuestaError(res, error); }
}

async function alertasRendimiento(req, res) {
  try {
    if (!["psicologo", "director", "docente"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    let seccionIds = null;
    if (req.user.role === "docente") {
      seccionIds = await seccionesDeReq(req);
      if (!seccionIds.length) return res.json([]);
    }
    const data = await academicoService.alertasRendimiento(req.colegioId, {
      limite: req.query.limite,
      seccionIds
    });
    res.json(data);
  } catch (error) { respuestaError(res, error); }
}

async function resumenInstitucional(req, res) {
  try {
    if (!["psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    res.json(await academicoService.resumenRendimiento(req.colegioId));
  } catch (error) { respuestaError(res, error); }
}

async function validarAccesoSeccion(req, seccionId, { permitirDireccion = true } = {}) {
  const r = await query(
    `SELECT s.id FROM secciones s WHERE s.id = $1 AND s.colegio_id = $2`,
    [Number(seccionId), req.colegioId]
  );
  if (!r.rows[0]) return { error: "la sección no pertenece a tu colegio" };
  if (req.user.role === "docente") {
    const secciones = await seccionesDeReq(req);
    if (!secciones.includes(Number(seccionId))) return { error: "la sección no está asignada a tu tutoría" };
  } else if (!permitirDireccion || !["psicologo", "director"].includes(req.user.role)) {
    return { error: "no autorizado para esta sección" };
  }
  return { ok: true };
}

async function plantillaNotas(req, res) {
  try {
    if (!["docente", "psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const asignaturaId = Number(req.query.asignaturaId);
    const trimestreId = Number(req.query.trimestreId);
    const seccionId = Number(req.query.seccionId);
    if (!asignaturaId || !trimestreId || !seccionId) {
      return res.status(400).json({ error: "asignaturaId, trimestreId y seccionId son requeridos" });
    }
    const acceso = await validarAccesoSeccion(req, seccionId);
    if (acceso.error) return res.status(403).json({ error: acceso.error });
    const seccion = await query("SELECT nombre FROM secciones WHERE id = $1", [seccionId]);
    const asignatura = await query("SELECT nombre FROM asignaturas WHERE id = $1", [asignaturaId]);
    const campos = await query("SELECT nombre FROM campos_nota WHERE asignatura_id = $1 ORDER BY orden, id", [asignaturaId]);
    const estudiantes = await query(
      `SELECT id, apellidos, nombres, correo FROM estudiantes WHERE seccion_id = $1 AND activo = TRUE ORDER BY apellidos, nombres`,
      [seccionId]
    );
    const nombresCampos = campos.rows.length ? campos.rows.map(c => c.nombre) : ["Nota 1", "Nota 2"];
    const encabezado = ["estudiante_id", "apellidos", "nombres", ...nombresCampos].join(",");
    const filas = estudiantes.rows.map(e => [
      e.id,
      `"${String(e.apellidos).replace(/"/g, '""')}"`,
      `"${String(e.nombres).replace(/"/g, '""')}"`,
      ...nombresCampos.map(() => "")
    ].join(","));
    const csv = "\uFEFF" + [encabezado, ...filas].join("\r\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="notas-${seccion.rows[0]?.nombre || seccionId}-${asignatura.rows[0]?.nombre || asignaturaId}.csv"`);
    res.send(csv);
  } catch (error) { respuestaError(res, error); }
}

async function crearAlertaRendimiento(estudianteId, colegioId, resumen) {
  if (!resumen.en_riesgo) return null;
  const existe = await query(
    `SELECT 1 FROM alertas_riesgo
     WHERE estudiante_id = $1 AND tipo = 'rendimiento' AND estado = 'pendiente' LIMIT 1`,
    [Number(estudianteId)]
  );
  if (existe.rows.length) return null;
  const mensaje = `Rendimiento académico en riesgo: promedio ${resumen.promedio_general ?? "sin datos"}. Materias críticas: ${(resumen.materias_en_riesgo || []).map(m => m.asignatura).join(", ") || "general"}.`;
  const r = await query(
    `INSERT INTO alertas_riesgo (estudiante_id, colegio_id, tipo, nivel, mensaje, origen, detalle)
     VALUES ($1,$2,'rendimiento',$3,$4,'notas',$5) RETURNING *`,
    [Number(estudianteId), Number(colegioId), resumen.promedio_general !== null && resumen.promedio_general < 8 ? "Alto" : "Medio",
     mensaje, JSON.stringify({ promedio: resumen.promedio_general, cursos: resumen.materias_en_riesgo })]
  );
  const estudiante = await query(
    `SELECT e.nombres, e.apellidos, s.id AS seccion_id FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id WHERE e.id = $1`,
    [Number(estudianteId)]
  );
  const tutor = await query(
    `SELECT d.id, d.correo FROM docentes d
     JOIN docente_secciones ds ON ds.docente_id = d.id
     WHERE ds.seccion_id = $1 AND d.es_tutor = TRUE AND d.activo = TRUE LIMIT 1`,
    [estudiante.rows[0]?.seccion_id]
  );
  await notificacionService.notificarRoles({
    colegioId: Number(colegioId),
    roles: ["psicologo", "director"],
    tipo: "rendimiento",
    titulo: "Alerta de rendimiento académico",
    mensaje: `${estudiante.rows[0]?.nombres || "Estudiante"} ${estudiante.rows[0]?.apellidos || ""}: ${mensaje}`
  }).catch(() => {});
  if (tutor.rows[0]) {
    await notificacionService.crearNotificacion({
      docenteId: tutor.rows[0].id,
      colegioId: Number(colegioId),
      tipo: "rendimiento",
      titulo: "Alerta de rendimiento de tu tutoría",
      mensaje,
      email: tutor.rows[0].correo,
      enviarEmail: true
    }).catch(() => {});
  }
  return r.rows[0];
}

async function cargarNotas(req, res) {
  try {
    if (!["docente", "psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const asignaturaId = Number(req.body.asignaturaId);
    const trimestreId = Number(req.body.trimestreId);
    const seccionId = Number(req.body.seccionId);
    const registros = Array.isArray(req.body.registros) ? req.body.registros : [];
    if (!asignaturaId || !trimestreId || !seccionId || !registros.length) {
      return res.status(400).json({ error: "asignaturaId, trimestreId, seccionId y registros son requeridos" });
    }
    if (registros.length > 1000) return res.status(400).json({ error: "máximo 1000 filas por carga" });
    const acceso = await validarAccesoSeccion(req, seccionId);
    if (acceso.error) return res.status(403).json({ error: acceso.error });

    const validos = [];
    const errores = [];
    const porId = new Map();
    for (let i = 0; i < registros.length; i++) {
      const fila = registros[i];
      const estudianteId = Number(fila.estudianteId || fila.estudiante_id || fila.id);
      const campo = String(fila.campo || "Nota 1").trim();
      const nota = numeroNota(fila.nota ?? fila.valor ?? fila.nota_numerica);
      if (!estudianteId) { errores.push({ fila: i + 1, error: "estudiante_id vacío" }); continue; }
      if (nota === null) { errores.push({ fila: i + 1, estudianteId, error: "nota inválida (0-20)" }); continue; }
      validos.push({ estudianteId, campo, nota });
      porId.set(estudianteId, true);
    }
    const ids = [...porId.keys()];
    if (ids.length) {
      const pertenecen = await query(
        `SELECT id FROM estudiantes WHERE id = ANY($1::int[]) AND seccion_id = $2 AND activo = TRUE`,
        [ids, seccionId]
      );
      const ok = new Set(pertenecen.rows.map(r => Number(r.id)));
      for (let i = validos.length - 1; i >= 0; i--) {
        if (!ok.has(Number(validos[i].estudianteId))) {
          errores.push({ estudianteId: validos[i].estudianteId, error: "no pertenece a la sección" });
          validos.splice(i, 1);
        }
      }
    }
    if (!validos.length) {
      return res.status(400).json({ error: "no hay notas válidas para guardar", errores });
    }
    const guardados = await notaSimpleModel.guardarNotasSimples({ asignaturaId, trimestreId, registros: validos });
    const afectados = [...new Set(validos.map(r => Number(r.estudianteId)).filter(Boolean))];
    if (afectados.length) programarRecalculoRiesgo(afectados);
    const carga = await academicoService.registrarCargaNotas({
      colegioId: req.colegioId,
      seccionId,
      asignaturaId,
      trimestreId,
      creadoPor: req.user.role === "docente" ? null : Number(req.user.id),
      archivoNombre: String(req.body.archivoNombre || "").slice(0, 255) || null,
      totalFilas: registros.length,
      creados: 0,
      actualizados: guardados.length,
      errores
    });
    const alertas = [];
    for (const id of afectados) {
      const resumen = await academicoService.resumenEstudiante(id);
      const alerta = await crearAlertaRendimiento(id, req.colegioId, resumen);
      if (alerta) alertas.push(alerta);
    }
    res.status(201).json({
      ok: true,
      total: guardados.length,
      errores,
      alertas_rendimiento: alertas.length,
      carga_id: carga.id
    });
  } catch (error) { respuestaError(res, error); }
}

async function historialCargas(req, res) {
  try {
    if (!["psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const r = await query(
      `SELECT cn.*, a.nombre AS asignatura, t.nombre AS trimestre
       FROM cargas_notas cn
       LEFT JOIN asignaturas a ON a.id = cn.asignatura_id
       LEFT JOIN trimestres_academicos t ON t.id = cn.trimestre_id
       WHERE cn.colegio_id = $1 ORDER BY cn.created_at DESC LIMIT 100`,
      [req.colegioId]
    );
    res.json(r.rows);
  } catch (error) { respuestaError(res, error); }
}

module.exports = {
  resumenEstudiante,
  miResumen,
  alertasRendimiento,
  resumenInstitucional,
  plantillaNotas,
  cargarNotas,
  historialCargas
};
