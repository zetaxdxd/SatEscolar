const express = require("express");
const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const { obtenerColegioPorSlug } = require("../utils/colegio");
const controller = require("../controllers/public/deltaPublic.controller");

const router = express.Router();

const limiteAlertas = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.headers["cf-connecting-ip"] || ipKeyGenerator(req.ip),
  message: { error: "Demasiados envíos. Espera unos minutos antes de intentarlo de nuevo." }
});

async function colegioPorSlug(req, res, next) {
  try {
    const colegio = await obtenerColegioPorSlug(req.params.slug);
    if (!colegio) return res.status(404).json({ error: "colegio no encontrado o inactivo" });
    req.colegio = colegio;
    req.colegioId = colegio.id;
    next();
  } catch (error) {
    next(error);
  }
}

router.get("/colegios", controller.listarColegios);
router.get("/colegios/:slug", colegioPorSlug, controller.obtenerColegio);
router.get("/colegios/:slug/estudiantes", colegioPorSlug, controller.buscarEstudiantes);
router.post("/colegios/:slug/alertas", limiteAlertas, colegioPorSlug, controller.crearAlerta);

module.exports = router;
