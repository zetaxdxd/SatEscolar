const { query } = require("../../config/postgres");
const alertaService = require("../../services/alertaService");
const protocoloService = require("../../services/protocoloService");
const { colegioPublico } = require("../../utils/colegio");
const { respuestaError } = require("../../utils/respuestaError");

async function listarColegios(req, res) {
  try {
    const r = await query(
      `SELECT * FROM colegios WHERE activo = TRUE ORDER BY nombre`
    );
    res.json(r.rows.map(colegioPublico));
  } catch (error) { respuestaError(res, error); }
}

async function configuracionPublica(colegioId) {
  const r = await query(
    `SELECT clave, valor FROM configuracion_colegio WHERE colegio_id = $1 AND clave IN ('plazos','publica')`,
    [colegioId]
  );
  const cfg = {};
  r.rows.forEach(row => { cfg[row.clave] = row.valor; });
  return {
    alerta_publica_activa: cfg.publica?.activa !== false,
    plazos: cfg.plazos || { alerta_horas: 24, caso_horas: 72, derivacion_horas: 72 },
    contacto: cfg.publica || {}
  };
}

async function obtenerColegio(req, res) {
  try {
    const config = await configuracionPublica(req.colegio.id);
    const protocolo = await protocoloService.listarProtocoloPublico();
    res.json({ colegio: colegioPublico(req.colegio), configuracion: config, protocolo });
  } catch (error) { respuestaError(res, error); }
}

async function buscarEstudiantes(req, res) {
  try {
    const config = await configuracionPublica(req.colegio.id);
    if (!config.alerta_publica_activa) {
      return res.status(403).json({ error: "el formulario de alertas no está habilitado" });
    }
    const estudiantes = await alertaService.buscarEstudiantesPublico(req.colegio.id, req.query.q);
    res.json(estudiantes);
  } catch (error) { respuestaError(res, error); }
}

async function crearAlerta(req, res) {
  try {
    const config = await configuracionPublica(req.colegio.id);
    if (!config.alerta_publica_activa) {
      return res.status(403).json({ error: "el formulario de alertas no está habilitado" });
    }
    const docenteNombre = String(req.body.docenteNombre || "").trim();
    if (docenteNombre.length < 3) {
      return res.status(400).json({ error: "ingresa tu nombre y apellido" });
    }
    const resultado = await alertaService.crearAlertaDocente({
      colegio: req.colegio,
      estudianteId: req.body.estudianteId,
      categoriaCodigo: req.body.categoriaCodigo || req.body.categoria,
      subcategoria: req.body.subcategoria || null,
      descripcion: req.body.descripcion,
      docenteNombre,
      docenteCorreo: String(req.body.docenteCorreo || "").trim().toLowerCase() || null,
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
        ? resultado.reutilizado
          ? `Alerta registrada y vinculada al caso existente ${resultado.caso.codigo}. Psicología dará seguimiento.`
          : `Alerta registrada. Caso ${resultado.caso.codigo}. Psicología dará seguimiento.`
        : "Alerta registrada. Dirección dará seguimiento según el protocolo.",
      codigo_caso: resultado.caso?.codigo || null,
      reutilizado: Boolean(resultado.reutilizado),
      categoria: resultado.categoria.nombre
    });
  } catch (error) { respuestaError(res, error); }
}

module.exports = { listarColegios, obtenerColegio, buscarEstudiantes, crearAlerta };
