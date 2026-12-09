const express = require("express");
const colegio = require("../../controllers/postgres/colegio.controller");
const notificacion = require("../../controllers/postgres/notificacion.controller");
const alerta = require("../../controllers/postgres/alerta.controller");
const caso = require("../../controllers/postgres/caso.controller");
const academico = require("../../controllers/postgres/academicoDelta.controller");
const cuestionario = require("../../controllers/postgres/cuestionario.controller");
const dashboard = require("../../controllers/postgres/dashboardDelta.controller");

const router = express.Router();

router.get("/colegios", colegio.listarColegios);
router.post("/colegios", colegio.crearColegio);
router.put("/colegios/:id", colegio.actualizarColegio);
router.get("/colegio", colegio.miColegio);
router.put("/colegio/configuracion", colegio.guardarConfiguracion);
router.get("/colegio/resumen", colegio.resumenColegio);
router.get("/colegio/psicologos", colegio.listarPsicologos);
router.get("/colegio/usuarios", colegio.listarUsuariosColegio);
router.post("/colegio/accesos", colegio.crearAccesoColegio);
router.put("/colegio/usuarios/:id/permisos", colegio.actualizarPermisosUsuario);

router.get("/notificaciones", notificacion.listar);
router.get("/notificaciones/resumen", notificacion.resumen);
router.put("/notificaciones/leidas", notificacion.marcarTodas);
router.put("/notificaciones/:id/leida", notificacion.marcarLeida);

router.get("/protocolo/categorias", alerta.categorias);
router.post("/alertas-docente", alerta.crear);
router.get("/alertas/resumen", alerta.resumen);
router.get("/alertas", alerta.listar);
router.get("/alertas/:id", alerta.detalle);
router.put("/alertas/:id/revision", alerta.revision);

router.get("/casos/resumen", caso.resumen);
router.get("/casos/sugerir-psicologo", caso.sugerir);
router.get("/casos", caso.listar);
router.get("/casos/:id", caso.detalle);
router.post("/casos/:id/asignar", caso.asignar);
router.put("/casos/:id/estado", caso.cambiarEstado);
router.post("/casos/:id/acciones", caso.registrarAccion);
router.post("/casos/:id/derivaciones", caso.derivar);

router.get("/rendimiento/mi-resumen", academico.miResumen);
router.get("/rendimiento/estudiantes/:estudianteId", academico.resumenEstudiante);
router.get("/rendimiento/alertas", academico.alertasRendimiento);
router.get("/rendimiento/institucional", academico.resumenInstitucional);
router.get("/notas/plantilla", academico.plantillaNotas);
router.post("/notas/cargar", academico.cargarNotas);
router.get("/notas/cargas", academico.historialCargas);

router.get("/delta/banco-preguntas", cuestionario.bancoPreguntas);
router.get("/delta/cuestionarios", cuestionario.listar);
router.post("/delta/cuestionarios", cuestionario.crear);
router.put("/delta/cuestionarios/:id", cuestionario.editar);
router.post("/delta/cuestionarios/:id/publicar", cuestionario.publicar);
router.post("/delta/cuestionarios/:id/cerrar", cuestionario.cerrar);
router.get("/delta/cuestionarios/:id/seguimiento", cuestionario.seguimiento);
router.post("/delta/cuestionarios/:id/recordar", cuestionario.recordar);

router.get("/dashboard", dashboard.resumen);
router.get("/dashboard/indicadores", dashboard.indicadores);
router.get("/dashboard/exportar", dashboard.exportarCasos);
router.get("/dashboard/casos/:id/trazabilidad", dashboard.trazabilidad);

module.exports = router;
