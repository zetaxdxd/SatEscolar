const { query } = require("../../config/postgres");
const formularioModel = require("../../models/postgres/formularioPsicologicoModel");
const notificacionService = require("../../services/notificacionService");
const { respuestaError } = require("../../utils/respuestaError");

async function listar(req, res) {
  try {
    if (!["psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const params = [req.colegioId];
    const where = ["f.colegio_id = $1"];
    if (req.query.tipo) { params.push(req.query.tipo); where.push(`f.tipo = $${params.length}`); }
    if (req.query.anio) { params.push(Number(req.query.anio)); where.push(`f.anio = $${params.length}`); }
    if (req.query.obligatorio === "true") where.push("f.obligatorio = TRUE");
    const r = await query(
      `SELECT f.*,
              COUNT(DISTINCT p.id)::int AS total_preguntas,
              COUNT(DISTINCT fe.estudiante_id)::int AS total_envios,
              COUNT(DISTINCT fe.estudiante_id) FILTER (WHERE fe.estado = 'completado')::int AS total_respuestas,
              COUNT(DISTINCT fe.estudiante_id) FILTER (WHERE fe.estado IN ('enviado','pendiente'))::int AS pendientes
       FROM formularios_psicologicos f
       LEFT JOIN formulario_preguntas p ON p.formulario_id = f.id
       LEFT JOIN formulario_envios fe ON fe.formulario_id = f.id
       WHERE ${where.join(" AND ")}
       GROUP BY f.id ORDER BY f.created_at DESC`,
      params
    );
    res.json(r.rows);
  } catch (error) { respuestaError(res, error); }
}

async function crear(req, res) {
  try {
    if (req.user?.role !== "psicologo") return res.status(403).json({ error: "solo psicología puede crear cuestionarios" });
    const { titulo, descripcion, nivel, grado, seccion, tipo, anio, obligatorio, instrucciones, preguntas } = req.body;
    if (!String(titulo || "").trim()) return res.status(400).json({ error: "el título es obligatorio" });
    if (!Array.isArray(preguntas) || !preguntas.length) return res.status(400).json({ error: "agrega al menos una pregunta" });
    const formulario = await formularioModel.crearFormulario({
      titulo: String(titulo).trim(), descripcion, nivel, grado, seccion,
      creadoPor: Number(req.user.id), preguntas
    });
    const delta = await query(
      `UPDATE formularios_psicologicos SET
         colegio_id = $2, tipo = COALESCE($3, 'general'), anio = COALESCE($4, EXTRACT(YEAR FROM NOW())::int),
         obligatorio = COALESCE($5, FALSE), instrucciones = $6
       WHERE id = $1 RETURNING *`,
      [formulario.id, req.colegioId, tipo || null, anio ? Number(anio) : null,
       typeof obligatorio === "boolean" ? obligatorio : null, instrucciones || null]
    );
    res.status(201).json({ ...formulario, ...delta.rows[0], preguntas: formulario.preguntas });
  } catch (error) { respuestaError(res, error); }
}

async function editar(req, res) {
  try {
    if (req.user?.role !== "psicologo") return res.status(403).json({ error: "solo psicología puede editar cuestionarios" });
    const actual = await query(
      `SELECT * FROM formularios_psicologicos WHERE id = $1 AND colegio_id = $2`,
      [Number(req.params.id), req.colegioId]
    );
    if (!actual.rows[0]) return res.status(404).json({ error: "cuestionario no encontrado" });
    const { titulo, descripcion, nivel, grado, seccion, tipo, anio, obligatorio, instrucciones, preguntas, activo } = req.body;
    let formulario = actual.rows[0];
    if (Array.isArray(preguntas) && preguntas.length) {
      formulario = await formularioModel.actualizarFormulario(req.params.id, {
        titulo: titulo || formulario.titulo, descripcion: descripcion ?? formulario.descripcion,
        nivel: nivel ?? formulario.nivel, grado: grado ?? formulario.grado,
        seccion: seccion ?? formulario.seccion, preguntas
      });
    }
    const delta = await query(
      `UPDATE formularios_psicologicos SET
         tipo = COALESCE($2, tipo), anio = COALESCE($3, anio),
         obligatorio = COALESCE($4, obligatorio), instrucciones = COALESCE($5, instrucciones),
         activo = COALESCE($6, activo), updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [Number(req.params.id), tipo || null, anio ? Number(anio) : null,
       typeof obligatorio === "boolean" ? obligatorio : null,
       instrucciones ?? null, typeof activo === "boolean" ? activo : null]
    );
    res.json({ ...formulario, ...delta.rows[0] });
  } catch (error) { respuestaError(res, error); }
}

function filtroEstudiantes(form) {
  const params = [Number(form.colegio_id || 1)];
  const where = ["s.colegio_id = $1", "e.activo = TRUE"];
  if (form.nivel) { params.push(form.nivel); where.push(`s.nivel = $${params.length}`); }
  if (form.grado) { params.push(form.grado); where.push(`s.grado = $${params.length}`); }
  if (form.seccion) { params.push(form.seccion); where.push(`s.letra = $${params.length}`); }
  return { where: where.join(" AND "), params };
}

async function publicar(req, res) {
  try {
    if (req.user?.role !== "psicologo") return res.status(403).json({ error: "solo psicología puede publicar cuestionarios" });
    const formRes = await query(
      `SELECT * FROM formularios_psicologicos WHERE id = $1 AND colegio_id = $2`,
      [Number(req.params.id), req.colegioId]
    );
    const form = formRes.rows[0];
    if (!form) return res.status(404).json({ error: "cuestionario no encontrado" });
    const fecha = req.body.publicarEn ? new Date(req.body.publicarEn) : new Date();
    const { where, params } = filtroEstudiantes(form);
    const estudiantes = await query(
      `SELECT e.id, e.nombres, e.apellidos, e.correo
       FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id
       WHERE ${where}`,
      params
    );
    let creados = 0;
    for (const e of estudiantes.rows) {
      const r = await query(
        `INSERT INTO formulario_envios (formulario_id, estudiante_id, estado, enviado_en)
         VALUES ($1,$2,'enviado',$3)
         ON CONFLICT (formulario_id, estudiante_id) DO NOTHING RETURNING id`,
        [form.id, e.id, fecha]
      );
      if (!r.rows[0]) continue;
      creados++;
      await notificacionService.crearNotificacion({
        estudianteId: e.id,
        colegioId: req.colegioId,
        tipo: "cuestionario",
        titulo: form.obligatorio ? "Cuestionario obligatorio" : "Nuevo cuestionario",
        mensaje: `Tienes un cuestionario disponible: ${form.titulo}.`,
        email: req.body.enviarEmail ? e.correo : null,
        enviarEmail: Boolean(req.body.enviarEmail)
      }).catch(() => {});
    }
    await query(
      `UPDATE formularios_psicologicos SET activo = TRUE, publicado_en = $2, cerrado_en = NULL WHERE id = $1`,
      [form.id, fecha]
    );
    res.json({ ok: true, enviados: creados, total_estudiantes: estudiantes.rows.length, publicado_en: fecha });
  } catch (error) { respuestaError(res, error); }
}

async function cerrar(req, res) {
  try {
    if (req.user?.role !== "psicologo") return res.status(403).json({ error: "solo psicología puede cerrar cuestionarios" });
    const r = await query(
      `UPDATE formularios_psicologicos SET cerrado_en = NOW(), activo = FALSE
       WHERE id = $1 AND colegio_id = $2 RETURNING *`,
      [Number(req.params.id), req.colegioId]
    );
    if (!r.rows[0]) return res.status(404).json({ error: "cuestionario no encontrado" });
    await query(
      `UPDATE formulario_envios SET estado = 'cerrado'
       WHERE formulario_id = $1 AND estado IN ('enviado','pendiente')`,
      [Number(req.params.id)]
    );
    res.json(r.rows[0]);
  } catch (error) { respuestaError(res, error); }
}

async function seguimiento(req, res) {
  try {
    if (!["psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const form = await query(
      `SELECT * FROM formularios_psicologicos WHERE id = $1 AND colegio_id = $2`,
      [Number(req.params.id), req.colegioId]
    );
    if (!form.rows[0]) return res.status(404).json({ error: "cuestionario no encontrado" });
    const r = await query(
      `SELECT fe.*, e.nombres, e.apellidos, e.correo, s.nombre AS seccion,
              (SELECT COUNT(DISTINCT fr.pregunta_id)::int FROM formulario_respuestas fr
               WHERE fr.formulario_id = fe.formulario_id AND fr.estudiante_id = fe.estudiante_id) AS respondidas,
              (SELECT COUNT(*)::int FROM formulario_preguntas fp WHERE fp.formulario_id = fe.formulario_id) AS total_preguntas
       FROM formulario_envios fe
       JOIN estudiantes e ON e.id = fe.estudiante_id
       JOIN secciones s ON s.id = e.seccion_id
       WHERE fe.formulario_id = $1
       ORDER BY fe.estado, e.apellidos, e.nombres`,
      [Number(req.params.id)]
    );
    res.json({ formulario: form.rows[0], envios: r.rows });
  } catch (error) { respuestaError(res, error); }
}

async function recordar(req, res) {
  try {
    if (req.user?.role !== "psicologo") return res.status(403).json({ error: "solo psicología puede enviar recordatorios" });
    const form = await query(
      `SELECT * FROM formularios_psicologicos WHERE id = $1 AND colegio_id = $2`,
      [Number(req.params.id), req.colegioId]
    );
    if (!form.rows[0]) return res.status(404).json({ error: "cuestionario no encontrado" });
    const pendientes = await query(
      `SELECT e.id, e.nombres, e.apellidos, e.correo
       FROM formulario_envios fe JOIN estudiantes e ON e.id = fe.estudiante_id
       WHERE fe.formulario_id = $1 AND fe.estado IN ('enviado','pendiente')`,
      [Number(req.params.id)]
    );
    let enviados = 0;
    for (const e of pendientes.rows) {
      await notificacionService.crearNotificacion({
        estudianteId: e.id,
        colegioId: req.colegioId,
        tipo: "cuestionario_recordatorio",
        titulo: "Recordatorio de cuestionario",
        mensaje: `Aún no respondes: ${form.rows[0].titulo}.`,
        email: req.body.enviarEmail ? e.correo : null,
        enviarEmail: Boolean(req.body.enviarEmail)
      }).catch(() => {});
      enviados++;
    }
    res.json({ ok: true, recordatorios: enviados });
  } catch (error) { respuestaError(res, error); }
}

async function bancoPreguntas(req, res) {
  try {
    if (!["psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const r = await query(
      `SELECT fp.pregunta, fp.tipo, fp.opciones, COUNT(*)::int AS usos
       FROM formulario_preguntas fp
       JOIN formularios_psicologicos f ON f.id = fp.formulario_id
       WHERE f.colegio_id = $1
       GROUP BY fp.pregunta, fp.tipo, fp.opciones
       ORDER BY usos DESC, fp.pregunta LIMIT 200`,
      [req.colegioId]
    );
    const sugeridas = [
      { pregunta: "¿Cómo te sientes en el colegio esta semana?", tipo: "likert", opciones: ["Muy bien", "Bien", "Regular", "Mal", "Muy mal"] },
      { pregunta: "¿Sientes que puedes hablar con un adulto cuando tienes un problema?", tipo: "cerrada", opciones: ["Sí", "No", "A veces"] },
      { pregunta: "¿Has presenciado situaciones de violencia en el colegio?", tipo: "cerrada", opciones: ["Nunca", "Una vez", "Varias veces"] },
      { pregunta: "¿Qué te preocupa actualmente?", tipo: "abierta", opciones: [] }
    ];
    res.json({ frecuentes: r.rows, sugeridas });
  } catch (error) { respuestaError(res, error); }
}

module.exports = { listar, crear, editar, publicar, cerrar, seguimiento, recordar, bancoPreguntas };
