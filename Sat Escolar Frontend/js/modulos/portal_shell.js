(function () {
  const ICONS = {
    home: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v9a1 1 0 0 0 1 1h3v-6h4v6h3a1 1 0 0 0 1-1v-9"/>',
    docentes: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    psicologos: '<path d="M20 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M12 11a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2Z"/><circle cx="12" cy="7" r="2"/>',
    estudiantes: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5"/>',
    casos: '<path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/>',
    panel: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
    campana: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    incidencia: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>',
    auditoria: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    respuestas: '<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M9 9h6M9 13h6M9 17h3"/>',
    formularios: '<path d="M15 4H7a2 2 0 0 0-2 2v13l4-2 3 2 3-2 3 2V9Z"/><path d="M9.5 11.5 11 13l3.5-3.5"/>',
    tests: '<path d="M9 5H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/><path d="M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2"/><path d="M12 12h4"/><path d="M12 16h4"/><path d="M8 12h.01"/><path d="M8 16h.01"/>',
    alertas: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>',
    chat: '<path d="M4 5h16v11H8l-4 4V5Z"/>',
    seguimiento: '<path d="M4 20V10M10 20V4M16 20v-7M4 20h16"/>',
    predicciones: '<path d="M12 2a10 10 0 1 0 10 10H12V2Z"/><path d="M20.66 7A10 10 0 0 0 14 2v6h6.66Z" opacity=".7"/>',
    derivaciones: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 11v-6a2 2 0 0 0-2-2H10a2 2 0 0 0-2 2v6"/><polyline points="9 11 12 14 15 11"/>',
    expediente: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    documentacion: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    notas: '<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    evidencias: '<path d="M4 5h16v11H8l-4 4V5Z"/>',
    tutoria: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    asistencias: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M9 16l2 2 4-4"/>',
    reporte: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    perfil: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    ficha: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>'
  };

  const MENUS = {
    director: [
      { key: 'inicio', label: 'Inicio', href: 'director.html#dir-inicio', icon: 'home' },
      { key: 'docentes', label: 'Docentes', href: 'director.html#dir-docentes', icon: 'docentes' },
      { key: 'psicologos', label: 'Psicólogos', href: 'director.html#dir-psicologos', icon: 'psicologos' },
      { key: 'estudiantes', label: 'Estudiantes', href: 'director.html#dir-estudiantes', icon: 'estudiantes' },
      { key: 'casos', label: 'Casos y derivaciones', href: 'casos.html', icon: 'casos' },
      { key: 'panel', label: 'Panel institucional', href: 'panel-institucional.html', icon: 'panel' },
      { key: 'notificaciones', label: 'Notificaciones', href: 'notificaciones.html', icon: 'campana' },
      { key: 'incidencia', label: 'Incidencia', href: 'director.html?incidencia=1', icon: 'incidencia' },
      { key: 'auditoria', label: 'Auditoría', href: 'director.html#dir-auditoria', icon: 'auditoria' }
    ],
    psicologo: [
      { key: 'ps-inicio', label: 'Inicio', href: 'psicologa.html#ps-inicio', icon: 'home' },
      { key: 'ps-respuestas', label: 'Respuestas', href: 'psicologa.html#ps-respuestas', icon: 'respuestas' },
      { key: 'ps-formularios', label: 'Formularios', href: 'psicologa.html#ps-formularios', icon: 'formularios' },
      { key: 'ps-tests-validados', label: 'Tests Validados', href: 'psicologa.html#ps-tests-validados', icon: 'tests' },
      { key: 'ps-alertas', label: 'Alertas de riesgo', href: 'psicologa.html#ps-alertas', icon: 'alertas' },
      { key: 'ps-chat', label: 'Chat anónimo', href: 'psicologa.html#ps-chat', icon: 'chat' },
      { key: 'ps-seguimiento', label: 'Seguimiento', href: 'psicologa.html#ps-seguimiento', icon: 'seguimiento' },
      { key: 'ps-predicciones', label: 'Predicciones IA', href: 'psicologa.html#ps-predicciones', icon: 'predicciones' },
      { key: 'ps-derivaciones', label: 'Derivaciones', href: 'psicologa.html#ps-derivaciones', icon: 'derivaciones' },
      { key: 'ps-expediente', label: 'Expediente', href: 'psicologa.html#ps-expediente', icon: 'expediente' },
      { key: 'ps-documentacion', label: 'Documentación', href: 'psicologa.html#ps-documentacion', icon: 'documentacion' },
      { key: 'ps-incidencias', label: 'Incidencias', href: 'psicologa.html#ps-incidencias', icon: 'incidencia' },
      { key: 'casos', label: 'Casos y derivaciones', href: 'casos.html', icon: 'casos' },
      { key: 'panel', label: 'Panel institucional', href: 'panel-institucional.html', icon: 'panel' },
      { key: 'notificaciones', label: 'Notificaciones', href: 'notificaciones.html', icon: 'campana' }
    ],
    docente: [
      { key: 'doc-salones', label: 'Inicio', href: 'docente.html#doc-salones', icon: 'home' },
      { key: 'doc-notas', label: 'Notas', href: 'docente.html#doc-notas', icon: 'notas' },
      { key: 'doc-cuestionarios', label: 'Cuestionarios', href: 'docente.html#doc-cuestionarios', icon: 'respuestas' },
      { key: 'doc-evidencias', label: 'Evidencias', href: 'docente.html#doc-evidencias', icon: 'evidencias' },
      { key: 'doc-tutoria', label: 'Registrar estudiante', href: 'docente.html#doc-tutoria', icon: 'tutoria', tutorOnly: true },
      { key: 'doc-asistencias', label: 'Asistencias', href: 'docente.html#doc-asistencias', icon: 'asistencias' },
      { key: 'incidencia', label: 'Incidencia', href: 'docente.html?incidencia=1', icon: 'incidencia' },
      { key: 'notificaciones', label: 'Notificaciones', href: 'notificaciones.html', icon: 'campana' }
    ],
    estudiante: [
      { key: 'est-inicio', label: 'Inicio', href: 'estudiante.html#est-inicio', icon: 'home' },
      { key: 'est-cuestionarios', label: 'Cuestionarios', href: 'estudiante.html#est-cuestionarios', icon: 'respuestas' },
      { key: 'reporte', label: 'Reporte anónimo', href: 'estudiante.html?reporte=1', icon: 'reporte' },
      { key: 'est-chat', label: 'Chat anónimo', href: 'estudiante.html#est-chat', icon: 'chat' },
      { key: 'est-perfil', label: 'Mi perfil', href: 'estudiante.html#est-perfil', icon: 'perfil' },
      { key: 'ficha', label: 'Ficha Diagnóstica', href: 'estudiante.html?ficha=1', icon: 'ficha' },
      { key: 'notificaciones', label: 'Notificaciones', href: 'notificaciones.html', icon: 'campana' }
    ]
  };

  const ROLE_LABELS = {
    director: 'DIRECTOR',
    psicologo: 'PSICÓLOGO',
    docente: 'DOCENTE',
    estudiante: 'ESTUDIANTE'
  };

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function svg(paths) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  }

  function getUserSafe() {
    try {
      return typeof getUser === 'function' ? (getUser() || {}) : {};
    } catch (_) {
      return {};
    }
  }

  const CTX_LIMIT = 5;
  const ctxState = {
    sesiones: [], sesionesVisibles: CTX_LIMIT,
    alertas: [], alertasVisibles: CTX_LIMIT,
    notifs: [], notifsVisibles: CTX_LIMIT
  };

  function ctxVerMas(total, visibles, key) {
    if (total <= CTX_LIMIT) return "";
    const abierto = visibles >= total;
    return `<button type="button" class="sat-side-more" data-ctx-more="${key}" aria-expanded="${abierto}">
      <span>${abierto ? "Ver menos" : "Ver más"}</span>
      <svg class="${abierto ? "up" : ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
    </button>`;
  }

  function ctxEmpty(text) {
    return `<div class="sat-side-empty">${esc(text)}</div>`;
  }

  function pintarCtxSesiones() {
    const cont = document.getElementById("satCtxSesiones");
    if (!cont) return;
    const sesiones = ctxState.sesiones;
    if (!sesiones.length) {
      cont.innerHTML = ctxEmpty("Hoy no hay sesiones programadas.");
      return;
    }
    const visibles = sesiones.slice(0, ctxState.sesionesVisibles);
    cont.innerHTML = `
      <div class="sat-side-list">
        ${visibles.map(s => `
          <div class="sat-side-session">
            <strong>${esc(s.nombre || `${s.grado} ${s.letra}`)}</strong>
            <span>Tutor: ${esc(s.tutor_nombres || "")} ${esc(s.tutor_apellidos || "")} · ${Number(s.total_estudiantes) || 0} estudiante(s)</span>
          </div>`).join("")}
      </div>
      ${ctxVerMas(sesiones.length, ctxState.sesionesVisibles, "sesiones")}`;
  }

  function pintarCtxAlertas() {
    const cont = document.getElementById("satCtxAlertas");
    if (!cont) return;
    const alertas = ctxState.alertas;
    if (!alertas.length) {
      cont.innerHTML = ctxEmpty("Sin alertas registradas.");
      return;
    }
    const visibles = alertas.slice(0, ctxState.alertasVisibles);
    cont.innerHTML = `
      <div class="sat-side-list">
        ${visibles.map(a => {
          const nivel = a.nivel_riesgo || a.nivel || "Medio";
          const alto = String(nivel).includes("Alto");
          let motivo = a.descripcion || a.mensaje || a.categoria_protocolo || "";
          try {
            const ms = Array.isArray(a.motivos) ? a.motivos : JSON.parse(a.motivos || "[]");
            if (ms.length) motivo = `${a.tipo ? a.tipo + ": " : ""}${ms[0]}`;
          } catch (_) {}
          return `<div class="sat-side-item ${alto ? "alto" : "medio"}">
            <div class="sat-side-item-icon">!</div>
            <div class="sat-side-item-text">
              <strong>${esc(`${a.nombres || ""} ${a.apellidos || ""}`.trim() || a.estudiante_nombre || "Estudiante")}</strong>
              <span>${esc(motivo)}</span>
            </div>
          </div>`;
        }).join("")}
      </div>
      ${ctxVerMas(alertas.length, ctxState.alertasVisibles, "alertas")}`;
  }

  function pintarCtxComunicados() {
    const cont = document.getElementById("satCtxComunicados");
    if (!cont) return;
    const notifs = ctxState.notifs;
    if (!notifs.length) {
      cont.innerHTML = ctxEmpty("No se encontraron anuncios.");
      return;
    }
    const visibles = notifs.slice(0, ctxState.notifsVisibles);
    cont.innerHTML = `
      <div class="sat-side-list">
        ${visibles.map(n => `
          <div class="sat-side-item comunicado ${n.leida ? "" : "nuevo"}">
            <div class="sat-side-item-icon">${n.leida ? "&#9993;" : "&#9679;"}</div>
            <div class="sat-side-item-text">
              <strong>${esc(n.titulo || "Notificación")}</strong>
              <span>${esc(n.mensaje || "")}</span>
            </div>
          </div>`).join("")}
      </div>
      ${ctxVerMas(notifs.length, ctxState.notifsVisibles, "notifs")}`;
  }

  async function cargarContexto() {
    const [sesiones, alertas, notifs] = await Promise.all([
      apiFetch("/postgres/psicologia/sesiones-hoy").catch(() => null),
      apiFetch("/postgres/alertas?estado=pendiente&limit=100").catch(() => null),
      apiFetch("/postgres/notificaciones?limite=100").catch(() => null)
    ]);
    ctxState.sesiones = sesiones?.sesiones || [];
    ctxState.alertas = alertas?.alertas || [];
    ctxState.notifs = Array.isArray(notifs) ? notifs : [];
    pintarCtxSesiones();
    pintarCtxAlertas();
    pintarCtxComunicados();
  }

  function crearAsideContexto() {
    const aside = document.createElement("aside");
    aside.className = "sat-context-panel";
    aside.innerHTML = `
      <div class="sat-side-card">
        <h3>Sesión de hoy</h3>
        <div id="satCtxSesiones"><div class="sat-side-empty">Cargando...</div></div>
      </div>
      <div class="sat-side-card">
        <h3>Alertas pendientes</h3>
        <div id="satCtxAlertas"><div class="sat-side-empty">Cargando...</div></div>
      </div>
      <div class="sat-side-card">
        <h3>Comunicados</h3>
        <div id="satCtxComunicados"><div class="sat-side-empty">Cargando...</div></div>
      </div>`;
    return aside;
  }

  function bindContexto(aside) {
    aside.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ctx-more]");
      if (!btn) return;
      const key = btn.dataset.ctxMore;
      if (key === "sesiones") {
        const total = ctxState.sesiones.length;
        ctxState.sesionesVisibles = ctxState.sesionesVisibles >= total ? CTX_LIMIT : Math.min(total, ctxState.sesionesVisibles + CTX_LIMIT);
        pintarCtxSesiones();
      } else if (key === "alertas") {
        const total = ctxState.alertas.length;
        ctxState.alertasVisibles = ctxState.alertasVisibles >= total ? CTX_LIMIT : Math.min(total, ctxState.alertasVisibles + CTX_LIMIT);
        pintarCtxAlertas();
      } else if (key === "notifs") {
        const total = ctxState.notifs.length;
        ctxState.notifsVisibles = ctxState.notifsVisibles >= total ? CTX_LIMIT : Math.min(total, ctxState.notifsVisibles + CTX_LIMIT);
        pintarCtxComunicados();
      }
    });
  }

  function initContextPanel(role) {
    if (!["director", "psicologo"].includes(role)) return;

    const wrapMain = document.querySelector("main.wrap");
    if (wrapMain) {
      if (document.querySelector(".sat-page-layout")) return;
      const layout = document.createElement("div");
      layout.className = "sat-page-layout";
      wrapMain.parentNode.insertBefore(layout, wrapMain);
      layout.appendChild(wrapMain);
      const aside = crearAsideContexto();
      layout.appendChild(aside);
      bindContexto(aside);
      cargarContexto();
      return;
    }

    const main = document.querySelector("main.main");
    if (!main || main.querySelector(".sat-context-panel") || main.querySelector(".right")) return;
    const topbar = main.querySelector(".topbar");
    if (!topbar) return;
    const layout = document.createElement("div");
    layout.className = "sat-main-layout";
    const content = document.createElement("div");
    content.className = "sat-main-content";
    let node = topbar.nextSibling;
    while (node) {
      const next = node.nextSibling;
      content.appendChild(node);
      node = next;
    }
    layout.appendChild(content);
    const aside = crearAsideContexto();
    layout.appendChild(aside);
    main.appendChild(layout);
    bindContexto(aside);
    cargarContexto();
  }

  function init() {
    const user = getUserSafe();
    const role = user.role;
    const menu = MENUS[role];
    if (!menu) return;

    if (document.querySelector(".sat-sidebar, .sidebar, .app-sidebar")) {
      initContextPanel(role);
      return;
    }

    const page = document.body.dataset.portalPage || '';
    const nombre = user.fullName || user.nombre || 'Usuario';
    const items = menu
      .filter(item => !item.tutorOnly || user.esTutor)
      .map(item => {
        const active = item.key === page ? ' active' : '';
        return `<a href="${esc(item.href)}" class="${active.trim()}">
          <span class="sat-nav-icon">${svg(ICONS[item.icon] || ICONS.home)}</span>
          <span>${esc(item.label)}</span>
        </a>`;
      })
      .join('');

    const shell = document.createElement('div');
    shell.innerHTML = `
      <aside class="sat-sidebar" id="satSidebar">
        <button type="button" class="sat-sidebar-close" aria-label="Cerrar menú">
          <svg viewBox="0 0 24 24"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>
        </button>
        <div class="sat-sidebar-brand">
          <img src="../assets/img/colegio/escudo-ofelia.png" alt="Escudo SAT">
          <div>
            <h1>SAT Escolar</h1>
            <span>SISTEMA DE ALERTA TEMPRANA</span>
          </div>
        </div>
        <div class="sat-user-card">
          <div class="sat-avatar">
            <svg viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>
          </div>
          <div class="sat-user-info">
            <small>Hola,</small>
            <strong>${esc(nombre)}</strong>
            <span class="sat-user-badge">${esc(ROLE_LABELS[role] || role)}</span>
          </div>
        </div>
        <div class="sat-menu-title">Panel</div>
        <nav class="sat-sidebar-nav">${items}</nav>
        <div class="sat-sidebar-logout">
          <button type="button" class="sat-logout-btn">
            <span class="sat-logout-icon">
              <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            </span>
            Cerrar sesión
          </button>
        </div>
      </aside>
      <button type="button" class="sat-sidebar-toggle" aria-label="Abrir menú">
        <svg viewBox="0 0 24 24"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
      </button>
      <div class="sat-sidebar-backdrop"></div>
    `;

    while (shell.firstChild) document.body.insertBefore(shell.firstChild, document.body.firstChild);
    document.body.classList.add('sat-has-sidebar');
    if (typeof window.initSidebarScroll === 'function') window.initSidebarScroll();
    setTimeout(() => { if (typeof window.initSidebarScroll === 'function') window.initSidebarScroll(); }, 0);

    const toggle = document.querySelector('.sat-sidebar-toggle');
    const close = document.querySelector('.sat-sidebar-close');
    const backdrop = document.querySelector('.sat-sidebar-backdrop');
    const logout = document.querySelector('.sat-logout-btn');

    toggle?.addEventListener('click', () => document.body.classList.toggle('sat-sidebar-open'));
    close?.addEventListener('click', () => document.body.classList.remove('sat-sidebar-open'));
    backdrop?.addEventListener('click', () => document.body.classList.remove('sat-sidebar-open'));
    logout?.addEventListener('click', () => {
      if (typeof cerrarSesion === 'function') cerrarSesion();
    });
    document.querySelectorAll('.sat-sidebar-nav a').forEach(link => {
      link.addEventListener('click', () => document.body.classList.remove('sat-sidebar-open'));
    });

    initContextPanel(role);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
