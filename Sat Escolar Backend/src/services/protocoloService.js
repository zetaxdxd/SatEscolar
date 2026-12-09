const { query } = require("../config/postgres");

async function listarCategorias() {
  const r = await query(
    `SELECT * FROM categorias_protocolo WHERE activo = TRUE ORDER BY orden, nombre`
  );
  return r.rows;
}

async function obtenerCategoria(codigo) {
  if (!codigo) return null;
  const r = await query(`SELECT * FROM categorias_protocolo WHERE codigo = $1 AND activo = TRUE`, [codigo]);
  return r.rows[0] || null;
}

function prioridadSugerida(categoria) {
  if (!categoria) return "media";
  if (["violencia_sexual_escolar", "violencia_sexual_personal_ie", "violencia_armas"].includes(categoria.codigo)) return "critica";
  if (["violencia_personal_ie_psi_fisica", "acoso_escolar", "violencia_familiar_otra"].includes(categoria.codigo)) return "alta";
  return "media";
}

function reglas(categoria) {
  return {
    genera_caso: categoria ? Boolean(categoria.genera_caso) : true,
    alerta_director: categoria ? Boolean(categoria.alerta_director) : false,
    requiere_denuncia: categoria ? Boolean(categoria.requiere_denuncia) : false,
    plazo_horas: categoria?.plazo_horas || 72,
    prioridad: prioridadSugerida(categoria)
  };
}

async function listarProtocoloPublico() {
  const categorias = await listarCategorias();
  return {
    base: "RM 383-2025-MINEDU",
    categorias: categorias.map(c => ({
      codigo: c.codigo,
      nombre: c.nombre,
      descripcion: c.descripcion,
      genera_caso: c.genera_caso,
      alerta_director: c.alerta_director,
      requiere_denuncia: c.requiere_denuncia,
      responsable: c.responsable,
      plazo_horas: c.plazo_horas,
      pasos: c.pasos
    }))
  };
}

module.exports = {
  listarCategorias,
  obtenerCategoria,
  prioridadSugerida,
  reglas,
  listarProtocoloPublico
};
