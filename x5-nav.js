/* =====================================================================
   X5 Cuyo · Hub Comercial — Navegación común de las herramientas
   La misma barra del inicio (celular) y el mismo menú lateral (PC) en
   todas las herramientas, según el rol de quien ingresó.
   Cargar al final del <body>:  <script src="x5-nav.js"></script>
   ===================================================================== */
(function () {
  'use strict';
  if (window.X5Nav) return;

  const base = /\/radar\//.test(location.pathname) ? '../' : '';
  const pagina = base ? 'radar/index.html' : (location.pathname.split('/').pop() || 'index.html');
  if (pagina === 'index.html' || pagina === 'pase.html' || pagina === 'tarjeta.html') return;
  if (pagina === 'gestoria.html' && /[?&]demo=firma\b/.test(location.search)) return; // ejemplo público de la Firma DOM: sin menú del Hub

  let ses = null;
  try { ses = JSON.parse(localStorage.getItem('x5_session') || 'null'); } catch (e) {}
  if (!ses || !ses.user) return;
  const rol = ses.user.rol || '';
  // Pactador: fuera de Leads, Armador y Objeciones no hay nada (el Radar no carga x5-core.js, por eso se repite acá)
  if (rol === 'Pactador' && ['crm.html', 'armador.html', 'entrenador.html'].indexOf(pagina) < 0) { location.replace(base + 'crm.html?tab=leads'); return; }
  const JEFES = ['Gerente Comercial', 'Jefe de Ventas', 'Supervisor', 'Director Comercial General'];
  const SOLO = ['Personal', 'RRHH', 'Control'];
  if (SOLO.indexOf(rol) >= 0) return; // ven una sola herramienta: no hace falta navegación
  const jefe = JEFES.indexOf(rol) >= 0;
  const pacta = rol === 'Pactador'; // vendedor setter: solo Leads, Armador y Objeciones

  const IC = {
    inicio: '<path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/>',
    agenda: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>',
    leads: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 010 8"/>',
    crm: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    armador: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
    contratos: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    metricas: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/>',
    objeciones: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>',
    padrinos: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19M14.5 15l1.6-3.5"/>',
    auditoria: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M7 15l4-4 3 3 6-6"/><path d="M17 8h3v3"/>',
    asistencia: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    legajo: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
    dni: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2.5"/><path d="M13 10h5M13 14h3"/>',
    escaner: '<path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="4"/>',
    check: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    gestoria: '<path d="M4 4h10l6 6v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M14 4v6h6M7 14l2.5 2.5L14 12M7 9h4"/>',
    tarjeta: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
    mas: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    buscar: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg>`;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const HERR = [
    ['Mini CRM', 'crm.html', 'crm'], ['Armador de Plan', 'armador.html', 'armador'], ['Radar de Usados', 'radar/index.html', 'radar'],
    ['Auditoría', 'simulador.html', 'auditoria'], ['Objeciones', 'entrenador.html', 'objeciones'], ['Contratos', 'contratos.html', 'contratos'],
    ['Padrinos', 'padrinos.html', 'padrinos'], ['Legajos', 'unificador.html', 'legajo'], ['Validador DNI', 'dni.html', 'dni'],
    ['X5 Check', 'x5check.html', 'check'], ['Ingreso y egreso', 'asistencia.html', 'asistencia'], ['Mi tarjeta', 'mi-tarjeta.html', 'tarjeta']
  ].concat(['Gerente Comercial', 'Gestoría', 'Supervisor', 'Director Comercial General'].indexOf(rol) >= 0 ? [['Gestoría', 'gestoria.html', 'gestoria']] : []);
  // [texto, enlace, ícono, pestaña del CRM que lo enciende]
  // Rol «Gestoría»: solo su módulo y las herramientas de documentos
  const gestor = rol === 'Gestoría';
  if (gestor) HERR.splice(0, HERR.length, ['Gestoría', 'gestoria.html', 'gestoria'], ['Legajos', 'unificador.html', 'legajo'], ['Validador DNI', 'dni.html', 'dni'], ['X5 Check', 'x5check.html', 'check']);
  if (pacta) HERR.splice(0, HERR.length, ['Leads', 'crm.html?tab=leads&ver=hoy', 'leads', ['leads', 'agenda']], ['Armador de Plan', 'armador.html', 'armador'], ['Objeciones', 'entrenador.html', 'objeciones']);
  const BARRA = gestor ? HERR.map(h => h.slice()) : pacta
    ? [['Inicio', 'index.html', 'inicio']].concat(HERR.map(h => h.slice()), [['Más', '#mas', 'mas']])
    : jefe
    ? [['Inicio', 'index.html', 'inicio'], ['CRM', 'crm.html', 'crm', ['agenda', 'leads', 'ventas', 'resumen']], ['Contratos', 'contratos.html', 'contratos'], ['Métricas', 'crm.html?tab=dashboard', 'metricas', ['dashboard']], ['Más', '#mas', 'mas']]
    : [['Inicio', 'index.html', 'inicio'], ['Agenda', 'crm.html?tab=agenda&ver=hoy', 'agenda', ['agenda', 'ventas', 'resumen', 'dashboard']], ['Leads', 'crm.html?tab=leads&ver=hoy', 'leads', ['leads']], ['Armador', 'armador.html', 'armador'], ['Más', '#mas', 'mas']];
  const LATERAL = gestor ? [] : pacta ? [['Inicio', 'index.html', 'inicio']] : [['Inicio', 'index.html', 'inicio'], ['Agenda', 'crm.html?tab=agenda&ver=hoy', 'agenda', ['agenda', 'ventas', 'resumen']], ['Leads', 'crm.html?tab=leads&ver=hoy', 'leads', ['leads']]]
    .concat(jefe ? [['Métricas', 'crm.html?tab=dashboard', 'metricas', ['dashboard']]] : []);

  const archivo = (h) => h.split('?')[0];
  let tabCRM = new URLSearchParams(location.search).get('tab') || 'agenda';
  const esActual = (it) => archivo(it[1]) === pagina && (pagina !== 'crm.html' || !it[3] || it[3].indexOf(tabCRM) >= 0);

  const ini = String(ses.user.nombre || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const enlace = (it, extra) => `<a href="${base + it[1]}" data-h="${it[1]}" ${extra || ''}>${svg(it[2])}<span>${esc(it[0])}</span></a>`;

  function montar() {
    if (document.getElementById('x5-nav')) return;
    const nav = document.createElement('nav');
    nav.id = 'x5-nav'; nav.className = 'x5-nav'; nav.setAttribute('aria-label', 'Navegación principal');
    nav.innerHTML = BARRA.map(it => enlace(it)).join('');
    const side = document.createElement('aside');
    side.id = 'x5-side'; side.className = 'x5-side'; side.setAttribute('aria-label', 'Menú del Hub');
    side.innerHTML = `<a class="x5-side-logo" href="${base}index.html" aria-label="Inicio del Hub"><img class="logo" src="${base}brand/x5-logo-blanco.png" alt="X5 Argentina"></a>
      <button type="button" class="x5-side-buscar" data-buscar>${svg('buscar')}<span>Buscar</span><kbd>/</kbd></button>
      ${LATERAL.map(it => enlace(it)).join('')}
      <h3>Herramientas</h3>${HERR.filter(h => archivo(h[1]) !== 'crm.html' || pacta).map(h => enlace(h)).join('')}
      <button type="button" class="x5-yo" data-mas><span class="x5-ini">${esc(ini)}</span><span><b>${esc(ses.user.nombre)}</b><span>${esc(rol)}</span></span></button>`;
    const mas = document.createElement('div');
    mas.className = 'x5-sheet-bg'; mas.id = 'x5-mas';
    mas.innerHTML = `<div class="x5-sheet" role="dialog" aria-modal="true" aria-labelledby="x5-mas-t">
      <div class="x5-mas-yo"><span class="x5-ini">${esc(ini)}</span><div><b id="x5-mas-t">${esc(ses.user.nombre)}</b><span>${esc(rol)}</span></div></div>
      <button type="button" class="x5-mas-buscar" data-buscar>${svg('buscar')}${pacta ? 'Buscar lead o teléfono' : 'Buscar cliente, teléfono o contrato'}</button>
      <div class="x5-mas-grid">${HERR.map(h => enlace(h)).join('')}</div>
      <button type="button" class="btn btn-ghost" data-salir>${svg('salir')}Cerrar sesión</button>
      <button type="button" class="btn btn-ghost" data-cerrar style="margin-top:8px">Volver</button></div>`;
    document.body.append(side, nav, mas);
    // Buscador general: lupa en el encabezado de cada herramienta
    if (!window.X5Buscar) { const sc = document.createElement('script'); sc.src = base + 'x5-buscar.js'; document.body.appendChild(sc); }
    const top = document.querySelector('.x5-top');
    if (top) { const lb = document.createElement('button'); lb.type = 'button'; lb.className = 'x5-lupa'; lb.setAttribute('data-buscar', ''); lb.setAttribute('aria-label', 'Buscar cliente, teléfono o contrato'); lb.innerHTML = svg('buscar'); if (!top.querySelector('.spacer')) { const sp = document.createElement('div'); sp.className = 'spacer'; top.appendChild(sp); } top.appendChild(lb); }
    document.body.classList.add('x5-con-nav');
    // En el CRM, la pestaña abierta manda (el enlace con ?tab= ya se pudo haber limpiado de la dirección)
    if (pagina === 'crm.html') { const t = document.querySelector('.tab.active'); if (t) tabCRM = t.id.replace('tab-', ''); }
    if (document.querySelector('.x5-cta')) document.body.classList.add('x5-con-cta');
    marcar();

    const abrir = () => { mas.classList.add('open'); const b = mas.querySelector('a'); b && b.focus(); };
    const cerrar = () => mas.classList.remove('open');
    document.addEventListener('click', (e) => {
      const a = e.target.closest('#x5-nav a, #x5-side a, #x5-mas a, [data-mas]');
      if (e.target.closest('[data-cerrar]') || e.target === mas) return cerrar();
      if (e.target.closest('#x5-mas [data-salir]')) return salir();
      if (e.target.closest('[data-buscar]')) { cerrar(); if (window.X5Buscar) X5Buscar.abrir(); return; }
      if (!a) return;
      const h = a.getAttribute('data-h');
      if (a.hasAttribute('data-mas') || h === '#mas') { e.preventDefault(); return abrir(); }
      // Dentro del CRM, Agenda/Leads/Métricas cambian de pestaña sin recargar
      if (pagina === 'crm.html' && archivo(h) === 'crm.html' && typeof window.X5IrTab === 'function') {
        e.preventDefault(); cerrar();
        const p = new URLSearchParams(h.split('?')[1] || '');
        window.X5IrTab(p.get('tab') || 'agenda', p.get('ver') || '');
      }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });
  }

  function marcar() {
    document.querySelectorAll('#x5-nav a, #x5-side a').forEach(a => {
      const h = a.getAttribute('data-h'); if (!h || h === '#mas') return;
      const lista = a.closest('#x5-nav') ? BARRA : LATERAL.concat(HERR);
      const it = lista.find(x => x[1] === h);
      if (it && esActual(it)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  function salir() {
    let pend = [];
    try { pend = JSON.parse(localStorage.getItem('x5_outbox') || '[]') || []; } catch (e) {}
    if (pend.length && !confirm(`Hay ${pend.length} cambio(s) del CRM sin enviar. Se envían cuando vuelvas a ingresar. ¿Salir igual?`)) return;
    // Si quedó guardado un x5-core.js anterior, se borra igual
    ((window.X5 && X5.borrarDatos) || (() => ['x5_session', 'x5_db', 'x5_clave_datos', 'x5_reglas_armador', 'x5_contratos', 'x5_gestoria', 'hubbie_db', 'hubbie_clave'].forEach(k => localStorage.removeItem(k))))();
    location.replace(base + 'index.html');
  }

  window.X5Nav = {
    /** El CRM avisa qué pestaña está abierta para encender el ítem correcto. */
    tab(t) { tabCRM = t; marcar(); },
    salir
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();

/* Hubbie: asistente de voz flotante (solo celular). Se carga una vez por página. */
(function () {
  try {
    if (document.querySelector('script[data-hubbie]')) return;
    var src = (document.currentScript && document.currentScript.src) || '';
    var dir = src.slice(0, src.lastIndexOf('/') + 1);
    var s = document.createElement('script'); s.src = dir + 'hubbie/flotante.js?v=7'; s.defer = true; s.setAttribute('data-hubbie', '1');
    (document.body || document.documentElement).appendChild(s);
  } catch (e) {}
})();
