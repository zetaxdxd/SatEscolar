const notificacionService = require("../../services/notificacionService");
const { respuestaError } = require("../../utils/respuestaError");

async function listar(req, res) {
  try {
    const soloNoLeidas = String(req.query.soloNoLeidas || req.query.noLeidas || "") === "true";
    const limite = Math.min(100, Math.max(1, Number(req.query.limite) || 50));
    const nivel = req.query.nivel ? String(req.query.nivel) : null;
    const notificaciones = await notificacionService.listarNotificaciones(req.user, { soloNoLeidas, limite, nivel });
    res.json(notificaciones);
  } catch (error) { respuestaError(res, error); }
}

async function resumen(req, res) {
  try {
    const noLeidas = await notificacionService.contarNoLeidas(req.user);
    res.json({ no_leidas: noLeidas });
  } catch (error) { respuestaError(res, error); }
}

async function marcarLeida(req, res) {
  try {
    const n = await notificacionService.marcarLeida(req.params.id, req.user);
    if (!n) return res.status(404).json({ error: "notificación no encontrada" });
    res.json(n);
  } catch (error) { respuestaError(res, error); }
}

async function marcarTodas(req, res) {
  try {
    const total = await notificacionService.marcarTodasLeidas(req.user);
    res.json({ ok: true, total });
  } catch (error) { respuestaError(res, error); }
}

module.exports = { listar, resumen, marcarLeida, marcarTodas };
