const { query } = require("../config/postgres");

function slugify(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70) || "colegio";
}

async function generarSlugUnico(nombre) {
  const base = slugify(nombre);
  let slug = base;
  let n = 2;
  while (true) {
    const existe = await query("SELECT 1 FROM colegios WHERE slug = $1", [slug]);
    if (!existe.rows.length) return slug;
    slug = `${base}-${n++}`;
  }
}

async function obtenerColegioPorSlug(slug) {
  const r = await query(
    `SELECT * FROM colegios WHERE slug = $1 AND activo = TRUE LIMIT 1`,
    [String(slug || "").trim().toLowerCase()]
  );
  return r.rows[0] || null;
}

async function obtenerColegioPorId(id) {
  const r = await query("SELECT * FROM colegios WHERE id = $1 LIMIT 1", [Number(id) || 1]);
  return r.rows[0] || null;
}

function colegioIdDeUsuario(user) {
  return Number(user?.colegioId || user?.colegio_id || 1);
}

async function colegioDeEstudiante(estudianteId) {
  const r = await query(
    `SELECT s.colegio_id FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id WHERE e.id = $1`,
    [Number(estudianteId)]
  );
  return r.rows[0]?.colegio_id || 1;
}

function enlaceAlertaDocente(colegio) {
  if (!colegio) return null;
  return `/alerta-docente/${colegio.slug}`;
}

function colegioPublico(colegio) {
  if (!colegio) return null;
  return {
    id: colegio.id,
    nombre: colegio.nombre,
    slug: colegio.slug,
    logo_url: colegio.logo_url || null,
    color_primario: colegio.color_primario,
    color_secundario: colegio.color_secundario,
    alerta_activa: colegio.alerta_activa,
    enlace_alerta: enlaceAlertaDocente(colegio)
  };
}

module.exports = {
  slugify,
  generarSlugUnico,
  obtenerColegioPorSlug,
  obtenerColegioPorId,
  colegioIdDeUsuario,
  colegioDeEstudiante,
  enlaceAlertaDocente,
  colegioPublico
};
