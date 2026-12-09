const { query } = require("../config/postgres");

async function resumenEstudiante(estudianteId) {
  const r = await query(
    `SELECT a.id AS asignatura_id, a.nombre AS asignatura, a.codigo,
            ROUND(AVG(n.nota)::numeric, 2)::float AS promedio,
            COUNT(*)::int AS registros,
            COUNT(*) FILTER (WHERE n.nota < 11)::int AS desaprobadas,
            MIN(n.nota)::float AS minima
     FROM notas_simples n
     JOIN asignaturas a ON a.id = n.asignatura_id
     WHERE n.estudiante_id = $1
     GROUP BY a.id, a.nombre, a.codigo
     ORDER BY promedio ASC, a.nombre`,
    [Number(estudianteId)]
  );
  const cursos = r.rows;
  const promedioGeneral = cursos.length
    ? Math.round((cursos.reduce((s, c) => s + Number(c.promedio || 0), 0) / cursos.length) * 100) / 100
    : null;
  const enRiesgo = cursos.filter(c => Number(c.promedio) < 11 || Number(c.desaprobadas) >= 2);
  return {
    estudiante_id: Number(estudianteId),
    promedio_general: promedioGeneral,
    cursos,
    materias_en_riesgo: enRiesgo,
    en_riesgo: enRiesgo.length > 0 || (promedioGeneral !== null && promedioGeneral < 11)
  };
}

async function alertasRendimiento(colegioId = 1, { limite = 100, seccionIds = null } = {}) {
  const filtroSeccion = Array.isArray(seccionIds) && seccionIds.length
    ? `AND s.id = ANY($3::int[])`
    : "";
  const params = [Number(colegioId), Math.min(500, Math.max(1, Number(limite) || 100))];
  if (filtroSeccion) params.push(seccionIds.map(Number));
  const r = await query(
    `WITH promedios AS (
       SELECT e.id, e.nombres, e.apellidos, e.correo,
              s.id AS seccion_id, s.nombre AS seccion, s.nivel, s.grado, s.letra,
              ROUND(AVG(n.nota)::numeric, 2)::float AS promedio,
              COUNT(*) FILTER (WHERE n.nota < 11)::int AS desaprobadas,
              COUNT(DISTINCT n.asignatura_id)::int AS cursos
       FROM estudiantes e
       JOIN secciones s ON s.id = e.seccion_id
       LEFT JOIN notas_simples n ON n.estudiante_id = e.id
       WHERE s.colegio_id = $1 AND e.activo = TRUE
       GROUP BY e.id, s.id
     )
     SELECT * FROM promedios
     WHERE cursos > 0 AND (promedio < 11 OR desaprobadas >= 2)
     ${filtroSeccion}
     ORDER BY promedio ASC, desaprobadas DESC
     LIMIT $2`,
    params
  );
  return r.rows;
}

async function resumenRendimiento(colegioId = 1) {
  const r = await query(
    `WITH promedios AS (
       SELECT e.id, ROUND(AVG(n.nota)::numeric, 2)::float AS promedio,
              COUNT(*) FILTER (WHERE n.nota < 11)::int AS desaprobadas
       FROM estudiantes e
       JOIN secciones s ON s.id = e.seccion_id
       LEFT JOIN notas_simples n ON n.estudiante_id = e.id
       WHERE s.colegio_id = $1 AND e.activo = TRUE
       GROUP BY e.id
     )
     SELECT COUNT(*) FILTER (WHERE promedio IS NOT NULL)::int AS evaluados,
            COUNT(*) FILTER (WHERE promedio < 11 OR desaprobadas >= 2)::int AS en_riesgo,
            ROUND(AVG(promedio)::numeric, 2)::float AS promedio_general
     FROM promedios`,
    [Number(colegioId)]
  );
  return r.rows[0];
}

async function registrarCargaNotas({
  colegioId = 1,
  seccionId = null,
  asignaturaId = null,
  trimestreId = null,
  creadoPor = null,
  archivoNombre = null,
  totalFilas = 0,
  creados = 0,
  actualizados = 0,
  errores = []
}) {
  const r = await query(
    `INSERT INTO cargas_notas
      (colegio_id, seccion_id, asignatura_id, trimestre_id, creado_por, archivo_nombre, total_filas, creados, actualizados, errores)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING *`,
    [colegioId, seccionId, asignaturaId, trimestreId, creadoPor, archivoNombre, totalFilas, creados, actualizados, JSON.stringify(errores)]
  );
  return r.rows[0];
}

module.exports = {
  resumenEstudiante,
  alertasRendimiento,
  resumenRendimiento,
  registrarCargaNotas
};
