// Panel institucional delta 2026 — dashboard, alertas, rendimiento y colegios
let _panelSecciones = [];
let _panelColegios = [];
let _panelCuestionarios = [];
let _panelAlertasVisibles = 5;
let _panelAlertasData = [];

function _pEsc(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function _pFmt(v) {
  if (!v) return "—";
  try { return new Date(v).toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" }); }
  catch (_) { return String(v); }
}

function panelSlugSeleccionado() {
  return localStorage.getItem("sat_colegio_admin_slug") || "";
}

function pFetch(path, options = {}) {
  const slug = panelSlugSeleccionado();
  if (slug) options.headers = { ...(options.headers || {}), "x-colegio-slug": slug };
  return apiFetch(path, options);
}

async function panelInit() {
  const user = getUser();
  if (!["director", "psicologo"].includes(user.role)) {
    alert("Acceso no autorizado.");
    window.location.href = "../index.html";
    return;
  }
  document.getElementById("panelCrearCuestionario")?.classList.toggle("oculto", user.role !== "psicologo");
  document.getElementById("panelCrearColegio")?.classList.toggle("oculto", !(user.role === "director" && user.esAdministradorSistema));
  try {
    _panelSecciones = await pFetch("/postgres/secciones").catch(() => []);
    const sel = document.getElementById("panelSeccion");
    if (sel) {
      sel.innerHTML = `<option value="">Todas las secciones</option>` + (_panelSecciones || []).map(s =>
        `<option value="${s.id}">${_pEsc(s.nombre)}</option>`).join("");
    }
  } catch (_) {}
  await panelCargarTodo();
}

function panelQuery() {
  const anio = document.getElementById("panelAnio")?.value;
  const seccionId = document.getElementById("panelSeccion")?.value;
  const qs = new URLSearchParams();
  if (anio) qs.set("anio", anio);
  if (seccionId) qs.set("seccionId", seccionId);
  return qs.toString() ? `?${qs.toString()}` : "";
}

async function panelCargarTodo() {
  await Promise.all([
    panelCargarDashboard(),
    panelCargarAlertas(),
    panelCargarRendimiento(),
    panelCargarCuestionarios(),
    panelCargarColegios()
  ]);
  await panelCargarUsuarios();
  await cargarConfigPanel();
}

async function panelCargarDashboard() {
  try {
    const [data, ind] = await Promise.all([
      pFetch(`/postgres/dashboard${panelQuery()}`),
      pFetch(`/postgres/dashboard/indicadores${panelQuery()}`).catch(() => null)
    ]);
    pintarDashboard(data, ind);
  } catch (e) {
    document.getElementById("panelDashboard")?.insertAdjacentHTML("beforeend", `<div class="panel empty">${_pEsc(e.message)}</div>`);
  }
}

function pintarDashboard(d, ind) {
  const cont = document.getElementById("panelDashboard");
  if (!cont) return;
  const c = d.casos || {}, i = d.incidencias || {}, r = d.rendimiento || {};
  const maxCat = Math.max(1, ...(d.categorias || []).map(x => Number(x.total) || 0));
  cont.innerHTML = `
    <div class="kpis">
      <div class="kpi azul"><span>Casos abiertos</span><strong>${c.abiertos || 0}</strong><small>${c.nuevos || 0} nuevos · ${c.en_atencion || 0} en atención</small></div>
      <div class="kpi rojo"><span>Alertas pendientes</span><strong>${i.pendientes || 0}</strong><small>${i.derivadas_director || 0} derivadas a dirección</small></div>
      <div class="kpi verde"><span>Estudiantes evaluados</span><strong>${r.evaluados || 0}</strong><small>${r.en_riesgo || 0} en riesgo académico</small></div>
      <div class="kpi dorado"><span>Derivaciones pendientes</span><strong>${d.derivaciones?.pendientes || 0}</strong><small>${d.derivaciones?.externas || 0} externas</small></div>
    </div>
    ${ind ? `<div class="mini-kpis">
      <span>Tasa de casos por 100 estudiantes: <b>${ind.tasa_casos_100 ?? 0}</b></span>
      <span>Alertas últimos 30 días: <b>${ind.alertas_30d ?? 0}</b></span>
      <span>Promedio institucional: <b>${r.promedio_general ?? "—"}</b></span>
      <span>Cuestionarios respondidos: <b>${d.cuestionarios?.respuestas || 0}</b></span>
    </div>` : ""}
    <div class="two-col">
      <div class="panel">
        <h3>Alertas por categoría</h3>
        ${(d.categorias || []).length ? d.categorias.map(x => `
          <div class="bar-row">
            <span>${_pEsc(x.categoria)}</span>
            <div class="bar-track"><div class="bar-fill" style="width:${Math.round((Number(x.total) / maxCat) * 100)}%"></div></div>
            <b>${x.total}</b>
          </div>`).join("") : `<div class="empty">Sin alertas categorizadas.</div>`}
      </div>
      <div class="panel">
        <h3>Estado de casos</h3>
        <div class="donut-list">
          ${[["Nuevos", c.nuevos, "morado"], ["Asignados", c.asignados, "azul"], ["En atención", c.en_atencion, "verde"], ["Derivados", c.derivados, "dorado"], ["Cerrados", c.cerrados, "gris"]].map(([l, v, cl]) => `
            <div class="donut-item"><span class="dot ${cl}"></span><span>${l}</span><b>${v || 0}</b></div>`).join("")}
        </div>
        <div class="hint" style="margin-top:12px">Casos vencidos: <b style="color:#b91c1c">${c.vencidos || 0}</b></div>
      </div>
    </div>`;
}

async function panelCargarAlertas() {
  try {
    const data = await pFetch("/postgres/alertas?limit=100");
    _panelAlertasData = data.alertas || [];
    _panelAlertasVisibles = 5;
    pintarPanelAlertas();
  } catch (e) {
    const cont = document.getElementById("panelAlertas");
    if (cont) cont.innerHTML = `<div class="empty">${_pEsc(e.message)}</div>`;
  }
}

function pintarPanelAlertas() {
  const cont = document.getElementById("panelAlertas");
  if (!cont) return;
  if (!_panelAlertasData.length) {
    cont.innerHTML = `<div class="empty">Sin alertas registradas.</div>`;
    return;
  }
  const visibles = _panelAlertasData.slice(0, _panelAlertasVisibles);
  const restantes = _panelAlertasData.length - visibles.length;
  cont.innerHTML = `
    <div class="table-wrap"><table>
      <thead><tr><th>Estudiante</th><th>Categoría</th><th>Gravedad</th><th>Estado</th><th>Fecha</th></tr></thead>
      <tbody>${visibles.map(a => `
        <tr>
          <td><b>${_pEsc(a.apellidos)}, ${_pEsc(a.nombres)}</b><br><small>${_pEsc(a.seccion)}</small></td>
          <td>${_pEsc(a.categoria_protocolo || "Sin categoría")}</td>
          <td><span class="pill ${_pEsc(a.gravedad || "media")}">${_pEsc(a.gravedad || "media")}</span></td>
          <td>${_pEsc(a.estado_revision || "pendiente")}</td>
          <td>${_pFmt(a.created_at)}</td>
        </tr>`).join("")}</tbody>
    </table></div>
    ${restantes > 0 ? `<div class="ver-mas-wrap"><button class="btn-light" onclick="verMasPanelAlertas()">Ver más (${restantes})</button></div>` : ""}`;
}

function verMasPanelAlertas() {
  _panelAlertasVisibles += 5;
  pintarPanelAlertas();
}

async function panelCargarRendimiento() {
  try {
    const data = await pFetch("/postgres/rendimiento/alertas?limite=100");
    const cont = document.getElementById("panelRendimiento");
    if (!cont) return;
    cont.innerHTML = (data || []).length ? `
      <div class="table-wrap"><table>
        <thead><tr><th>Estudiante</th><th>Sección</th><th>Promedio</th><th>Desaprobadas</th><th>Cursos</th></tr></thead>
        <tbody>${data.map(e => `
          <tr>
            <td><b>${_pEsc(e.apellidos)}, ${_pEsc(e.nombres)}</b></td>
            <td>${_pEsc(e.seccion)}</td>
            <td><b style="color:${Number(e.promedio) < 11 ? "#b91c1c" : "#166534"}">${e.promedio ?? "—"}</b></td>
            <td>${e.desaprobadas || 0}</td>
            <td>${e.cursos || 0}</td>
          </tr>`).join("")}</tbody>
      </table></div>` : `<div class="empty">Sin estudiantes en riesgo académico.</div>`;
  } catch (e) {
    const cont = document.getElementById("panelRendimiento");
    if (cont) cont.innerHTML = `<div class="empty">${_pEsc(e.message)}</div>`;
  }
}

async function panelCargarCuestionarios() {
  try {
    _panelCuestionarios = await pFetch("/postgres/delta/cuestionarios");
    const cont = document.getElementById("panelCuestionarios");
    if (!cont) return;
    cont.innerHTML = (_panelCuestionarios || []).length ? _panelCuestionarios.map(f => `
      <div class="cuestionario-card">
        <div>
          <div class="cuestionario-badges">
            <span class="pill ${f.obligatorio ? "alta" : "media"}">${f.obligatorio ? "Obligatorio" : "Opcional"}</span>
            <span class="pill">${_pEsc(f.tipo || "general")}</span>
            ${f.publicado_en ? `<span class="pill verde">Publicado</span>` : `<span class="pill gris">Borrador</span>`}
          </div>
          <h4>${_pEsc(f.titulo)}</h4>
          <p>${_pEsc(f.descripcion || "")}</p>
          <small>${f.total_preguntas || 0} preguntas · ${f.total_respuestas || 0}/${f.total_envios || 0} respondidos · ${f.pendientes || 0} pendientes</small>
        </div>
        <div class="cuestionario-actions">
          <button class="btn-light" onclick="publicarCuestionarioPanel(${f.id})">Publicar</button>
          <button class="btn-light" onclick="recordarCuestionarioPanel(${f.id})">Recordar</button>
          <button class="btn-light" onclick="cerrarCuestionarioPanel(${f.id})">Cerrar</button>
        </div>
      </div>`).join("") : `<div class="empty">Aún no hay cuestionarios.</div>`;
  } catch (e) {
    const cont = document.getElementById("panelCuestionarios");
    if (cont) cont.innerHTML = `<div class="empty">${_pEsc(e.message)}</div>`;
  }
}

async function crearCuestionarioPanel() {
  const titulo = document.getElementById("cuestTitulo").value.trim();
  const descripcion = document.getElementById("cuestDescripcion").value.trim();
  const tipo = document.getElementById("cuestTipo").value;
  const anio = document.getElementById("cuestAnio").value;
  const obligatorio = document.getElementById("cuestObligatorio").checked;
  const nivel = document.getElementById("cuestNivel").value;
  const grado = document.getElementById("cuestGrado").value.trim();
  const seccion = document.getElementById("cuestSeccion").value.trim();
  const texto = document.getElementById("cuestPreguntas").value.trim();
  if (!titulo) return alert("Ingresa el título.");
  if (!texto) return alert("Agrega al menos una pregunta.");
  const preguntas = texto.split("\n").map(l => l.trim()).filter(Boolean).map(linea => {
    const partes = linea.split("|").map(p => p.trim());
    const pregunta = partes[0];
    const t = (partes[1] || "abierta").toLowerCase();
    const opciones = (partes[2] || "").split(",").map(o => o.trim()).filter(Boolean);
    return { pregunta, tipo: ["cerrada", "abierta", "likert"].includes(t) ? t : "abierta", opciones };
  });
  try {
    await pFetch("/postgres/delta/cuestionarios", {
      method: "POST",
      body: { titulo, descripcion, tipo, anio, obligatorio, nivel, grado, seccion, preguntas }
    });
    document.getElementById("cuestTitulo").value = "";
    document.getElementById("cuestDescripcion").value = "";
    document.getElementById("cuestPreguntas").value = "";
    await panelCargarCuestionarios();
    alert("Cuestionario creado.");
  } catch (e) { alert(e.message); }
}

async function publicarCuestionarioPanel(id) {
  if (!confirm("¿Publicar y enviar este cuestionario a los estudiantes del alcance seleccionado?")) return;
  try {
    const r = await pFetch(`/postgres/delta/cuestionarios/${id}/publicar`, { method: "POST", body: {} });
    alert(`Cuestionario enviado a ${r.enviados} estudiante(s).`);
    await panelCargarCuestionarios();
  } catch (e) { alert(e.message); }
}

async function recordarCuestionarioPanel(id) {
  try {
    const r = await pFetch(`/postgres/delta/cuestionarios/${id}/recordar`, { method: "POST", body: {} });
    alert(`Recordatorios enviados: ${r.recordatorios}.`);
  } catch (e) { alert(e.message); }
}

async function cerrarCuestionarioPanel(id) {
  if (!confirm("¿Cerrar este cuestionario? Los pendientes quedarán cerrados.")) return;
  try {
    await pFetch(`/postgres/delta/cuestionarios/${id}/cerrar`, { method: "POST", body: {} });
    await panelCargarCuestionarios();
  } catch (e) { alert(e.message); }
}

async function panelCargarColegios() {
  try {
    _panelColegios = await pFetch("/postgres/colegios");
    const cont = document.getElementById("panelColegios");
    if (!cont) return;
    const user = getUser();
    cont.innerHTML = `
      <div class="colegios-grid">
        ${(_panelColegios || []).map(c => `
          <div class="colegio-card ${c.id === Number(user.colegioId) ? "actual" : ""}">
            <div class="colegio-head">
              <div class="colegio-logo">${c.logo_url ? `<img src="${_pEsc(c.logo_url)}" alt="">` : "SAT"}</div>
              <div>
                <h4>${_pEsc(c.nombre)}</h4>
                <small>${_pEsc(c.slug)} · ${c.estudiantes || 0} estudiantes</small>
              </div>
            </div>
            <div class="colegio-stats">
              <span>${c.secciones || 0} secciones</span>
              <span>${c.docentes || 0} docentes</span>
              <span>${c.psicologos || 0} psicólogos</span>
              <span>${c.casos_abiertos || 0} casos abiertos</span>
            </div>
            <div class="colegio-links">
              <a href="${_pEsc(c.enlace_alerta)}" target="_blank">Abrir link de alerta</a>
              <button class="btn-light" onclick="copiarLinkColegio('${_pEsc(c.enlace_alerta)}')">Copiar link</button>
            </div>
            ${c.puede_administrar && user.esAdministradorSistema ? `<button class="btn-light" onclick="seleccionarColegioPanel('${_pEsc(c.slug)}')">Administrar este colegio</button>` : ""}
          </div>`).join("")}
      </div>
    `;
  } catch (e) {
    const cont = document.getElementById("panelColegios");
    if (cont) cont.innerHTML = `<div class="empty">${_pEsc(e.message)}</div>`;
  }
}

function copiarLinkColegio(enlace) {
  const url = location.origin + enlace;
  navigator.clipboard?.writeText(url).then(() => alert("Link copiado:\n" + url)).catch(() => prompt("Copia el link:", url));
}

function seleccionarColegioPanel(slug) {
  localStorage.setItem("sat_colegio_admin_slug", slug);
  panelCargarTodo();
  alert("Colegio seleccionado. La configuración y los paneles ahora corresponden a ese colegio.");
}

async function crearColegioPanel() {
  const nombre = document.getElementById("nuevoColegioNombre").value.trim();
  if (!nombre) return alert("Ingresa el nombre del colegio.");
  try {
    const r = await pFetch("/postgres/colegios", {
      method: "POST",
      body: { nombre, slug: document.getElementById("nuevoColegioSlug").value.trim() || undefined }
    });
    alert(`Colegio creado. Link de alerta: ${location.origin}${r.colegio.enlace_alerta}`);
    document.getElementById("nuevoColegioNombre").value = "";
    document.getElementById("nuevoColegioSlug").value = "";
    await panelCargarColegios();
  } catch (e) { alert(e.message); }
}

async function guardarConfigPanel() {
  try {
    const cfg = {
      alerta_horas: Number(document.getElementById("cfgAlertaHoras").value || 24),
      caso_horas: Number(document.getElementById("cfgCasoHoras").value || 72),
      derivacion_horas: Number(document.getElementById("cfgDerivacionHoras").value || 72),
      alerta_publica_activa: document.getElementById("cfgAlertaPublica").checked,
      correo_psicologia: document.getElementById("cfgCorreoPsicologia").value.trim(),
      correo_direccion: document.getElementById("cfgCorreoDireccion").value.trim(),
      telefono_emergencia: document.getElementById("cfgTelefonoEmergencia").value.trim()
    };
    await pFetch("/postgres/colegio/configuracion", { method: "PUT", body: cfg });
    alert("Configuración guardada.");
  } catch (e) { alert(e.message); }
}

async function panelCargarUsuarios() {
  const cont = document.getElementById("panelUsuarios");
  if (!cont) return;
  const user = getUser();
  if (user.role !== "director") { cont.innerHTML = `<div class="empty">Solo dirección gestiona accesos.</div>`; return; }
  try {
    const usuarios = await pFetch("/postgres/colegio/usuarios");
    cont.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>Usuario</th><th>Rol</th><th>Correo</th><th>Reportes</th><th>Casos</th><th>Activo</th></tr></thead>
        <tbody>${usuarios.map(u => `
          <tr>
            <td><b>${_pEsc(u.apellidos || "")}, ${_pEsc(u.nombres || u.username)}</b></td>
            <td>${_pEsc(u.rol)}</td>
            <td>${_pEsc(u.correo)}</td>
            <td><input type="checkbox" ${u.puede_ver_reportes ? "checked" : ""} onchange="togglePermiso(${u.id},'puedeVerReportes',this.checked)"></td>
            <td><input type="checkbox" ${u.puede_gestionar_casos ? "checked" : ""} onchange="togglePermiso(${u.id},'puedeGestionarCasos',this.checked)"></td>
            <td><input type="checkbox" ${u.activo ? "checked" : ""} onchange="togglePermiso(${u.id},'activo',this.checked)"></td>
          </tr>`).join("")}</tbody>
      </table></div>`;
  } catch (e) {
    cont.innerHTML = `<div class="empty">${_pEsc(e.message)}</div>`;
  }
}

async function togglePermiso(id, campo, valor) {
  try {
    await pFetch(`/postgres/colegio/usuarios/${id}/permisos`, { method: "PUT", body: { [campo]: valor } });
  } catch (e) {
    alert(e.message);
    await panelCargarUsuarios();
  }
}

async function panelExportar() {
  try {
    const res = await fetch(`${window.SAT_API_URL || "/api"}/postgres/dashboard/exportar${panelQuery()}`, {
      headers: { Authorization: `Bearer ${getToken()}`, ...(panelSlugSeleccionado() ? { "x-colegio-slug": panelSlugSeleccionado() } : {}) }
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "No se pudo exportar");
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "casos-sat-escolar.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  } catch (e) { alert(e.message); }
}

function panelTab(tab) {
  document.querySelectorAll(".panel-tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll(".panel-sec").forEach(s => s.classList.toggle("oculto", s.id !== `panel-${tab}`));
}

async function cargarConfigPanel() {
  try {
    const data = await pFetch("/postgres/colegio");
    const c = data.configuracion || {};
    const p = c.plazos || {}, pub = c.publica || {};
    document.getElementById("cfgAlertaHoras").value = p.alerta_horas ?? 24;
    document.getElementById("cfgCasoHoras").value = p.caso_horas ?? 72;
    document.getElementById("cfgDerivacionHoras").value = p.derivacion_horas ?? 72;
    document.getElementById("cfgAlertaPublica").checked = pub.activa !== false;
    document.getElementById("cfgCorreoPsicologia").value = pub.correo_psicologia || "";
    document.getElementById("cfgCorreoDireccion").value = pub.correo_direccion || "";
    document.getElementById("cfgTelefonoEmergencia").value = pub.telefono_emergencia || "";
  } catch (_) {}
}

document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("panelDashboard")) {
    panelInit();
    cargarConfigPanel();
  }
});
