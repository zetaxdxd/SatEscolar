const alertaService = require("../../services/alertaService");
const protocoloService = require("../../services/protocoloService");
const { query } = require("../../config/postgres");
const { respuestaError } = require("../../utils/respuestaError");

function puedeVerReservadas(req) {
  return req.user?.role === "director" || Boolean(req.user?.esAdministradorSistema);
}

async function validarDocente(req) {
  if (req.user?.role !== "docente") return null;
  const r = await query(
    "SELECT id, colegio_id, nombres, apellidos, correo FROM docentes WHERE id = $1 AND activo = TRUE",
    [Number(req.user.id)]
  );
  return r.rows[0] || null;
}

async function crear(req, res) {
  try {
    if (!["docente", "psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado para registrar alertas" });
    }
    const docente = await validarDocente(req);
    if (req.user?.role === "docente" && !docente) {
      return res.status(403).json({ error: "docente no activo" });
    }
    if (docente && Number(docente.colegio_id) !== Number(req.colegioId)) {
      return res.status(403).json({ error: "el docente no pertenece a este colegio" });
    }
    const resultado = await alertaService.crearAlertaDocente({
      colegio: req.colegio,
      estudianteId: req.body.estudianteId,
      categoriaCodigo: req.body.categoriaCodigo || req.body.categoria,
      subcategoria: req.body.subcategoria || null,
      descripcion: req.body.descripcion,
      docenteNombre: docente ? `${docente.nombres} ${docente.apellidos}` : (req.user.fullName || req.user.email),
      docenteCorreo: docente?.correo || req.user.email || null,
      docenteId: docente?.id || null,
      creadoPor: docente ? null : Number(req.user.id),
      fechaIncidencia: req.body.fechaIncidencia || req.body.fecha || null,
      gravedad: req.body.gravedad || "media",
      acciones: req.body.acciones || null,
      requiereDenuncia: Boolean(req.body.requiereDenuncia),
      testigos: req.body.testigos || null,
      lugar: req.body.lugar || null,
      archivos: req.body.archivos || [],
      ip: req.headers["cf-connecting-ip"] || req.ip
    });
    res.status(201).json({
      ok: true,
      mensaje: resultado.caso
        ? `Alerta registrada. Caso ${resultado.caso.codigo} asignado a psicología.`
        : "Alerta registrada y derivada a dirección según el protocolo.",
      ...resultado
    });
  } catch (error) { respuestaError(res, error); }
}

async function listar(req, res) {
  try {
    if (!["psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const data = await alertaService.listarAlertas({
      colegioId: req.colegioId,
      categoria: req.query.categoria || null,
      estado: req.query.estado || null,
      estudianteId: req.query.estudianteId || null,
      q: req.query.q || null,
      incluirReservadas: puedeVerReservadas(req),
      page: req.query.page,
      limit: req.query.limit
    });
    res.json(data);
  } catch (error) { respuestaError(res, error); }
}

async function detalle(req, res) {
  try {
    if (!["psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const data = await alertaService.obtenerAlerta(req.params.id, req.colegioId);
    if (!data) return res.status(404).json({ error: "alerta no encontrada" });
    const esReservada = String(data.alerta.categoria_protocolo || "").includes("sexual");
    if (esReservada && !puedeVerReservadas(req)) {
      return res.status(403).json({ error: "alerta reservada para dirección" });
    }
    res.json(data);
  } catch (error) { respuestaError(res, error); }
}

async function revision(req, res) {
  try {
    if (!["psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const alerta = await alertaService.obtenerAlerta(req.params.id, req.colegioId);
    if (!alerta) return res.status(404).json({ error: "alerta no encontrada" });
    if (String(alerta.alerta.categoria_protocolo || "").includes("sexual") && !puedeVerReservadas(req)) {
      return res.status(403).json({ error: "alerta reservada para dirección" });
    }
    const actualizada = await alertaService.actualizarRevision(
      req.params.id, req.body.estado, req.colegioId, Number(req.user.id)
    );
    res.json(actualizada);
  } catch (error) { respuestaError(res, error); }
}

async function resumen(req, res) {
  try {
    if (!["psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const data = await alertaService.resumenAlertas(req.colegioId, {
      incluirReservadas: puedeVerReservadas(req)
    });
    res.json(data);
  } catch (error) { respuestaError(res, error); }
}

async function categorias(req, res) {
  try {
    res.json(await protocoloService.listarCategorias());
  } catch (error) { respuestaError(res, error); }
}

module.exports = { crear, listar, detalle, revision, resumen, categorias };
