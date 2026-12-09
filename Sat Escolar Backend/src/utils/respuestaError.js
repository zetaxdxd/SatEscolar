// utils/respuestaError.js
// Respuesta uniforme para errores internos. En producción no expone detalles
// del sistema (mensajes de PostgreSQL, rutas, stack); solo los registra en logs.

function respuestaError(res, error) {
  const produccion = process.env.NODE_ENV === "production";
  const status = Number(error?.status || error?.statusCode) || 500;
  if (status >= 500) {
    const detalle = error && error.stack ? error.stack.split("\n").slice(0, 2).join(" | ") : String(error);
    console.error("[ERROR 500]", detalle);
  }
  const mensaje = produccion && status >= 500
    ? "Error interno del servidor"
    : String((error && error.message) || error);
  res.status(status).json({ error: mensaje });
}

module.exports = { respuestaError };