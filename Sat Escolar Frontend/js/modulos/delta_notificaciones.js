// Bandeja interna de notificaciones — SAT Escolar delta 2026
let _notifTodas = false;
let _notifVisibles = 5;

function _nEsc(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function _nFecha(v) {
  if (!v) return "";
  try { return new Date(v).toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" }); }
  catch (_) { return String(v); }
}

async function cargarNotificaciones() {
  const cont = document.getElementById("notifLista");
  if (!cont) return;
  try {
    const qs = new URLSearchParams({ limite: "100" });
    if (!_notifTodas) qs.set("soloNoLeidas", "true");
    const data = await apiFetch(`/postgres/notificaciones?${qs}`);
    const resumen = await apiFetch("/postgres/notificaciones/resumen").catch(() => ({ no_leidas: 0 }));
    const badge = document.getElementById("notifNoLeidas");
    if (badge) badge.textContent = resumen.no_leidas ?? 0;
    const verMas = document.getElementById("notifVerMas");
    if (!data.length) {
      cont.innerHTML = `<div class="empty">${_notifTodas ? "No hay notificaciones." : "No tienes notificaciones pendientes."}</div>`;
      if (verMas) verMas.innerHTML = "";
      return;
    }
    const iconos = { caso: "🗂️", alerta: "🚨", derivacion: "🔀", rendimiento: "📉", cuestionario: "📋", asignacion: "👤" };
    const visibles = data.slice(0, _notifVisibles);
    cont.innerHTML = visibles.map(n => `
      <article class="notif-item ${n.leida ? "leida" : "no-leida"}">
        <div class="notif-icon">${iconos[n.tipo] || "🔔"}</div>
        <div class="notif-body">
          <div class="notif-top">
            <strong>${_nEsc(n.titulo)}</strong>
            <span>${_nFecha(n.created_at)}</span>
          </div>
          <p>${_nEsc(n.mensaje)}</p>
          ${!n.leida ? `<button class="btn-light" onclick="marcarNotificacionLeida(${n.id})">Marcar como leída</button>` : `<span class="leida-tag">Leída</span>`}
        </div>
      </article>`).join("");
    if (verMas) {
      const restantes = data.length - visibles.length;
      verMas.innerHTML = restantes > 0
        ? `<button class="btn-light" onclick="verMasNotificaciones()">Ver más (${restantes})</button>`
        : "";
    }
  } catch (e) {
    cont.innerHTML = `<div class="empty">${_nEsc(e.message)}</div>`;
    const verMas = document.getElementById("notifVerMas");
    if (verMas) verMas.innerHTML = "";
  }
}

function verMasNotificaciones() {
  _notifVisibles += 5;
  cargarNotificaciones();
}

async function marcarNotificacionLeida(id) {
  try {
    await apiFetch(`/postgres/notificaciones/${id}/leida`, { method: "PUT", body: {} });
    await cargarNotificaciones();
  } catch (e) { alert(e.message); }
}

async function marcarTodasNotificaciones() {
  try {
    await apiFetch("/postgres/notificaciones/leidas", { method: "PUT", body: {} });
    await cargarNotificaciones();
  } catch (e) { alert(e.message); }
}

function alternarNotifTodas() {
  _notifTodas = !_notifTodas;
  _notifVisibles = 5;
  const b = document.getElementById("notifFiltroBtn");
  if (b) b.textContent = _notifTodas ? "Mostrar solo no leídas" : "Ver todas";
  cargarNotificaciones();
}

function volverPanelRol() {
  const rol = getUser().role;
  const destinos = { docente: "docente.html", psicologo: "psicologa.html", estudiante: "estudiante.html", director: "director.html" };
  window.location.href = destinos[rol] || "../index.html";
}

async function actualizarContadorNotificaciones() {
  const el = document.getElementById("bellNotifCount");
  if (!el) return;
  try {
    const resumen = await apiFetch("/postgres/notificaciones/resumen");
    const n = Number(resumen.no_leidas) || 0;
    el.textContent = n > 99 ? "99+" : String(n);
    el.style.display = n > 0 ? "inline-block" : "none";
  } catch (_) {}
}

document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("notifLista")) cargarNotificaciones();
  actualizarContadorNotificaciones();
});
