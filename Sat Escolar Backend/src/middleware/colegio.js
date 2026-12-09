const { obtenerColegioPorSlug, obtenerColegioPorId } = require("../utils/colegio");

function slugSolicitado(req) {
  return (
    req.headers["x-colegio-slug"] ||
    req.query?.colegio ||
    req.query?.colegioSlug ||
    req.body?.colegioSlug ||
    req.body?.colegio ||
    null
  );
}

async function resolverColegio(req, res, next) {
  try {
    let colegio = null;
    const slug = slugSolicitado(req);
    if (req.user?.esAdministradorSistema && slug) {
      colegio = await obtenerColegioPorSlug(slug);
    }
    const userColegioId = req.user?.colegioId || req.user?.colegio_id;
    if (!colegio && userColegioId) {
      colegio = await obtenerColegioPorId(userColegioId);
    }
    if (!colegio) {
      if (slug) colegio = await obtenerColegioPorSlug(slug);
    }
    if (!colegio) colegio = await obtenerColegioPorId(1);
    if (!colegio) {
      return res.status(500).json({ error: "No hay colegio configurado" });
    }
    req.colegio = colegio;
    req.colegioId = colegio.id;
    next();
  } catch (error) {
    next(error);
  }
}

function requiereColegio(req, res, next) {
  if (!req.colegio) return res.status(500).json({ error: "Colegio no resuelto" });
  next();
}

module.exports = { resolverColegio, requiereColegio };
