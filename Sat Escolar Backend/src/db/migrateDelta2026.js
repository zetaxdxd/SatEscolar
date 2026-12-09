// Migración incremental del backlog 2026.
// Idempotente: se puede ejecutar varias veces sobre una BD con datos.
const { query, closePool } = require("../config/postgres");

async function run() {
  // ── Colegios ────────────────────────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS colegios (
      id SERIAL PRIMARY KEY,
      nombre VARCHAR(160) NOT NULL,
      slug VARCHAR(80) NOT NULL UNIQUE,
      logo_url TEXT,
      color_primario VARCHAR(20) NOT NULL DEFAULT '#063b91',
      color_secundario VARCHAR(20) NOT NULL DEFAULT '#f2b51d',
      direccion TEXT,
      telefono VARCHAR(30),
      correo_contacto VARCHAR(180),
      alerta_activa BOOLEAN NOT NULL DEFAULT TRUE,
      activo BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    INSERT INTO colegios (id, nombre, slug, correo_contacto)
    VALUES (1, 'I.E. Ofelia Velázquez', 'ofelia-velazquez', 'direccion@ofelia.edu.pe')
    ON CONFLICT DO NOTHING;
    SELECT setval(pg_get_serial_sequence('colegios', 'id'),
      GREATEST((SELECT COALESCE(MAX(id), 1) FROM colegios), 1));
  `);

  await query(`
    ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS colegio_id INTEGER REFERENCES colegios(id) ON UPDATE CASCADE ON DELETE SET NULL;
    ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS debe_cambiar_password BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS es_administrador_sistema BOOLEAN NOT NULL DEFAULT FALSE;
    UPDATE usuarios SET es_administrador_sistema = TRUE
      WHERE id = (SELECT MIN(id) FROM usuarios WHERE rol = 'director');
    ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS puede_gestionar_casos BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS puede_ver_reportes BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS es_responsable_toe BOOLEAN NOT NULL DEFAULT FALSE;
    UPDATE usuarios SET colegio_id = 1 WHERE colegio_id IS NULL;
    ALTER TABLE usuarios ALTER COLUMN colegio_id SET DEFAULT 1;
    ALTER TABLE usuarios ALTER COLUMN colegio_id SET NOT NULL;

    ALTER TABLE secciones ADD COLUMN IF NOT EXISTS colegio_id INTEGER REFERENCES colegios(id) ON UPDATE CASCADE ON DELETE SET NULL;
    UPDATE secciones SET colegio_id = 1 WHERE colegio_id IS NULL;
    ALTER TABLE secciones ALTER COLUMN colegio_id SET DEFAULT 1;
    ALTER TABLE secciones ALTER COLUMN colegio_id SET NOT NULL;
    ALTER TABLE secciones DROP CONSTRAINT IF EXISTS secciones_nivel_grado_letra_key;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_secciones_colegio_nivel_grado_letra
      ON secciones(colegio_id, nivel, grado, letra);

    ALTER TABLE docentes ADD COLUMN IF NOT EXISTS colegio_id INTEGER REFERENCES colegios(id) ON UPDATE CASCADE ON DELETE SET NULL;
    UPDATE docentes SET colegio_id = 1 WHERE colegio_id IS NULL;
    ALTER TABLE docentes ALTER COLUMN colegio_id SET DEFAULT 1;
    ALTER TABLE docentes ALTER COLUMN colegio_id SET NOT NULL;

    ALTER TABLE psicologos ADD COLUMN IF NOT EXISTS colegio_id INTEGER REFERENCES colegios(id) ON UPDATE CASCADE ON DELETE SET NULL;
    UPDATE psicologos SET colegio_id = 1 WHERE colegio_id IS NULL;
    ALTER TABLE psicologos ALTER COLUMN colegio_id SET DEFAULT 1;
    ALTER TABLE psicologos ALTER COLUMN colegio_id SET NOT NULL;
    ALTER TABLE psicologos ADD COLUMN IF NOT EXISTS tipo VARCHAR(20) NOT NULL DEFAULT 'nombrado';
    ALTER TABLE psicologos ADD COLUMN IF NOT EXISTS correo VARCHAR(180);
    UPDATE psicologos p SET correo = u.correo FROM usuarios u
      WHERE p.usuario_id = u.id AND p.correo IS NULL;
    ALTER TABLE psicologos DROP CONSTRAINT IF EXISTS psicologos_tipo_check;
    ALTER TABLE psicologos ADD CONSTRAINT psicologos_tipo_check CHECK (tipo IN ('nombrado', 'practicante'));
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS configuracion_colegio (
      id SERIAL PRIMARY KEY,
      colegio_id INTEGER NOT NULL REFERENCES colegios(id) ON UPDATE CASCADE ON DELETE CASCADE,
      clave VARCHAR(80) NOT NULL,
      valor JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE (colegio_id, clave)
    );
    INSERT INTO configuracion_colegio (colegio_id, clave, valor)
    VALUES
      (1, 'plazos', '{"alerta_horas":24,"caso_horas":72,"derivacion_horas":72}'::jsonb),
      (1, 'notificaciones', '{"email":true,"sistema":true}'::jsonb)
    ON CONFLICT (colegio_id, clave) DO NOTHING;
  `);

  // ── Protocolo RM 383-2025-MINEDU ────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS categorias_protocolo (
      codigo VARCHAR(50) PRIMARY KEY,
      nombre VARCHAR(180) NOT NULL,
      descripcion TEXT,
      genera_caso BOOLEAN NOT NULL DEFAULT TRUE,
      alerta_director BOOLEAN NOT NULL DEFAULT FALSE,
      requiere_denuncia BOOLEAN NOT NULL DEFAULT FALSE,
      responsable VARCHAR(120),
      plazo_horas INTEGER NOT NULL DEFAULT 72,
      pasos JSONB NOT NULL DEFAULT '[]'::jsonb,
      orden INTEGER NOT NULL DEFAULT 1,
      activo BOOLEAN NOT NULL DEFAULT TRUE
    );
    INSERT INTO categorias_protocolo
      (codigo, nombre, descripcion, genera_caso, alerta_director, requiere_denuncia, responsable, plazo_horas, pasos, orden)
    VALUES
      ('violencia_escolar_psi_fisica', 'Violencia psicológica y/o física entre escolares',
       'Agresión verbal, gestual, exclusión o física entre estudiantes.', TRUE, FALSE, FALSE,
       'Psicología / Tutoría', 72,
       '[{"orden":1,"accion":"Contener y separar a los involucrados","responsable":"Docente tutor"},{"orden":2,"accion":"Registrar relato y evidencias","responsable":"Docente que reporta"},{"orden":3,"accion":"Abrir caso y asignar psicólogo","responsable":"Psicología"}]'::jsonb, 1),
      ('acoso_escolar', 'Acoso escolar (bullying)',
       'Conducta hostil reiterada con desequilibrio de poder.', TRUE, TRUE, FALSE,
       'Psicología / Dirección', 48,
       '[{"orden":1,"accion":"Activar protocolo de acoso","responsable":"Psicología"},{"orden":2,"accion":"Entrevistar a estudiantes y testigos","responsable":"Psicología / Tutoría"},{"orden":3,"accion":"Informar a familias y dirección","responsable":"Dirección"}]'::jsonb, 2),
      ('violencia_armas', 'Violencia con armas',
       'Uso o amenaza con armas u objetos peligrosos.', TRUE, TRUE, TRUE,
       'Dirección / Psicología', 24,
       '[{"orden":1,"accion":"Resguardar la integridad y retirar el objeto","responsable":"Dirección"},{"orden":2,"accion":"Comunicar a familia y autoridad competente","responsable":"Dirección"},{"orden":3,"accion":"Abrir caso y contener","responsable":"Psicología"}]'::jsonb, 3),
      ('violencia_sexual_escolar', 'Violencia sexual entre escolares',
       'Tocamientos, exhibición, coerción o cualquier acto sexual no consentido.', FALSE, TRUE, TRUE,
       'Dirección / Psicología', 24,
       '[{"orden":1,"accion":"Proteger a la víctima y evitar revictimización","responsable":"Dirección"},{"orden":2,"accion":"Denunciar ante autoridad competente","responsable":"Dirección"},{"orden":3,"accion":"Acompañamiento psicológico y familiar","responsable":"Psicología"}]'::jsonb, 4),
      ('violencia_personal_ie_psi_fisica', 'Violencia psicológica y/o física del personal de la IE',
       'Agresión de personal de la institución educativa hacia un estudiante.', TRUE, TRUE, FALSE,
       'Dirección', 24,
       '[{"orden":1,"accion":"Separar al estudiante del riesgo","responsable":"Dirección"},{"orden":2,"accion":"Registrar denuncia interna y evidencias","responsable":"Dirección"},{"orden":3,"accion":"Derivar a instancia correspondiente","responsable":"Dirección"}]'::jsonb, 5),
      ('violencia_sexual_personal_ie', 'Violencia sexual del personal de la IE',
       'Acto sexual no consentido cometido por personal de la institución.', FALSE, TRUE, TRUE,
       'Dirección', 24,
       '[{"orden":1,"accion":"Proteger a la víctima y activar ruta de denuncia","responsable":"Dirección"},{"orden":2,"accion":"Comunicar a autoridad competente","responsable":"Dirección"},{"orden":3,"accion":"Acompañamiento psicológico","responsable":"Psicología"}]'::jsonb, 6),
      ('violencia_familiar_otra', 'Violencia familiar o de otra persona',
       'Violencia psicológica, física y/o sexual en el entorno familiar o por otra persona.', TRUE, TRUE, TRUE,
       'Psicología / Dirección', 48,
       '[{"orden":1,"accion":"Contener y evaluar riesgo","responsable":"Psicología"},{"orden":2,"accion":"Coordinar con familia o autoridad","responsable":"Dirección"},{"orden":3,"accion":"Abrir caso y seguimiento","responsable":"Psicología"}]'::jsonb, 7)
    ON CONFLICT (codigo) DO NOTHING;
  `);

  // ── Incidencias y archivos ──────────────────────────────────────────────
  await query(`
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS colegio_id INTEGER REFERENCES colegios(id) ON UPDATE CASCADE ON DELETE SET NULL;
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS categoria_protocolo VARCHAR(50);
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS subcategoria VARCHAR(120);
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS caso_id BIGINT;
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS origen VARCHAR(30) NOT NULL DEFAULT 'manual';
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS alerta_director BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS requiere_denuncia BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS acciones_inmediatas TEXT;
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS testigos TEXT;
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS lugar TEXT;
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS estado_revision VARCHAR(30) NOT NULL DEFAULT 'pendiente';
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS derivada_director BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS gravedad VARCHAR(20) NOT NULL DEFAULT 'media';
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS docente_id INTEGER REFERENCES docentes(id) ON UPDATE CASCADE ON DELETE SET NULL;
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS creado_por_nombre VARCHAR(160);
    ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS creado_por_correo VARCHAR(180);
    ALTER TABLE casos_seguimiento ADD COLUMN IF NOT EXISTS docente_id INTEGER REFERENCES docentes(id) ON UPDATE CASCADE ON DELETE SET NULL;
    ALTER TABLE seguimientos_psicopedagogicos ADD COLUMN IF NOT EXISTS docente_id INTEGER REFERENCES docentes(id) ON UPDATE CASCADE ON DELETE SET NULL;
    ALTER TABLE seguimientos_psicopedagogicos ALTER COLUMN psicologo_id DROP NOT NULL;
    ALTER TABLE derivaciones ADD COLUMN IF NOT EXISTS docente_id INTEGER REFERENCES docentes(id) ON UPDATE CASCADE ON DELETE SET NULL;
    ALTER TABLE derivaciones ADD COLUMN IF NOT EXISTS origen_nombre VARCHAR(160);
    UPDATE incidencias i SET colegio_id = s.colegio_id
      FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id
      WHERE i.estudiante_id = e.id AND i.colegio_id IS NULL;
    UPDATE incidencias SET colegio_id = 1 WHERE colegio_id IS NULL;
    ALTER TABLE incidencias ALTER COLUMN colegio_id SET DEFAULT 1;
    CREATE INDEX IF NOT EXISTS idx_incidencias_colegio_fecha ON incidencias(colegio_id, fecha_incidencia DESC);

    CREATE TABLE IF NOT EXISTS incidencia_archivos (
      id BIGSERIAL PRIMARY KEY,
      incidencia_id BIGINT NOT NULL REFERENCES incidencias(id) ON UPDATE CASCADE ON DELETE CASCADE,
      caso_id BIGINT,
      nombre_archivo VARCHAR(220) NOT NULL,
      tipo_mime VARCHAR(100) NOT NULL DEFAULT 'application/octet-stream',
      contenido_base64 TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_incidencia_archivos_incidencia ON incidencia_archivos(incidencia_id);
  `);

  // ── Casos ───────────────────────────────────────────────────────────────
  await query(`
    ALTER TABLE casos_seguimiento ALTER COLUMN psicologo_id DROP NOT NULL;
    ALTER TABLE casos_seguimiento ADD COLUMN IF NOT EXISTS colegio_id INTEGER REFERENCES colegios(id) ON UPDATE CASCADE ON DELETE SET NULL;
    ALTER TABLE casos_seguimiento ADD COLUMN IF NOT EXISTS estado_flujo VARCHAR(30) NOT NULL DEFAULT 'nuevo';
    ALTER TABLE casos_seguimiento ADD COLUMN IF NOT EXISTS codigo VARCHAR(30);
    ALTER TABLE casos_seguimiento ADD COLUMN IF NOT EXISTS origen VARCHAR(40) NOT NULL DEFAULT 'manual';
    ALTER TABLE casos_seguimiento ADD COLUMN IF NOT EXISTS incidencia_id BIGINT;
    ALTER TABLE casos_seguimiento ADD COLUMN IF NOT EXISTS descripcion TEXT;
    ALTER TABLE casos_seguimiento ADD COLUMN IF NOT EXISTS asignado_en TIMESTAMP;
    ALTER TABLE casos_seguimiento ADD COLUMN IF NOT EXISTS motivo_cierre TEXT;
    ALTER TABLE casos_seguimiento ADD COLUMN IF NOT EXISTS creado_por INTEGER REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE SET NULL;
    ALTER TABLE casos_seguimiento ADD COLUMN IF NOT EXISTS plazo_atencion TIMESTAMP;
    ALTER TABLE casos_seguimiento DROP CONSTRAINT IF EXISTS casos_seguimiento_estado_flujo_check;
    ALTER TABLE casos_seguimiento ADD CONSTRAINT casos_seguimiento_estado_flujo_check
      CHECK (estado_flujo IN ('nuevo','asignado','en_atencion','derivado','cerrado'));
    UPDATE casos_seguimiento c SET colegio_id = s.colegio_id
      FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id
      WHERE c.estudiante_id = e.id AND c.colegio_id IS NULL;
    UPDATE casos_seguimiento SET colegio_id = 1 WHERE colegio_id IS NULL;
    UPDATE casos_seguimiento SET estado_flujo = CASE
      WHEN estado = 'cerrado' THEN 'cerrado'
      WHEN estado = 'en_seguimiento' THEN 'en_atencion'
      WHEN psicologo_id IS NOT NULL THEN 'asignado'
      ELSE 'nuevo' END
      WHERE estado_flujo = 'nuevo';
    UPDATE casos_seguimiento SET codigo = 'CASO-' || TO_CHAR(fecha_creacion, 'YYYY') || '-' || LPAD(id::text, 5, '0')
      WHERE codigo IS NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_casos_codigo ON casos_seguimiento(codigo);
    CREATE INDEX IF NOT EXISTS idx_casos_colegio_flujo ON casos_seguimiento(colegio_id, estado_flujo, fecha_actualizacion DESC);
    CREATE INDEX IF NOT EXISTS idx_casos_psicologo_flujo ON casos_seguimiento(psicologo_id, estado_flujo, fecha_actualizacion DESC);

    CREATE OR REPLACE FUNCTION sat_caso_codigo() RETURNS trigger AS $$
    BEGIN
      IF NEW.codigo IS NULL OR NEW.codigo = '' THEN
        NEW.codigo := 'CASO-' || TO_CHAR(COALESCE(NEW.fecha_creacion, NOW()), 'YYYY') || '-' || LPAD(NEW.id::text, 5, '0');
      END IF;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
    DROP TRIGGER IF EXISTS trg_sat_caso_codigo ON casos_seguimiento;
    CREATE TRIGGER trg_sat_caso_codigo BEFORE INSERT ON casos_seguimiento
      FOR EACH ROW EXECUTE FUNCTION sat_caso_codigo();
  `);

  await query(`
    ALTER TABLE seguimientos_psicopedagogicos ALTER COLUMN psicologo_id DROP NOT NULL;
    ALTER TABLE seguimientos_psicopedagogicos ADD COLUMN IF NOT EXISTS creado_por INTEGER REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE SET NULL;
    ALTER TABLE seguimientos_psicopedagogicos ADD COLUMN IF NOT EXISTS evidencia_nombre VARCHAR(220);
    CREATE INDEX IF NOT EXISTS idx_seguimientos_caso_fecha ON seguimientos_psicopedagogicos(caso_id, fecha_intervencion DESC);
  `);

  // ── Derivaciones ────────────────────────────────────────────────────────
  await query(`
    ALTER TABLE derivaciones DROP CONSTRAINT IF EXISTS derivaciones_destino_check;
    ALTER TABLE derivaciones ADD CONSTRAINT derivaciones_destino_check
      CHECK (destino IN ('psicologo','tutor','direccion','externa'));
    ALTER TABLE derivaciones ADD COLUMN IF NOT EXISTS caso_id BIGINT;
    ALTER TABLE derivaciones ADD COLUMN IF NOT EXISTS colegio_id INTEGER REFERENCES colegios(id) ON UPDATE CASCADE ON DELETE SET NULL;
    ALTER TABLE derivaciones ADD COLUMN IF NOT EXISTS tipo VARCHAR(20) NOT NULL DEFAULT 'interna';
    ALTER TABLE derivaciones ADD COLUMN IF NOT EXISTS institucion VARCHAR(180);
    ALTER TABLE derivaciones ADD COLUMN IF NOT EXISTS contacto VARCHAR(180);
    ALTER TABLE derivaciones ADD COLUMN IF NOT EXISTS referencia VARCHAR(180);
    ALTER TABLE derivaciones ADD COLUMN IF NOT EXISTS resultado TEXT;
    ALTER TABLE derivaciones ADD COLUMN IF NOT EXISTS archivos JSONB NOT NULL DEFAULT '[]'::jsonb;
    UPDATE derivaciones d SET colegio_id = s.colegio_id
      FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id
      WHERE d.estudiante_id = e.id AND d.colegio_id IS NULL;
    UPDATE derivaciones SET colegio_id = 1 WHERE colegio_id IS NULL;
    ALTER TABLE derivaciones ALTER COLUMN colegio_id SET DEFAULT 1;
    CREATE INDEX IF NOT EXISTS idx_derivaciones_caso ON derivaciones(caso_id, fecha_derivacion DESC);
  `);

  // ── Notificaciones y cargas ─────────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS notificaciones (
      id BIGSERIAL PRIMARY KEY,
      colegio_id INTEGER NOT NULL DEFAULT 1 REFERENCES colegios(id) ON UPDATE CASCADE ON DELETE CASCADE,
      usuario_id INTEGER REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE CASCADE,
      docente_id INTEGER REFERENCES docentes(id) ON UPDATE CASCADE ON DELETE CASCADE,
      estudiante_id INTEGER REFERENCES estudiantes(id) ON UPDATE CASCADE ON DELETE CASCADE,
      tipo VARCHAR(50) NOT NULL DEFAULT 'general',
      titulo VARCHAR(180) NOT NULL,
      mensaje TEXT NOT NULL,
      caso_id BIGINT,
      incidencia_id BIGINT,
      leida BOOLEAN NOT NULL DEFAULT FALSE,
      email_enviado BOOLEAN NOT NULL DEFAULT FALSE,
      email_error TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS docente_id INTEGER REFERENCES docentes(id) ON UPDATE CASCADE ON DELETE CASCADE;
    ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS estudiante_id INTEGER REFERENCES estudiantes(id) ON UPDATE CASCADE ON DELETE CASCADE;
    ALTER TABLE notificaciones ALTER COLUMN usuario_id DROP NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_notificaciones_usuario ON notificaciones(usuario_id, leida, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_notificaciones_colegio ON notificaciones(colegio_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS cargas_notas (
      id BIGSERIAL PRIMARY KEY,
      colegio_id INTEGER NOT NULL DEFAULT 1 REFERENCES colegios(id) ON UPDATE CASCADE ON DELETE CASCADE,
      seccion_id INTEGER REFERENCES secciones(id) ON UPDATE CASCADE ON DELETE SET NULL,
      asignatura_id INTEGER REFERENCES asignaturas(id) ON UPDATE CASCADE ON DELETE SET NULL,
      trimestre_id INTEGER REFERENCES trimestres_academicos(id) ON UPDATE CASCADE ON DELETE SET NULL,
      archivo_nombre VARCHAR(220),
      total_filas INTEGER NOT NULL DEFAULT 0,
      importadas INTEGER NOT NULL DEFAULT 0,
      errores JSONB NOT NULL DEFAULT '[]'::jsonb,
      creado_por INTEGER REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE SET NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    ALTER TABLE cargas_notas ADD COLUMN IF NOT EXISTS creados INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE cargas_notas ADD COLUMN IF NOT EXISTS actualizados INTEGER NOT NULL DEFAULT 0;
    CREATE INDEX IF NOT EXISTS idx_cargas_notas_colegio ON cargas_notas(colegio_id, created_at DESC);
  `);

  // ── Alertas de riesgo: origen y detalle ─────────────────────────────────
  await query(`
    ALTER TABLE alertas_riesgo ADD COLUMN IF NOT EXISTS colegio_id INTEGER REFERENCES colegios(id) ON UPDATE CASCADE ON DELETE SET NULL;
    ALTER TABLE alertas_riesgo ADD COLUMN IF NOT EXISTS origen VARCHAR(40) NOT NULL DEFAULT 'motor_riesgo';
    ALTER TABLE alertas_riesgo ADD COLUMN IF NOT EXISTS detalle JSONB NOT NULL DEFAULT '{}'::jsonb;
    UPDATE alertas_riesgo a SET colegio_id = s.colegio_id
      FROM estudiantes e JOIN secciones s ON s.id = e.seccion_id
      WHERE a.estudiante_id = e.id AND a.colegio_id IS NULL;
    UPDATE alertas_riesgo SET colegio_id = 1 WHERE colegio_id IS NULL;
    ALTER TABLE alertas_riesgo ALTER COLUMN colegio_id SET DEFAULT 1;
    CREATE INDEX IF NOT EXISTS idx_alertas_riesgo_colegio ON alertas_riesgo(colegio_id, estado, creada_en DESC);
  `);

  // ── Notas numéricas en competencias ─────────────────────────────────────
  await query(`
    ALTER TABLE calificaciones_competencia ADD COLUMN IF NOT EXISTS nota_numerica NUMERIC(4,2);
    ALTER TABLE calificaciones_competencia ALTER COLUMN nivel_logro DROP NOT NULL;
    UPDATE calificaciones_competencia SET nota_numerica = CASE nivel_logro
      WHEN 'AD' THEN 20 WHEN 'A' THEN 16 WHEN 'B' THEN 12 WHEN 'C' THEN 6 ELSE NULL END
      WHERE nota_numerica IS NULL;
    ALTER TABLE calificaciones_competencia DROP CONSTRAINT IF EXISTS calificaciones_competencia_nota_numerica_check;
    ALTER TABLE calificaciones_competencia ADD CONSTRAINT calificaciones_competencia_nota_numerica_check
      CHECK (nota_numerica IS NULL OR (nota_numerica >= 0 AND nota_numerica <= 20));

    ALTER TABLE calificaciones_trimestrales_competencia ADD COLUMN IF NOT EXISTS nota_numerica NUMERIC(4,2);
    ALTER TABLE calificaciones_trimestrales_competencia ALTER COLUMN nivel_logro DROP NOT NULL;
    UPDATE calificaciones_trimestrales_competencia SET nota_numerica = CASE nivel_logro
      WHEN 'AD' THEN 20 WHEN 'A' THEN 16 WHEN 'B' THEN 12 WHEN 'C' THEN 6 ELSE NULL END
      WHERE nota_numerica IS NULL;
    ALTER TABLE calificaciones_trimestrales_competencia DROP CONSTRAINT IF EXISTS calificaciones_trimestrales_nota_numerica_check;
    ALTER TABLE calificaciones_trimestrales_competencia ADD CONSTRAINT calificaciones_trimestrales_nota_numerica_check
      CHECK (nota_numerica IS NULL OR (nota_numerica >= 0 AND nota_numerica <= 20));
  `);

  // ── Notas simples (por si una BD nueva no ejecutó la migración antigua) ──
  await query(`
    CREATE TABLE IF NOT EXISTS notas_simples (
      id SERIAL PRIMARY KEY,
      estudiante_id INTEGER NOT NULL REFERENCES estudiantes(id) ON UPDATE CASCADE ON DELETE CASCADE,
      asignatura_id INTEGER NOT NULL REFERENCES asignaturas(id) ON UPDATE CASCADE ON DELETE CASCADE,
      trimestre_id INTEGER NOT NULL REFERENCES trimestres_academicos(id) ON UPDATE CASCADE ON DELETE CASCADE,
      campo TEXT NOT NULL,
      nota NUMERIC(5,2) CHECK (nota >= 0 AND nota <= 20),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (estudiante_id, asignatura_id, trimestre_id, campo)
    );
    CREATE INDEX IF NOT EXISTS idx_notas_simples_trimestre ON notas_simples(asignatura_id, trimestre_id);
  `);

  // ── Formularios / cuestionarios ─────────────────────────────────────────
  await query(`
    ALTER TABLE formularios_psicologicos ADD COLUMN IF NOT EXISTS colegio_id INTEGER REFERENCES colegios(id) ON UPDATE CASCADE ON DELETE SET NULL;
    ALTER TABLE formularios_psicologicos ADD COLUMN IF NOT EXISTS tipo VARCHAR(30) NOT NULL DEFAULT 'general';
    ALTER TABLE formularios_psicologicos ADD COLUMN IF NOT EXISTS anio SMALLINT;
    ALTER TABLE formularios_psicologicos ADD COLUMN IF NOT EXISTS obligatorio BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE formularios_psicologicos ADD COLUMN IF NOT EXISTS instrucciones TEXT;
    ALTER TABLE formularios_psicologicos ADD COLUMN IF NOT EXISTS publicado_en TIMESTAMP;
    ALTER TABLE formularios_psicologicos ADD COLUMN IF NOT EXISTS cerrado_en TIMESTAMP;
    UPDATE formularios_psicologicos SET colegio_id = 1 WHERE colegio_id IS NULL;
    ALTER TABLE formularios_psicologicos ALTER COLUMN colegio_id SET DEFAULT 1;
    CREATE INDEX IF NOT EXISTS idx_formularios_colegio ON formularios_psicologicos(colegio_id, activo, created_at DESC);

    CREATE TABLE IF NOT EXISTS formulario_envios (
      id BIGSERIAL PRIMARY KEY,
      formulario_id INTEGER NOT NULL REFERENCES formularios_psicologicos(id) ON UPDATE CASCADE ON DELETE CASCADE,
      estudiante_id INTEGER NOT NULL REFERENCES estudiantes(id) ON UPDATE CASCADE ON DELETE CASCADE,
      estado VARCHAR(20) NOT NULL DEFAULT 'enviado',
      enviado_en TIMESTAMP NOT NULL DEFAULT NOW(),
      completado_en TIMESTAMP,
      UNIQUE (formulario_id, estudiante_id)
    );
    ALTER TABLE formulario_envios ADD COLUMN IF NOT EXISTS completado_en TIMESTAMP;
    CREATE INDEX IF NOT EXISTS idx_formulario_envios_formulario ON formulario_envios(formulario_id, enviado_en DESC);
  `);

  console.log("✅ Migración delta 2026 aplicada");
}

if (require.main === module) {
  run()
    .catch((error) => {
      console.error("❌ Error en migración delta 2026:", error.message);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}

module.exports = { run };
