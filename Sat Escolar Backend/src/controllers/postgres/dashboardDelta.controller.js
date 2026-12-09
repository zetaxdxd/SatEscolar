const { query } = require("../../config/postgres");
const academicoService = require("../../services/academicoDeltaService");
const { respuestaError } = require("../../utils/respuestaError");

function puedeVerPanel(req) {
  return ["director", "psicologo"].includes(req.user?.role) || Boolean(req.user?.puedeVerReportes);
}

function filtros(req) {
  const params = [Number(req.colegioId)];
  const casos = ["s.colegio_id = $1"];
  const incidencias = ["i.colegio_id = $1"];
  if (req.query.anio) {
    params.push(Number(req.query.anio));
    casos.push(`EXTRACT(YEAR FROM c.fecha_creacion) = $${params.length}`);
    incidencias.push(`EXTRACT(YEAR FROM i.fecha_incidencia) = $${params.length}`);
  }
  if (req.query.seccionId) {
    params.push(Number(req.query.seccionId));
    casos.push(`e.seccion_id = $${params.length}`);
    incidencias.push(`e.seccion_id = $${params.length}`);
  }
  return { params, casos: casos.join(" AND "), incidencias: incidencias.join(" AND ") };
}

async function resumen(req, res) {
  try {
    if (!puedeVerPanel(req)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const f = filtros(req);
    const casos = await query(
      `SELECT
         COUNT(*) FILTER (WHERE c.estado_flujo <> 'cerrado')::int AS abiertos,
         COUNT(*) FILTER (WHERE c.estado_flujo = 'nuevo')::int AS nuevos,
         COUNT(*) FILTER (WHERE c.estado_flujo = 'asignado')::int AS asignados,
         COUNT(*) FILTER (WHERE c.estado_flujo = 'en_atencion')::int AS en_atencion,
         COUNT(*) FILTER (WHERE c.estado_flujo = 'derivado')::int AS derivados,
         COUNT(*) FILTER (WHERE c.estado_flujo = 'cerrado')::int AS cerrados,
         COUNT(*) FILTER (WHERE c.estado_flujo <> 'cerrado' AND c.plazo_atencion < NOW())::int AS vencidos,
         COUNT(*) FILTER (WHERE c.nivel_prioridad IN ('alta','critica') AND c.estado_flujo <> 'cerrado')::int AS prioridad_alta
       FROM casos_seguimiento c
       JOIN estudiantes e ON e.id = c.estudiante_id
       JOIN secciones s ON s.id = e.seccion_id
       WHERE ${f.casos}`,
      f.params
    );
    const incidencias = await query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE i.estado_revision = 'pendiente')::int AS pendientes,
         COUNT(*) FILTER (WHERE i.derivada_director = TRUE)::int AS derivadas_director,
         COUNT(*) FILTER (WHERE i.categoria_protocolo LIKE '%sexual%')::int AS reservadas
       FROM incidencias i
       JOIN estudiantes e ON e.id = i.estudiante_id
       JOIN secciones s ON s.id = e.seccion_id
       WHERE ${f.incidencias}`,
      f.params
    );
    const categorias = await query(
      `SELECT COALESCE(i.categoria_protocolo, 'sin_categoria') AS categoria, COUNT(*)::int AS total
       FROM incidencias i
       JOIN estudiantes e ON e.id = i.estudiante_id
       JOIN secciones s ON s.id = e.seccion_id
       WHERE ${f.incidencias}
       GROUP BY i.categoria_protocolo ORDER BY total DESC`,
      f.params
    );
    const derivaciones = await query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE d.estado = 'pendiente')::int AS pendientes,
         COUNT(*) FILTER (WHERE d.destino = 'externa')::int AS externas
       FROM derivaciones d
       JOIN estudiantes e ON e.id = d.estudiante_id
       JOIN secciones s ON s.id = e.seccion_id
       WHERE s.colegio_id = $1`,
      [Number(req.colegioId)]
    );
    const rendimiento = await academicoService.resumenRendimiento(req.colegioId);
    const cuestionarios = await query(
      `SELECT COUNT(*)::int AS formularios,
              COUNT(*) FILTER (WHERE f.obligatorio = TRUE AND f.activo = TRUE)::int AS obligatorios_activos,
              (SELECT COUNT(*)::int FROM formulario_envios fe JOIN formularios_psicologicos f2 ON f2.id = fe.formulario_id
               WHERE f2.colegio_id = $1 AND fe.estado = 'completado') AS respuestas
       FROM formularios_psicologicos f WHERE f.colegio_id = $1`,
      [Number(req.colegioId)]
    );
    res.json({
      casos: casos.rows[0],
      incidencias: incidencias.rows[0],
      categorias: categorias.rows,
      derivaciones: derivaciones.rows[0],
      rendimiento,
      cuestionarios: cuestionarios.rows[0]
    });
  } catch (error) { respuestaError(res, error); }
}

async function indicadores(req, res) {
  try {
    if (!puedeVerPanel(req)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const f = filtros(req);
    const paramsEstudiantes = [Number(req.colegioId)];
    let filtroSeccion = "";
    if (req.query.seccionId) {
      paramsEstudiantes.push(Number(req.query.seccionId));
      filtroSeccion = ` AND e.seccion_id = $${paramsEstudiantes.length}`;
    }
    const estudiantes = await query(
      `SELECT COUNT(*)::int AS total FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id
       WHERE s.colegio_id = $1 AND e.activo = TRUE${filtroSeccion}`,
      paramsEstudiantes
    );
    const total = estudiantes.rows[0]?.total || 0;
    const resumen = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM casos_seguimiento c
          JOIN estudiantes e ON e.id = c.estudiante_id
          JOIN secciones s ON s.id = e.seccion_id
          WHERE ${f.casos} AND c.estado_flujo <> 'cerrado') AS casos_abiertos,
         (SELECT COUNT(*)::int FROM incidencias i
          JOIN estudiantes e ON e.id = i.estudiante_id
          JOIN secciones s ON s.id = e.seccion_id
          WHERE ${f.incidencias} AND i.created_at >= NOW() - INTERVAL '30 days') AS alertas_30d,
         (SELECT COUNT(*)::int FROM derivaciones d
          JOIN estudiantes e ON e.id = d.estudiante_id
          JOIN secciones s ON s.id = e.seccion_id
          WHERE s.colegio_id = $1 AND d.destino = 'externa') AS derivaciones_externas`,
      f.params
    );
    const r = resumen.rows[0];
    res.json({
      estudiantes: total,
      casos_abiertos: r.casos_abiertos,
      tasa_casos_100: total ? Math.round((r.casos_abiertos / total) * 10000) / 100 : 0,
      alertas_30d: r.alertas_30d,
      derivaciones_externas: r.derivaciones_externas,
      tasa_derivacion: total ? Math.round((r.derivaciones_externas / total) * 10000) / 100 : 0
    });
  } catch (error) { respuestaError(res, error); }
}

async function exportarCasos(req, res) {
  try {
    if (!puedeVerPanel(req)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const f = filtros(req);
    const r = await query(
      `SELECT c.codigo, c.estado_flujo, c.nivel_prioridad, c.fecha_creacion, c.plazo_atencion,
              c.cerrado_en, e.nombres, e.apellidos, s.nombre AS seccion,
              p.nombres AS psicologo_nombres, p.apellidos AS psicologo_apellidos,
              c.origen
       FROM casos_seguimiento c
       JOIN estudiantes e ON e.id = c.estudiante_id
       JOIN secciones s ON s.id = e.seccion_id
       LEFT JOIN psicologos p ON p.id = c.psicologo_id
       WHERE ${f.casos}
       ORDER BY c.fecha_creacion DESC`,
      f.params
    );
    const lineas = ["codigo,estado,prioridad,fecha_creacion,plazo,cerrado,nombres,apellidos,seccion,psicologo,origen"];
    for (const row of r.rows) {
      lineas.push([
        row.codigo, row.estado_flujo, row.nivel_prioridad,
        row.fecha_creacion?.toISOString?.() || "", row.plazo_atencion?.toISOString?.() || "",
        row.cerrado_en?.toISOString?.() || "", `"${row.nombres}"`, `"${row.apellidos}"`,
        row.seccion, `"${row.psicologo_nombres || ""} ${row.psicologo_apellidos || ""}"`, row.origen
      ].join(","));
    }
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=\"casos-sat-escolar.csv\"");
    res.send("\uFEFF" + lineas.join("\r\n"));
  } catch (error) { respuestaError(res, error); }
}

async function trazabilidad(req, res) {
  try {
    if (!puedeVerPanel(req)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const caso = await query(
      `SELECT c.*, e.nombres, e.apellidos, s.nombre AS seccion
       FROM casos_seguimiento c
       JOIN estudiantes e ON e.id = c.estudiante_id
       JOIN secciones s ON s.id = e.seccion_id
       WHERE c.id = $1 AND c.colegio_id = $2`,
      [Number(req.params.id), Number(req.colegioId)]
    );
    if (!caso.rows[0]) return res.status(404).json({ error: "caso no encontrado" });
    const eventos = [];
    eventos.push({ tipo: "caso", fecha: caso.rows[0].fecha_creacion, detalle: "Caso creado" });
    if (caso.rows[0].asignado_en) eventos.push({ tipo: "asignacion", fecha: caso.rows[0].asignado_en, detalle: "Caso asignado" });
    const acciones = await query(
      `SELECT 'accion' AS tipo, fecha_intervencion AS fecha, tipo_intervencion AS detalle, descripcion
       FROM seguimientos_psicopedagogicos WHERE caso_id = $1`,
      [Number(req.params.id)]
    );
    const derivaciones = await query(
      `SELECT 'derivacion' AS tipo, fecha_derivacion AS fecha, destino AS detalle, motivo AS descripcion
       FROM derivaciones WHERE caso_id = $1`,
      [Number(req.params.id)]
    );
    const alertas = caso.rows[0].incidencia_id
      ? await query(
          `SELECT 'alerta' AS tipo, created_at AS fecha, categoria_protocolo AS detalle, descripcion
           FROM incidencias WHERE id = $1`, [caso.rows[0].incidencia_id]
        )
      : { rows: [] };
    const notificaciones = await query(
      `SELECT 'notificacion' AS tipo, created_at AS fecha, titulo AS detalle, mensaje AS descripcion
       FROM notificaciones WHERE caso_id = $1`, [Number(req.params.id)]
    );
    eventos.push(...acciones.rows, ...derivaciones.rows, ...alertas.rows, ...notificaciones.rows);
    eventos.sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
    res.json({ caso: caso.rows[0], eventos });
  } catch (error) { respuestaError(res, error); }
}

module.exports = { resumen, indicadores, exportarCasos, trazabilidad };
