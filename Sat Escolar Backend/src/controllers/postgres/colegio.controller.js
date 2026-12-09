const bcrypt = require("bcryptjs");
const { query } = require("../../config/postgres");
const { respuestaError } = require("../../utils/respuestaError");
const { generarSlugUnico, colegioPublico, enlaceAlertaDocente } = require("../../utils/colegio");
const notificacionService = require("../../services/notificacionService");

function esAdminSistema(req) {
  return Boolean(req.user?.esAdministradorSistema);
}

async function asegurarConfiguracion(colegioId) {
  await query(
    `INSERT INTO configuracion_colegio (colegio_id, clave, valor)
     VALUES ($1,'plazos',$2::jsonb), ($1,'notificaciones',$3::jsonb), ($1,'publica',$4::jsonb)
     ON CONFLICT (colegio_id, clave) DO NOTHING`,
    [colegioId,
     JSON.stringify({ alerta_horas: 24, caso_horas: 72, derivacion_horas: 72 }),
     JSON.stringify({ email: true, sistema: true }),
     JSON.stringify({ activa: true })]
  );
  const r = await query("SELECT clave, valor FROM configuracion_colegio WHERE colegio_id = $1", [colegioId]);
  const cfg = {};
  r.rows.forEach(row => { cfg[row.clave] = row.valor; });
  return cfg;
}

async function listarColegios(req, res) {
  try {
    const soloPropio = !esAdminSistema(req);
    const params = [];
    let where = "";
    if (soloPropio) {
      params.push(Number(req.colegioId || req.user?.colegioId || 1));
      where = "WHERE c.id = $1";
    }
    const r = await query(
      `SELECT c.*,
              (SELECT COUNT(*)::int FROM secciones s WHERE s.colegio_id = c.id) AS secciones,
              (SELECT COUNT(*)::int FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id WHERE s.colegio_id = c.id AND e.activo = TRUE) AS estudiantes,
              (SELECT COUNT(*)::int FROM docentes d WHERE d.colegio_id = c.id AND d.activo = TRUE) AS docentes,
              (SELECT COUNT(*)::int FROM psicologos p WHERE p.colegio_id = c.id AND p.activo = TRUE) AS psicologos,
              (SELECT COUNT(*)::int FROM casos_seguimiento cs WHERE cs.colegio_id = c.id AND cs.estado_flujo <> 'cerrado') AS casos_abiertos
       FROM colegios c ${where} ORDER BY c.id`,
      params
    );
    res.json(r.rows.map(c => ({
      ...colegioPublico(c),
      direccion: c.direccion,
      telefono: c.telefono,
      correo_contacto: c.correo_contacto,
      activo: c.activo,
      secciones: c.secciones,
      estudiantes: c.estudiantes,
      docentes: c.docentes,
      psicologos: c.psicologos,
      casos_abiertos: c.casos_abiertos,
      puede_administrar: esAdminSistema(req)
    })));
  } catch (error) { respuestaError(res, error); }
}

async function crearColegio(req, res) {
  try {
    if (req.user?.role !== "director" || !esAdminSistema(req)) {
      return res.status(403).json({ error: "solo el administrador del sistema puede registrar colegios" });
    }
    const { nombre, slug, direccion, telefono, correoContacto, colorPrimario, colorSecundario, logoUrl } = req.body;
    if (!String(nombre || "").trim()) return res.status(400).json({ error: "el nombre del colegio es obligatorio" });
    const slugFinal = slug ? String(slug).toLowerCase().replace(/[^a-z0-9-]/g, "-") : await generarSlugUnico(nombre);
    const existe = await query("SELECT 1 FROM colegios WHERE slug = $1", [slugFinal]);
    if (existe.rows.length) return res.status(409).json({ error: "el slug ya está en uso" });
    const r = await query(
      `INSERT INTO colegios (nombre, slug, direccion, telefono, correo_contacto, color_primario, color_secundario, logo_url)
       VALUES ($1,$2,$3,$4,$5,COALESCE($6,'#03275f'),COALESCE($7,'#f2b51d'),$8) RETURNING *`,
      [String(nombre).trim(), slugFinal, direccion || null, telefono || null, correoContacto || null,
       colorPrimario || null, colorSecundario || null, logoUrl || null]
    );
    const colegio = r.rows[0];
    await asegurarConfiguracion(colegio.id);
    res.status(201).json({ colegio: { ...colegio, enlace_alerta: enlaceAlertaDocente(colegio) } });
  } catch (error) { respuestaError(res, error); }
}

async function actualizarColegio(req, res) {
  try {
    const id = Number(req.params.id);
    if (req.user?.role !== "director" || (!esAdminSistema(req) && id !== Number(req.colegioId))) {
      return res.status(403).json({ error: "no autorizado para modificar este colegio" });
    }
    const { nombre, slug, direccion, telefono, correoContacto, colorPrimario, colorSecundario, logoUrl, activo } = req.body;
    if (slug) {
      const existe = await query("SELECT 1 FROM colegios WHERE slug = $1 AND id <> $2", [slug, id]);
      if (existe.rows.length) return res.status(409).json({ error: "el slug ya está en uso" });
    }
    const r = await query(
      `UPDATE colegios SET
        nombre = COALESCE($2, nombre),
        slug = COALESCE($3, slug),
        direccion = COALESCE($4, direccion),
        telefono = COALESCE($5, telefono),
        correo_contacto = COALESCE($6, correo_contacto),
        color_primario = COALESCE($7, color_primario),
        color_secundario = COALESCE($8, color_secundario),
        logo_url = COALESCE($9, logo_url),
        activo = COALESCE($10, activo)
       WHERE id = $1 RETURNING *`,
      [id, nombre || null, slug || null, direccion || null, telefono || null, correoContacto || null,
       colorPrimario || null, colorSecundario || null, logoUrl || null,
       typeof activo === "boolean" ? activo : null]
    );
    if (!r.rows[0]) return res.status(404).json({ error: "colegio no encontrado" });
    res.json({ colegio: { ...r.rows[0], enlace_alerta: enlaceAlertaDocente(r.rows[0]) } });
  } catch (error) { respuestaError(res, error); }
}

async function miColegio(req, res) {
  try {
    const colegio = req.colegio;
    const config = await asegurarConfiguracion(colegio.id);
    res.json({ colegio: { ...colegio, enlace_alerta: enlaceAlertaDocente(colegio) }, configuracion: config });
  } catch (error) { respuestaError(res, error); }
}

async function guardarConfiguracion(req, res) {
  try {
    if (!["director", "psicologo"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const c = req.body || {};
    const claves = {
      plazos: {
        alerta_horas: Number(c.alerta_horas ?? c.plazos?.alerta_horas ?? 24),
        caso_horas: Number(c.caso_horas ?? c.plazos?.caso_horas ?? 72),
        derivacion_horas: Number(c.derivacion_horas ?? c.plazos?.derivacion_horas ?? 72)
      },
      notificaciones: {
        email: c.notificar_email ?? c.notificaciones?.email ?? true,
        sistema: c.notificar_sistema ?? c.notificaciones?.sistema ?? true
      },
      publica: {
        activa: c.alerta_publica_activa ?? c.publica?.activa ?? true,
        correo_psicologia: c.correo_psicologia ?? c.publica?.correo_psicologia ?? null,
        correo_direccion: c.correo_direccion ?? c.publica?.correo_direccion ?? null,
        telefono_emergencia: c.telefono_emergencia ?? c.publica?.telefono_emergencia ?? null,
        protocolo_version: c.protocolo_version ?? c.publica?.protocolo_version ?? "RM 383-2025-MINEDU"
      }
    };
    for (const [clave, valor] of Object.entries(claves)) {
      await query(
        `INSERT INTO configuracion_colegio (colegio_id, clave, valor, updated_at)
         VALUES ($1,$2,$3::jsonb,NOW())
         ON CONFLICT (colegio_id, clave) DO UPDATE SET valor = EXCLUDED.valor, updated_at = NOW()`,
        [req.colegioId, clave, JSON.stringify(valor)]
      );
    }
    res.json({ configuracion: claves });
  } catch (error) { respuestaError(res, error); }
}

async function resumenColegio(req, res) {
  try {
    const colegioId = req.colegioId;
    const r = await query(
      `SELECT
        (SELECT COUNT(*)::int FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id WHERE s.colegio_id = $1 AND e.activo) AS estudiantes,
        (SELECT COUNT(*)::int FROM secciones WHERE colegio_id = $1) AS secciones,
        (SELECT COUNT(*)::int FROM docentes WHERE colegio_id = $1 AND activo) AS docentes,
        (SELECT COUNT(*)::int FROM psicologos WHERE colegio_id = $1 AND activo) AS psicologos,
        (SELECT COUNT(*)::int FROM casos_seguimiento WHERE colegio_id = $1 AND estado_flujo <> 'cerrado') AS casos_abiertos,
        (SELECT COUNT(*)::int FROM casos_seguimiento WHERE colegio_id = $1 AND estado_flujo = 'nuevo') AS casos_nuevos,
        (SELECT COUNT(*)::int FROM incidencias WHERE colegio_id = $1 AND estado_revision = 'pendiente') AS alertas_pendientes,
        (SELECT COUNT(*)::int FROM derivaciones WHERE colegio_id = $1 AND estado = 'pendiente') AS derivaciones_pendientes,
        (SELECT COUNT(*)::int FROM derivaciones WHERE colegio_id = $1 AND destino = 'externa') AS derivaciones_externas,
        (SELECT COUNT(*)::int FROM notificaciones WHERE colegio_id = $1 AND leida = FALSE) AS notificaciones_pendientes`,
      [colegioId]
    );
    res.json(r.rows[0]);
  } catch (error) { respuestaError(res, error); }
}

async function listarPsicologos(req, res) {
  try {
    if (!["psicologo", "director"].includes(req.user?.role)) {
      return res.status(403).json({ error: "no autorizado" });
    }
    const r = await query(
      `SELECT p.id, p.nombres, p.apellidos, p.correo, p.tipo, p.codigo,
              COUNT(c.id) FILTER (WHERE c.estado_flujo <> 'cerrado')::int AS carga
       FROM psicologos p
       LEFT JOIN casos_seguimiento c ON c.psicologo_id = p.id
       WHERE p.colegio_id = $1 AND p.activo = TRUE
       GROUP BY p.id ORDER BY p.apellidos, p.nombres`,
      [req.colegioId]
    );
    res.json(r.rows);
  } catch (error) { respuestaError(res, error); }
}

async function crearAccesoColegio(req, res) {
  try {
    if (req.user?.role !== "director" || !esAdminSistema(req)) {
      return res.status(403).json({ error: "solo el administrador del sistema puede crear accesos" });
    }
    const { colegioId, rol, nombres, apellidos, correo, username, password, tipo } = req.body;
    if (!["director", "psicologo"].includes(rol)) return res.status(400).json({ error: "rol inválido" });
    if (!nombres || !apellidos || !correo || !password) {
      return res.status(400).json({ error: "nombres, apellidos, correo y contraseña son obligatorios" });
    }
    const colegio = await query("SELECT * FROM colegios WHERE id = $1", [Number(colegioId)]);
    if (!colegio.rows[0]) return res.status(404).json({ error: "colegio no encontrado" });
    const existe = await query(
      `SELECT 1 FROM usuarios WHERE LOWER(correo)=LOWER($1) OR LOWER(username)=LOWER($2)
       UNION SELECT 1 FROM docentes WHERE LOWER(correo)=LOWER($1)
       UNION SELECT 1 FROM estudiantes WHERE LOWER(correo)=LOWER($1)`,
      [correo, username || correo]
    );
    if (existe.rows.length) return res.status(409).json({ error: "el correo o usuario ya está registrado" });

    const hash = await bcrypt.hash(String(password), 10);
    const user = await query(
      `INSERT INTO usuarios (username, correo, password_hash, rol, nombres, apellidos, colegio_id, debe_cambiar_password)
       VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE) RETURNING id, username, correo, rol`,
      [String(username || correo).trim(), String(correo).trim().toLowerCase(), hash, rol,
       String(nombres).trim(), String(apellidos).trim(), Number(colegioId)]
    );
    if (rol === "psicologo") {
      await query(
        `INSERT INTO psicologos (usuario_id, colegio_id, codigo, nombres, apellidos, correo, tipo)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [user.rows[0].id, Number(colegioId), `PSI-${Date.now()}`, String(nombres).trim(),
         String(apellidos).trim(), String(correo).trim().toLowerCase(), tipo === "practicante" ? "practicante" : "nombrado"]
      );
    }
    notificacionService.notificarCuentaCreada({
      rol, colegioId: Number(colegioId), nombre: `${nombres} ${apellidos}`,
      correo: String(correo).trim().toLowerCase(), username: username || correo, password
    }).catch(() => {});
    res.status(201).json({ usuario: user.rows[0], colegio: colegio.rows[0] });
  } catch (error) { respuestaError(res, error); }
}

async function listarUsuariosColegio(req, res) {
  try {
    if (req.user?.role !== "director") return res.status(403).json({ error: "no autorizado" });
    const r = await query(
      `SELECT u.id, u.username, u.correo, u.rol, u.nombres, u.apellidos, u.activo,
              u.debe_cambiar_password, u.puede_ver_reportes, u.puede_gestionar_casos
       FROM usuarios u WHERE u.colegio_id = $1 ORDER BY u.rol, u.apellidos, u.nombres`,
      [req.colegioId]
    );
    res.json(r.rows);
  } catch (error) { respuestaError(res, error); }
}

async function actualizarPermisosUsuario(req, res) {
  try {
    if (req.user?.role !== "director") return res.status(403).json({ error: "no autorizado" });
    const { puedeVerReportes, puedeGestionarCasos, activo } = req.body;
    const r = await query(
      `UPDATE usuarios SET
         puede_ver_reportes = COALESCE($3, puede_ver_reportes),
         puede_gestionar_casos = COALESCE($4, puede_gestionar_casos),
         activo = COALESCE($5, activo),
         updated_at = NOW()
       WHERE id = $1 AND colegio_id = $2 RETURNING id, username, correo, rol, puede_ver_reportes, puede_gestionar_casos, activo`,
      [Number(req.params.id), req.colegioId,
       typeof puedeVerReportes === "boolean" ? puedeVerReportes : null,
       typeof puedeGestionarCasos === "boolean" ? puedeGestionarCasos : null,
       typeof activo === "boolean" ? activo : null]
    );
    if (!r.rows[0]) return res.status(404).json({ error: "usuario no encontrado en tu colegio" });
    res.json(r.rows[0]);
  } catch (error) { respuestaError(res, error); }
}

module.exports = {
  listarColegios,
  crearColegio,
  actualizarColegio,
  miColegio,
  guardarConfiguracion,
  resumenColegio,
  listarPsicologos,
  crearAccesoColegio,
  listarUsuariosColegio,
  actualizarPermisosUsuario,
  esAdminSistema,
  asegurarConfiguracion
};
