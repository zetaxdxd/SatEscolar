const { query } = require("../config/postgres");
const { enviarCorreoSimple } = require("../utils/mailer");

function claveDestino(destino) {
  if (destino.usuarioId) return `u:${destino.usuarioId}`;
  if (destino.docenteId) return `d:${destino.docenteId}`;
  if (destino.estudianteId) return `e:${destino.estudianteId}`;
  return "otro";
}

async function crearNotificacion({
  usuarioId = null,
  docenteId = null,
  estudianteId = null,
  colegioId = 1,
  tipo = "general",
  titulo,
  mensaje,
  casoId = null,
  incidenciaId = null,
  email = null,
  enviarEmail = true
}) {
  const insert = await query(
    `INSERT INTO notificaciones
      (colegio_id, usuario_id, docente_id, estudiante_id, tipo, titulo, mensaje, caso_id, incidencia_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING *`,
    [colegioId, usuarioId, docenteId, estudianteId, tipo, titulo, mensaje, casoId, incidenciaId]
  );
  const notificacion = insert.rows[0];
  if (enviarEmail && email) {
    try {
      const envio = await enviarCorreoSimple({ para: email, asunto: `SAT Escolar · ${titulo}`, texto: mensaje });
      await query(
        `UPDATE notificaciones SET email_enviado = $2, email_error = $3 WHERE id = $1`,
        [notificacion.id, Boolean(envio?.enviado), envio?.enviado ? null : `modo:${envio?.modo || "desconocido"}`]
      );
      notificacion.email_enviado = Boolean(envio?.enviado);
    } catch (error) {
      await query(`UPDATE notificaciones SET email_error = $2 WHERE id = $1`, [notificacion.id, error.message]);
      notificacion.email_error = error.message;
    }
  }
  return notificacion;
}

async function notificarRoles({
  colegioId = 1,
  roles = [],
  tipo,
  titulo,
  mensaje,
  casoId = null,
  incidenciaId = null,
  estudianteId = null,
  excluirUsuarioId = null,
  excluirDocenteId = null,
  enviarEmail = true
}) {
  const destinatarios = [];
  const rolesSistema = roles.filter(r => ["director", "psicologo"].includes(r));
  const incluyeDocentes = roles.includes("docente");
  const incluyeEstudiantes = roles.includes("estudiante");

  if (rolesSistema.length) {
    const r = await query(
      `SELECT id, correo, rol FROM usuarios
       WHERE activo = TRUE AND colegio_id = $1 AND rol = ANY($2::text[])`,
      [colegioId, rolesSistema]
    );
    r.rows.forEach(u => destinatarios.push({ usuarioId: u.id, email: u.correo, rol: u.rol }));
  }
  if (incluyeDocentes) {
    const r = await query(
      `SELECT id, correo FROM docentes WHERE activo = TRUE AND colegio_id = $1`,
      [colegioId]
    );
    r.rows.forEach(d => destinatarios.push({ docenteId: d.id, email: d.correo, rol: "docente" }));
  }
  if (incluyeEstudiantes) {
    const r = await query(
      `SELECT e.id, e.correo FROM estudiantes e
       JOIN secciones s ON s.id = e.seccion_id
       WHERE e.activo = TRUE AND s.colegio_id = $1`,
      [colegioId]
    );
    r.rows.forEach(e => destinatarios.push({ estudianteId: e.id, email: e.correo, rol: "estudiante" }));
  }

  const vistos = new Set();
  const creadas = [];
  for (const d of destinatarios) {
    if (d.usuarioId && Number(d.usuarioId) === Number(excluirUsuarioId)) continue;
    if (d.docenteId && Number(d.docenteId) === Number(excluirDocenteId)) continue;
    const key = claveDestino(d);
    if (vistos.has(key)) continue;
    vistos.add(key);
    try {
      const n = await crearNotificacion({
        usuarioId: d.usuarioId || null,
        docenteId: d.docenteId || null,
        estudianteId: d.estudianteId || estudianteId || null,
        colegioId,
        tipo,
        titulo,
        mensaje,
        casoId,
        incidenciaId,
        email: enviarEmail ? d.email : null,
        enviarEmail
      });
      creadas.push(n);
    } catch (_) {}
  }
  return creadas;
}

async function notificarCuentaCreada({ rol, colegioId = 1, nombre, correo, username, password }) {
  const mensaje = [
    `Se creó tu cuenta en SAT Escolar como ${rol}.`,
    `Usuario: ${username}`,
    password ? `Contraseña temporal: ${password}` : null,
    "Ingresa al sistema y cambia tu contraseña si corresponde."
  ].filter(Boolean).join("\n");
  let usuarioId = null;
  let docenteId = null;
  let estudianteId = null;
  if (rol === "docente") {
    const r = await query("SELECT id FROM docentes WHERE LOWER(correo)=LOWER($1) LIMIT 1", [correo]);
    docenteId = r.rows[0]?.id || null;
  } else if (rol === "estudiante") {
    const r = await query("SELECT id FROM estudiantes WHERE LOWER(correo)=LOWER($1) LIMIT 1", [correo]);
    estudianteId = r.rows[0]?.id || null;
  } else {
    const r = await query("SELECT id FROM usuarios WHERE LOWER(correo)=LOWER($1) LIMIT 1", [correo]);
    usuarioId = r.rows[0]?.id || null;
  }
  return crearNotificacion({
    usuarioId,
    docenteId,
    estudianteId,
    colegioId,
    tipo: "cuenta_creada",
    titulo: "Bienvenido a SAT Escolar",
    mensaje,
    email: correo,
    enviarEmail: true
  });
}

async function listarNotificaciones(user, { soloNoLeidas = false, limite = 50, nivel = null } = {}) {
  const rol = String(user?.role || "").toLowerCase();
  const params = [];
  let filtro = "";
  if (rol === "docente") {
    params.push(Number(user.id));
    filtro = `docente_id = $${params.length}`;
  } else if (rol === "estudiante") {
    params.push(Number(user.studentId || user.id));
    filtro = `estudiante_id = $${params.length} AND usuario_id IS NULL AND docente_id IS NULL`;
  } else {
    params.push(Number(user.id));
    filtro = `usuario_id = $${params.length}`;
  }
  if (soloNoLeidas) filtro += " AND leida = FALSE";
  if (nivel) {
    params.push(String(nivel));
    filtro += ` AND EXISTS (
      SELECT 1
      FROM estudiantes e
      JOIN secciones s ON s.id = e.seccion_id
      WHERE s.nivel = $${params.length}
        AND e.id = COALESCE(
          notificaciones.estudiante_id,
          (SELECT c.estudiante_id FROM casos_seguimiento c WHERE c.id = notificaciones.caso_id),
          (SELECT i.estudiante_id FROM incidencias i WHERE i.id = notificaciones.incidencia_id)
        )
    )`;
  }
  params.push(Number(limite) || 50);
  const r = await query(
    `SELECT * FROM notificaciones WHERE ${filtro} ORDER BY created_at DESC, id DESC LIMIT $${params.length}`,
    params
  );
  return r.rows;
}

async function contarNoLeidas(user) {
  const rol = String(user?.role || "").toLowerCase();
  const params = [];
  let filtro = "";
  if (rol === "docente") {
    params.push(Number(user.id));
    filtro = `docente_id = $1`;
  } else if (rol === "estudiante") {
    params.push(Number(user.studentId || user.id));
    filtro = `estudiante_id = $1 AND usuario_id IS NULL AND docente_id IS NULL`;
  } else {
    params.push(Number(user.id));
    filtro = `usuario_id = $1`;
  }
  const r = await query(`SELECT COUNT(*)::int AS total FROM notificaciones WHERE ${filtro} AND leida = FALSE`, params);
  return r.rows[0]?.total || 0;
}

async function marcarLeida(id, user) {
  const rol = String(user?.role || "").toLowerCase();
  let campo = "usuario_id";
  let valor = Number(user.id);
  if (rol === "docente") { campo = "docente_id"; valor = Number(user.id); }
  if (rol === "estudiante") { campo = "estudiante_id"; valor = Number(user.studentId || user.id); }
  const soloAlumno = rol === "estudiante" ? " AND usuario_id IS NULL AND docente_id IS NULL" : "";
  const r = await query(
    `UPDATE notificaciones SET leida = TRUE WHERE id = $1 AND ${campo} = $2${soloAlumno} RETURNING *`,
    [Number(id), valor]
  );
  return r.rows[0] || null;
}

async function marcarTodasLeidas(user) {
  const rol = String(user?.role || "").toLowerCase();
  let campo = "usuario_id";
  let valor = Number(user.id);
  if (rol === "docente") { campo = "docente_id"; valor = Number(user.id); }
  if (rol === "estudiante") { campo = "estudiante_id"; valor = Number(user.studentId || user.id); }
  const soloAlumno = rol === "estudiante" ? " AND usuario_id IS NULL AND docente_id IS NULL" : "";
  const r = await query(`UPDATE notificaciones SET leida = TRUE WHERE ${campo} = $1 AND leida = FALSE${soloAlumno} RETURNING id`, [valor]);
  return r.rowCount;
}

module.exports = {
  crearNotificacion,
  notificarRoles,
  notificarCuentaCreada,
  listarNotificaciones,
  contarNoLeidas,
  marcarLeida,
  marcarTodasLeidas
};
