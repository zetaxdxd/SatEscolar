const { query } = require("../../config/postgres");
const casoService = require("../../services/casoService");
const notificacionService = require("../../services/notificacionService");
const { respuestaError } = require("../../utils/respuestaError");

function puedeAccederCasos(req) {
  return ["psicologo", "director"].includes(req.user?.role) || Boolean(req.user?.puedeGestionarCasos);
}

async function psicologoActual(req) {
  if (req.user?.psychologistId) return Number(req.user.psychologistId);
  const r = await query(
    `SELECT id FROM psicologos
     WHERE activo = TRUE AND (usuario_id = $1 OR LOWER(correo) = LOWER($2))
     LIMIT 1`,
    [Number(req.user?.id), req.user?.email || req.user?.username || ""]
  );
  return r.rows[0]?.id || null;
}

async function obtenerCaso(req) {
  const data = await casoService.obtenerDetalleCaso(req.params.id, {
    soloResumen: req.user?.role === "director"
  });
  if (!data) return null;
  if (Number(data.caso.colegio_id || req.colegioId) !== Number(req.colegioId)) return null;
  return data;
}

async function puedeGestionar(req, caso) {
  if (req.user?.role === "director" || req.user?.puedeGestionarCasos) return true;
  if (req.user?.role !== "psicologo") return false;
  const psId = await psicologoActual(req);
  return !caso.psicologo_id || Number(caso.psicologo_id) === Number(psId);
}

async function notificarPsicologoAsignado(caso, req, { tipo, titulo, mensaje }) {
  if (!caso?.psicologo_id) return null;
  try {
    const ps = await query(
      `SELECT p.usuario_id, COALESCE(p.correo, u.correo) AS correo
       FROM psicologos p LEFT JOIN usuarios u ON u.id = p.usuario_id
       WHERE p.id = $1`,
      [caso.psicologo_id]
    );
    const destino = ps.rows[0];
    if (!destino?.usuario_id || Number(destino.usuario_id) === Number(req.user?.id)) return null;
    return await notificacionService.crearNotificacion({
      usuarioId: destino.usuario_id,
      colegioId: req.colegioId,
      tipo,
      titulo,
      mensaje,
      casoId: caso.id,
      email: destino.correo || null,
      enviarEmail: Boolean(destino.correo)
    });
  } catch (error) {
    console.error("No se pudo notificar al psicólogo asignado:", error.message);
    return null;
  }
}

async function listar(req, res) {
  try {
    if (!puedeAccederCasos(req)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const mios = String(req.query.mios || "") === "true";
    const psicologoId = mios ? await psicologoActual(req) : (req.query.psicologoId || null);
    const data = await casoService.listarCasos({
      colegioId: req.colegioId,
      estado: req.query.estado || null,
      prioridad: req.query.prioridad || null,
      psicologoId,
      q: req.query.q || null,
      page: req.query.page,
      limit: req.query.limit
    });
    res.json(data);
  } catch (error) { respuestaError(res, error); }
}

async function detalle(req, res) {
  try {
    if (!puedeAccederCasos(req)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const data = await obtenerCaso(req);
    if (!data) return res.status(404).json({ error: "caso no encontrado" });
    if (!(await puedeGestionar(req, data.caso))) {
      return res.status(403).json({ error: "el caso está asignado a otro psicólogo" });
    }
    res.json(data);
  } catch (error) { respuestaError(res, error); }
}

async function asignar(req, res) {
  try {
    if (!puedeAccederCasos(req)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const data = await obtenerCaso(req);
    if (!data) return res.status(404).json({ error: "caso no encontrado" });
    let psicologoId = req.body.psicologoId ? Number(req.body.psicologoId) : null;
    if (!psicologoId && req.user.role === "psicologo") psicologoId = await psicologoActual(req);
    if (!psicologoId) return res.status(400).json({ error: "selecciona un psicólogo" });
    const caso = await casoService.asignarCaso(data.caso.id, psicologoId, {
      prioridad: req.body.prioridad,
      plazoHoras: req.body.plazoHoras,
      actorId: Number(req.user.id)
    });
    const ps = await query("SELECT nombres, apellidos, correo FROM psicologos WHERE id = $1", [psicologoId]);
    await notificacionService.notificarRoles({
      colegioId: req.colegioId,
      roles: ["director"],
      tipo: "caso_asignado",
      titulo: "Caso asignado",
      mensaje: `El caso ${caso.codigo} fue asignado a ${ps.rows[0]?.nombres || "psicología"} ${ps.rows[0]?.apellidos || ""}.`,
      casoId: caso.id
    });
    await notificarPsicologoAsignado(caso, req, {
      tipo: "caso_asignado",
      titulo: "Nuevo caso asignado",
      mensaje: `Se te asignó el caso ${caso.codigo}. Revisa el detalle y registra la atención.`
    });
    if (data.caso.docente_id) {
      const docente = await query("SELECT correo FROM docentes WHERE id = $1", [data.caso.docente_id]);
      await notificacionService.crearNotificacion({
        docenteId: data.caso.docente_id,
        colegioId: req.colegioId,
        tipo: "caso_asignado",
        titulo: "Caso en atención",
        mensaje: `El caso ${caso.codigo} del estudiante ${data.caso.nombres} ${data.caso.apellidos} ya está en atención psicológica.`,
        casoId: caso.id,
        email: docente.rows[0]?.correo || null,
        enviarEmail: Boolean(docente.rows[0]?.correo)
      });
    }
    res.json({ caso, mensaje: "Caso asignado correctamente" });
  } catch (error) { respuestaError(res, error); }
}

async function cambiarEstado(req, res) {
  try {
    if (!puedeAccederCasos(req)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const data = await obtenerCaso(req);
    if (!data) return res.status(404).json({ error: "caso no encontrado" });
    if (!(await puedeGestionar(req, data.caso))) {
      return res.status(403).json({ error: "no puedes gestionar este caso" });
    }
    const caso = await casoService.cambiarEstadoCaso(
      data.caso.id, req.body.estado || req.body.estadoFlujo, req.body.motivo, Number(req.user.id)
    );
    if (caso.estado_flujo === "cerrado") {
      await notificarPsicologoAsignado(caso, req, {
        tipo: "caso_cerrado",
        titulo: "Caso cerrado",
        mensaje: `El caso ${caso.codigo} fue cerrado.`
      });
    }
    if (caso.estado_flujo === "cerrado" && data.caso.docente_id) {
      const docente = await query("SELECT correo FROM docentes WHERE id = $1", [data.caso.docente_id]);
      await notificacionService.crearNotificacion({
        docenteId: data.caso.docente_id,
        colegioId: req.colegioId,
        tipo: "caso_cerrado",
        titulo: "Caso cerrado",
        mensaje: `El caso ${caso.codigo} fue cerrado.`,
        casoId: caso.id,
        email: docente.rows[0]?.correo || null,
        enviarEmail: Boolean(docente.rows[0]?.correo)
      }).catch(() => {});
    }
    res.json(caso);
  } catch (error) { respuestaError(res, error); }
}

async function registrarAccion(req, res) {
  try {
    if (!puedeAccederCasos(req)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const data = await obtenerCaso(req);
    if (!data) return res.status(404).json({ error: "caso no encontrado" });
    if (!(await puedeGestionar(req, data.caso))) {
      return res.status(403).json({ error: "no puedes gestionar este caso" });
    }
    const psId = req.user.role === "psicologo" ? await psicologoActual(req) : data.caso.psicologo_id;
    const accion = await casoService.registrarAccion(data.caso.id, {
      psicologoId: psId,
      creadoPor: req.user.role === "psicologo" ? null : Number(req.user.id),
      docenteId: req.user.role === "docente" ? Number(req.user.id) : null,
      tipoIntervencion: req.body.tipoIntervencion || req.body.tipo,
      descripcion: req.body.descripcion,
      acuerdos: req.body.acuerdos,
      proximaFecha: req.body.proximaFecha,
      evidenciaBase64: req.body.evidenciaBase64,
      evidenciaTipo: req.body.evidenciaTipo,
      evidenciaNombre: req.body.evidenciaNombre
    });
    await notificarPsicologoAsignado(data.caso, req, {
      tipo: "caso_accion",
      titulo: "Nueva acción registrada en el caso",
      mensaje: `Se registró una acción en el caso ${data.caso.codigo}.`
    });
    res.status(201).json(accion);
  } catch (error) { respuestaError(res, error); }
}

async function derivar(req, res) {
  try {
    if (!puedeAccederCasos(req)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const data = await obtenerCaso(req);
    if (!data) return res.status(404).json({ error: "caso no encontrado" });
    if (!(await puedeGestionar(req, data.caso))) {
      return res.status(403).json({ error: "no puedes gestionar este caso" });
    }
    const derivacion = await casoService.crearDerivacionCaso(data.caso.id, {
      destino: req.body.destino,
      tipo: req.body.tipo || (req.body.destino === "externa" ? "externa" : "interna"),
      motivo: req.body.motivo,
      informe: req.body.informe,
      institucion: req.body.institucion,
      contacto: req.body.contacto,
      referencia: req.body.referencia,
      archivos: req.body.archivos || [],
      origenId: Number(req.user.id),
      docenteId: req.user.role === "docente" ? Number(req.user.id) : null,
      origenRol: req.user.role,
      origenNombre: req.user.fullName || req.user.email
    });
    const destino = req.body.destino;
    if (destino === "direccion") {
      await notificacionService.notificarRoles({
        colegioId: req.colegioId, roles: ["director"], tipo: "caso_derivado",
        titulo: "Caso derivado a dirección",
        mensaje: `El caso ${data.caso.codigo} fue derivado a dirección.`,
        casoId: data.caso.id
      });
    } else if (destino === "externa") {
      await notificacionService.notificarRoles({
        colegioId: req.colegioId, roles: ["director"], tipo: "derivacion_externa",
        titulo: "Derivación externa registrada",
        mensaje: `El caso ${data.caso.codigo} fue derivado a ${req.body.institucion || "una institución externa"}.`,
        casoId: data.caso.id
      });
    }
    await notificarPsicologoAsignado(data.caso, req, {
      tipo: "caso_derivado",
      titulo: "Derivación registrada en el caso",
      mensaje: `El caso ${data.caso.codigo} fue derivado a ${destino || "otra instancia"}.`
    });
    res.status(201).json(derivacion);
  } catch (error) { respuestaError(res, error); }
}

async function sugerir(req, res) {
  try {
    if (!puedeAccederCasos(req)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    res.json(await casoService.sugerirPsicologo(req.colegioId));
  } catch (error) { respuestaError(res, error); }
}

async function resumen(req, res) {
  try {
    if (!puedeAccederCasos(req)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    res.json(await casoService.resumenCasos(req.colegioId));
  } catch (error) { respuestaError(res, error); }
}

module.exports = { listar, detalle, asignar, cambiarEstado, registrarAccion, derivar, sugerir, resumen };
