// Casos y derivaciones — módulo delta 2026
let _casos = [];
let _psicologos = [];
let _casoActual = null;
let _casoOrigen = "lista";
let _casosPagina = 1;
let _casosTotal = 0;
let _casosCargando = false;

const CASO_ESTADOS = {
  nuevo: { label: "Nuevo", clase: "nuevo" },
  asignado: { label: "Asignado", clase: "asignado" },
  en_atencion: { label: "En atención", clase: "atencion" },
  derivado: { label: "Derivado", clase: "derivado" },
  cerrado: { label: "Cerrado", clase: "cerrado" }
};

function _esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function _fecha(v) {
  if (!v) return "—";
  try { return new Date(v).toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" }); }
  catch (_) { return String(v); }
}

function _badge(estado) {
  const e = CASO_ESTADOS[estado] || { label: estado || "—", clase: "nuevo" };
  return `<span class="caso-badge ${e.clase}">${_esc(e.label)}</span>`;
}

function _prioridad(p) {
  const label = { baja: "Baja", media: "Media", alta: "Alta", critica: "Crítica" }[p] || p || "—";
  return `<span class="prio prio-${_esc(p || "media")}">${_esc(label)}</span>`;
}

async function cargarCasos(reset = true) {
  if (_casosCargando) return;
  const user = getUser();
  if (!["psicologo", "director"].includes(user.role)) {
    alert("Acceso no autorizado.");
    window.location.href = "../index.html";
    return;
  }
  if (reset) {
    _casosPagina = 1;
    _casos = [];
  }
  const qs = new URLSearchParams({ page: String(_casosPagina), limit: "5" });
  const estado = document.getElementById("casoFiltroEstado")?.value;
  const prioridad = document.getElementById("casoFiltroPrioridad")?.value;
  const q = document.getElementById("casoFiltroBusqueda")?.value.trim();
  if (estado) qs.set("estado", estado);
  if (prioridad) qs.set("prioridad", prioridad);
  if (q) qs.set("q", q);
  _casosCargando = true;
  try {
    const [data, resumen, ps] = await Promise.all([
      apiFetch(`/postgres/casos?${qs.toString()}`),
      apiFetch("/postgres/casos/resumen"),
      apiFetch("/postgres/colegio/psicologos").catch(() => [])
    ]);
    _casos = reset ? (data.casos || []) : _casos.concat(data.casos || []);
    _casosTotal = Number(data.total) || _casos.length;
    _psicologos = ps || [];
    pintarResumenCasos(resumen);
    pintarListaCasos();
  } catch (e) {
    document.getElementById("casoLista").innerHTML = `<div class="empty">${_esc(e.message)}</div>`;
    const more = document.getElementById("casoVerMas");
    if (more) more.innerHTML = "";
  } finally {
    _casosCargando = false;
  }
}

function verMasCasos() {
  if (_casosCargando || _casos.length >= _casosTotal) return;
  _casosPagina += 1;
  cargarCasos(false);
}

function pintarResumenCasos(r) {
  const el = document.getElementById("casoStats");
  if (!el) return;
  el.innerHTML = [
    ["Abiertos", r.abiertos, "azul"],
    ["Nuevos", r.nuevos, "morado"],
    ["En atención", r.en_atencion, "verde"],
    ["Vencidos", r.vencidos, "rojo"]
  ].map(([label, valor, color]) => `
    <div class="stat ${color}">
      <span>${label}</span>
      <strong>${Number(valor) || 0}</strong>
    </div>`).join("");
}

function pintarListaCasos() {
  const cont = document.getElementById("casoLista");
  if (!cont) return;
  if (!_casos.length) {
    cont.innerHTML = `<div class="empty">No hay casos con los filtros seleccionados.</div>`;
    const more = document.getElementById("casoVerMas");
    if (more) more.innerHTML = "";
    const pag = document.getElementById("casoPaginacion");
    if (pag) pag.textContent = "0 casos";
    return;
  }
  cont.innerHTML = _casos.map(c => `
    <article class="caso-card" onclick="abrirCaso(${c.id})">
      <div class="caso-card-top">
        <div>
          <h3>${_esc(c.apellidos)}, ${_esc(c.nombres)}</h3>
          <p>${_esc(c.seccion)} · ${_esc(c.codigo || "Sin código")}</p>
        </div>
        <div class="caso-card-badges">${_badge(c.estado_flujo)} ${_prioridad(c.nivel_prioridad)}</div>
      </div>
      <div class="caso-card-meta">
        <span>👤 ${_esc(c.psicologo_nombres ? `${c.psicologo_nombres} ${c.psicologo_apellidos || ""}` : "Sin asignar")}</span>
        <span>📝 ${c.total_acciones || 0} acciones</span>
        <span>🔀 ${c.total_derivaciones || 0} derivaciones</span>
        ${c.vencido ? `<span class="vencido">⏰ Vencido</span>` : ""}
      </div>
      <div class="caso-card-foot">
        <span>Actualizado: ${_fecha(c.fecha_actualizacion || c.fecha_creacion)}</span>
        <span>${_esc(c.origen || "manual")}</span>
      </div>
    </article>
  `).join("");
  const pag = document.getElementById("casoPaginacion");
  if (pag) pag.textContent = `${_casos.length} de ${_casosTotal} caso(s)`;
  const more = document.getElementById("casoVerMas");
  if (more) {
    const restantes = Math.max(0, _casosTotal - _casos.length);
    more.innerHTML = restantes > 0
      ? `<button class="btn-light" onclick="verMasCasos()">Ver más (${restantes})</button>`
      : "";
  }
}

async function abrirCaso(id) {
  try {
    const data = await apiFetch(`/postgres/casos/${id}`);
    _casoActual = data;
    _casoOrigen = "detalle";
    document.getElementById("casoVistaLista").classList.add("oculto");
    document.getElementById("casoVistaDetalle").classList.remove("oculto");
    pintarDetalleCaso(data);
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (e) {
    alert(e.message);
  }
}

function volverCasos() {
  _casoActual = null;
  document.getElementById("casoVistaDetalle").classList.add("oculto");
  document.getElementById("casoVistaLista").classList.remove("oculto");
  cargarCasos();
}

function pintarDetalleCaso(data) {
  const c = data.caso;
  const user = getUser();
  const director = user.role === "director";
  const cont = document.getElementById("casoVistaDetalle");
  const acciones = (data.acciones || []).map(a => `
    <div class="timeline-item">
      <div class="timeline-dot"></div>
      <div>
        <strong>${_esc(a.tipo_intervencion || "Acción")}</strong>
        <p>${_esc(a.descripcion || "")}</p>
        ${a.acuerdos ? `<p><b>Acuerdos:</b> ${_esc(a.acuerdos)}</p>` : ""}
        <small>${_fecha(a.fecha_intervencion)} · ${_esc(a.psicologo_nombres || a.creador_nombres || "Psicología")}</small>
      </div>
    </div>`).join("");
  const derivaciones = (data.derivaciones || []).map(d => `
    <div class="deriv-item">
      <strong>${_esc(d.destino)}</strong> · ${_esc(d.estado)}
      <p>${_esc(d.motivo || "")}</p>
      <small>${_fecha(d.fecha_derivacion)} ${d.institucion ? `· ${_esc(d.institucion)}` : ""}</small>
    </div>`).join("");
  const inc = data.incidencia;
  cont.innerHTML = `
    <div class="detalle-head">
      <button class="btn-light" onclick="volverCasos()">← Volver</button>
      <div class="detalle-title">
        <h2>${_esc(c.apellidos)}, ${_esc(c.nombres)}</h2>
        <p>${_esc(c.seccion)} · ${_esc(c.codigo || "")} · Creado ${_fecha(c.fecha_creacion)}</p>
      </div>
      <div class="detalle-badges">${_badge(c.estado_flujo)} ${_prioridad(c.nivel_prioridad)}</div>
    </div>

    ${c.descripcion ? `<div class="panel"><h3>Motivo del caso</h3><p>${_esc(c.descripcion)}</p></div>` : ""}

    ${inc ? `<div class="panel">
      <h3>Alerta de origen</h3>
      <p><b>Categoría:</b> ${_esc(inc.categoria_protocolo || "—")} · <b>Gravedad:</b> ${_esc(inc.gravedad || "—")}</p>
      <p><b>Fecha:</b> ${_esc(inc.fecha_incidencia || "—")} · <b>Denuncia:</b> ${inc.requiere_denuncia ? "Sí" : "No / por evaluar"}</p>
      ${data.archivos?.length ? `<div class="archivos">${data.archivos.map(a => `<span>📎 ${_esc(a.nombre_archivo)}</span>`).join("")}</div>` : ""}
    </div>` : ""}

    <div class="panel">
      <div class="panel-head">
        <h3>Gestión del caso</h3>
        <span>${c.plazo_atencion ? `Plazo: ${_fecha(c.plazo_atencion)}` : "Sin plazo"}</span>
      </div>
      <div class="gestion-grid">
        <div>
          <label>Psicólogo asignado</label>
          <select id="casoPsicologo">
            <option value="">Sin asignar</option>
            ${_psicologos.map(p => `<option value="${p.id}" ${Number(c.psicologo_id) === Number(p.id) ? "selected" : ""}>${_esc(p.nombres)} ${_esc(p.apellidos)} (${p.carga})</option>`).join("")}
          </select>
          <button class="btn-primary" onclick="asignarCasoActual()">Asignar</button>
        </div>
        <div>
          <label>Estado</label>
          <select id="casoEstado">
            ${Object.entries(CASO_ESTADOS).map(([k, v]) => `<option value="${k}" ${c.estado_flujo === k ? "selected" : ""}>${v.label}</option>`).join("")}
          </select>
          <button class="btn-light" onclick="cambiarEstadoCasoActual()">Actualizar</button>
        </div>
        ${director ? `<div class="full"><p class="hint">Dirección ve el resumen del caso. Las acciones clínicas y descripciones reservadas son visibles para el psicólogo asignado.</p></div>` : ""}
      </div>
    </div>

    ${!director ? `<div class="panel">
      <h3>Registrar acción</h3>
      <div class="form-grid">
        <div><label>Tipo</label><input id="accionTipo" placeholder="Entrevista, observación, acuerdo..."></div>
        <div><label>Próxima fecha (opcional)</label><input id="accionFecha" type="date"></div>
        <div class="full"><label>Descripción</label><textarea id="accionDescripcion" placeholder="Describe la intervención realizada..."></textarea></div>
        <div class="full"><label>Acuerdos</label><textarea id="accionAcuerdos" placeholder="Compromisos y acuerdos..." style="min-height:70px"></textarea></div>
      </div>
      <button class="btn-primary" onclick="registrarAccionActual()">Guardar acción</button>
    </div>` : ""}

    <div class="panel">
      <h3>Historial de acciones (${(data.acciones || []).length})</h3>
      <div class="timeline">${acciones || `<p class="hint">Sin acciones registradas.</p>`}</div>
    </div>

    ${!director ? `<div class="panel">
      <h3>Derivar caso</h3>
      <div class="form-grid">
        <div><label>Destino</label>
          <select id="derivDestino">
            <option value="psicologo">Psicología</option>
            <option value="tutor">Tutoría</option>
            <option value="direccion">Dirección</option>
            <option value="externa">Institución externa</option>
          </select>
        </div>
        <div><label>Tipo</label><select id="derivTipo"><option value="interna">Interna</option><option value="externa">Externa</option></select></div>
        <div class="full"><label>Motivo</label><textarea id="derivMotivo" placeholder="Motivo de la derivación..." style="min-height:70px"></textarea></div>
        <div id="derivExternaCampos" class="full form-grid oculto">
          <div><label>Institución</label><input id="derivInstitucion" placeholder="Centro de salud, DEMUNA..."></div>
          <div><label>Contacto</label><input id="derivContacto" placeholder="Teléfono o correo"></div>
          <div class="full"><label>Referencia</label><input id="derivReferencia" placeholder="N° de referencia u oficio"></div>
        </div>
      </div>
      <button class="btn-primary" onclick="derivarCasoActual()">Registrar derivación</button>
    </div>` : ""}

    <div class="panel">
      <h3>Derivaciones (${(data.derivaciones || []).length})</h3>
      ${derivaciones || `<p class="hint">Sin derivaciones registradas.</p>`}
    </div>
  `;
  const sel = document.getElementById("derivDestino");
  if (sel) sel.addEventListener("change", () => {
    document.getElementById("derivExternaCampos")?.classList.toggle("oculto", sel.value !== "externa" && document.getElementById("derivTipo").value !== "externa");
  });
  document.getElementById("derivTipo")?.addEventListener("change", () => {
    const externa = document.getElementById("derivTipo").value === "externa" || sel?.value === "externa";
    document.getElementById("derivExternaCampos")?.classList.toggle("oculto", !externa);
  });
}

async function asignarCasoActual() {
  if (!_casoActual) return;
  const psicologoId = Number(document.getElementById("casoPsicologo").value);
  if (!psicologoId) return alert("Selecciona un psicólogo.");
  try {
    await apiFetch(`/postgres/casos/${_casoActual.caso.id}/asignar`, {
      method: "POST",
      body: { psicologoId }
    });
    await abrirCaso(_casoActual.caso.id);
  } catch (e) { alert(e.message); }
}

async function cambiarEstadoCasoActual() {
  if (!_casoActual) return;
  const estado = document.getElementById("casoEstado").value;
  const motivo = estado === "cerrado" ? (prompt("Motivo de cierre:") || "") : null;
  try {
    await apiFetch(`/postgres/casos/${_casoActual.caso.id}/estado`, {
      method: "PUT",
      body: { estado, motivo }
    });
    await abrirCaso(_casoActual.caso.id);
  } catch (e) { alert(e.message); }
}

async function registrarAccionActual() {
  if (!_casoActual) return;
  const descripcion = document.getElementById("accionDescripcion").value.trim();
  if (!descripcion) return alert("Describe la acción realizada.");
  try {
    await apiFetch(`/postgres/casos/${_casoActual.caso.id}/acciones`, {
      method: "POST",
      body: {
        tipoIntervencion: document.getElementById("accionTipo").value.trim() || "Seguimiento",
        descripcion,
        acuerdos: document.getElementById("accionAcuerdos").value.trim() || null,
        proximaFecha: document.getElementById("accionFecha").value || null
      }
    });
    await abrirCaso(_casoActual.caso.id);
  } catch (e) { alert(e.message); }
}

async function derivarCasoActual() {
  if (!_casoActual) return;
  const destino = document.getElementById("derivDestino").value;
  const tipo = document.getElementById("derivTipo").value;
  const motivo = document.getElementById("derivMotivo").value.trim();
  if (!motivo) return alert("Ingresa el motivo de la derivación.");
  try {
    await apiFetch(`/postgres/casos/${_casoActual.caso.id}/derivaciones`, {
      method: "POST",
      body: {
        destino, tipo, motivo,
        institucion: document.getElementById("derivInstitucion")?.value.trim() || null,
        contacto: document.getElementById("derivContacto")?.value.trim() || null,
        referencia: document.getElementById("derivReferencia")?.value.trim() || null
      }
    });
    await abrirCaso(_casoActual.caso.id);
  } catch (e) { alert(e.message); }
}

document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("casoLista")) cargarCasos();
});
