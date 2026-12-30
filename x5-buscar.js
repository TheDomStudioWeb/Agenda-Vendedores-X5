/* =====================================================================
   X5 Cuyo · Hub Comercial — Buscador general
   Un solo buscador para encontrar un cliente, un teléfono o un contrato
   desde cualquier pantalla. Busca en la agenda y los leads guardados en el
   teléfono (funciona sin señal) y en los contratos (con conexión).
   Uso: X5Buscar.abrir()  ·  en la PC también con «/» o Ctrl+K
   ===================================================================== */
(function () {
  'use strict';
  if (window.X5Buscar) return;
  const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwd9HUXBTCrmuZKglXS7cvPa56RHW3LcQQuXz-OgaMzYVQvcTnUZDA-QOukvf0bWqTu/exec';
  const base = /\/radar\//.test(location.pathname) ? '../' : '';
  const SIN_BUSCAR = ['Personal', 'RRHH'];

  const lee = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (v) => String(v == null ? '' : v).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const dig = (v) => String(v == null ? '' : v).replace(/\D/g, '');
  const fecha = (v) => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}` : ''; };
  const ses = () => { const s = lee('x5_session', null); return s && s.user && s.token ? s : null; };
  const puede = () => { const s = ses(); return !!s && SIN_BUSCAR.indexOf(s.user.rol) < 0; };

  let contratos = null, pidiendo = null, el = null, fallo = false, guardadaEl = '';
  // Última lista de contratos guardada en el teléfono (para buscar sin señal). La guardan este buscador y Contratos.
  const CK = 'x5_contratos';
  const copia = () => { const c = lee(CK, null); return c && Array.isArray(c.contratos) && c.usuario === ((ses() || {}).user || {}).nombre ? c : null; };
  const hora = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) + ' hs'; };
  function traerContratos() {
    const s = ses(); if (!s || ['Personal', 'RRHH', 'Pactador'].indexOf(s.user.rol) > -1) return Promise.resolve([]);
    if (contratos) return Promise.resolve(contratos);
    fallo = false;
    if (pidiendo) return pidiendo;
    pidiendo = fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'contratos_datos', token: s.token }) })
      .then(r => r.json()).then(r => { if (!(r && r.ok && Array.isArray(r.contratos))) throw new Error('sin_datos'); contratos = r.contratos; guardadaEl = ''; X5Buscar.guardarContratos(contratos); return contratos; })
      
      .catch(() => { const c = copia(); if (c) { contratos = c.contratos; guardadaEl = hora(c.fecha); return contratos; } fallo = true; return null; }).finally(() => { pidiendo = null; });
    return pidiendo;
  }

  /** Devuelve los grupos de resultados para un texto. */
  function buscar(q) {
    const t = norm(q), d = dig(q), porTel = d.length >= 3;
    if (t.length < 2 && !porTel) return [];
    const ok = (obj, campos, tels) => campos.some(c => norm(obj[c]).includes(t)) || (porTel && (tels || []).some(c => dig(obj[c]).includes(d)));
    const db = lee('x5_db', {}) || {};
    const ag = (db.agenda || []).filter(a => ok(a, ['cliente', 'vehiculo', 'domicilio', 'nro_contrato'], ['telefono', 'nro_contrato']))
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 8)
      .map(a => ({ t: a.cliente || 'Sin nombre', s: [fecha(a.fecha) + (a.hora ? ' ' + a.hora : ''), a.vehiculo, a.asesor, a.resultado === 'venta' ? 'Venta' : a.estado].filter(Boolean).join(' · '),
        h: `crm.html?tab=${a.resultado === 'venta' && a.estado !== 'cancelado' ? 'ventas' : 'agenda'}&ver=todo&q=${encodeURIComponent(a.cliente || a.nro_contrato || q)}` }));
    const ld = (db.leads || []).filter(l => ok(l, ['cliente', 'interes', 'origen'], ['telefono']))
      .slice(0, 8).map(l => ({ t: l.cliente || 'Sin nombre', s: [l.telefono, l.asignado_a, String(l.estado || '').replace(/_/g, ' ')].filter(Boolean).join(' · '),
        h: `crm.html?tab=leads&ver=todo&q=${encodeURIComponent(porTel && dig(l.telefono).includes(d) ? d : (l.cliente || q))}` }));
    const pacta = ((ses() || {}).user || {}).rol === 'Pactador'; // vendedor setter: solo sus leads
    const grupos = pacta ? [{ n: 'Leads', r: ld }] : [{ n: 'Entrevistas y ventas', r: ag }, { n: 'Leads', r: ld }];
    if (contratos) {
      const ct = contratos.filter(c => ok(c, ['numero', 'cliente'], ['numero'])).slice(0, 8)
        .map(c => ({ t: `Contrato ${c.numero}`, s: [c.cliente, c.responsable, c.estado].filter(Boolean).join(' · '), h: `contratos.html?q=${encodeURIComponent(c.numero)}` }));
      grupos.push({ n: 'Contratos', r: ct });
    }
    return grupos;
  }

  function montar() {
    if (el) return el;
    const st = document.createElement('style');
    st.textContent = `
.x5b { position: fixed; inset: 0; z-index: 950; display: none; background: rgba(0,0,0,.6); }
.x5b.open { display: block; }
.x5b-box { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--bg); padding: calc(12px + var(--safe-top, 0px)) 16px 16px; }
.x5b-h { display: flex; gap: 8px; align-items: center; }
.x5b-h input { flex: 1; min-width: 0; height: 48px; padding: 0 14px; border-radius: 14px; border: 1px solid var(--line-strong); background: var(--surface); color: var(--text); font: 500 1rem var(--font); }
.x5b-h input:focus { outline: 2px solid var(--x5); outline-offset: 1px; }
.x5b-h button { height: 48px; padding: 0 14px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); font: 600 .86rem var(--font); cursor: pointer; }
.x5b-r { flex: 1; overflow-y: auto; margin-top: 12px; }
.x5b-r h3 { margin: 14px 2px 6px; font-size: .78rem; color: var(--muted); font-weight: 700; }
.x5b-r a { display: block; padding: 11px 12px; border-radius: 12px; background: var(--surface); border: 1px solid var(--line); margin-bottom: 6px; color: var(--text); text-decoration: none; }
.x5b-r a:hover, .x5b-r a:focus-visible { border-color: var(--x5); outline: none; }
.x5b-r a b { display: block; font-size: .92rem; } .x5b-r a span { display: block; font-size: .76rem; color: var(--muted); margin-top: 2px; }
.x5b-n { color: var(--muted); font-size: .86rem; padding: 18px 4px; text-align: center; }
@media (min-width: 1024px) { .x5b-box { inset: 8vh auto auto 50%; transform: translateX(-50%); width: 640px; max-height: 76vh; border-radius: 20px; border: 1px solid var(--line-strong); box-shadow: var(--shadow); padding: 16px; } }`;
    document.head.appendChild(st);
    el = document.createElement('div');
    el.className = 'x5b'; el.id = 'x5-buscar';
    el.innerHTML = `<div class="x5b-box" role="dialog" aria-modal="true" aria-label="Buscar">
      <div class="x5b-h"><input type="search" id="x5b-q" placeholder="Cliente, teléfono o contrato" autocomplete="off" enterkeyhint="search" aria-label="Buscar cliente, teléfono o contrato"><button type="button" id="x5b-x">Cerrar</button></div>
      <div class="x5b-r" id="x5b-r" aria-live="polite"></div></div>`;
    document.body.appendChild(el);
    const q = el.querySelector('#x5b-q');
    let tm;
    q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(pintar, 120); });
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const a = el.querySelector('.x5b-r a'); if (a) { e.preventDefault(); location.href = a.href; } } });
    el.querySelector('#x5b-x').onclick = cerrar;
    el.addEventListener('click', (e) => { if (e.target === el) cerrar(); });
    return el;
  }

  function pintar() {
    const q = el.querySelector('#x5b-q').value, r = el.querySelector('#x5b-r');
    if (norm(q).length < 2 && dig(q).length < 3) { r.innerHTML = '<div class="x5b-n">Escribí el nombre del cliente, un teléfono o un número de contrato.</div>'; return; }
    const g = buscar(q).filter(x => x.r.length);
    const falta = contratos === null ? `<div class="x5b-n">${fallo || navigator.onLine === false ? 'Sin conexión: los contratos no se pueden buscar ahora.' : 'Buscando también en contratos…'}</div>` : '';
    const nota = contratos && guardadaEl ? `<div class="x5b-n">Sin conexión: contratos según la lista guardada el ${esc(guardadaEl)}.</div>` : '';
    r.innerHTML = nota + (g.length ? g.map(x => `<h3>${x.n}</h3>` + x.r.map(i => `<a href="${base + i.h}"><b>${esc(i.t)}</b><span>${esc(i.s)}</span></a>`).join('')).join('') : (contratos === null && !fallo ? '' : '<div class="x5b-n">No encontré nada con eso. Probá con otra parte del nombre o con el teléfono sin el 0 ni el 15.</div>')) + falta;
  }

  function abrir(texto) {
    if (!puede()) return;
    montar(); el.classList.add('open');
    const q = el.querySelector('#x5b-q');
    if (typeof texto === 'string') q.value = texto;
    pintar(); setTimeout(() => q.focus(), 30);
    traerContratos().then(() => { if (el.classList.contains('open')) pintar(); });
  }
  function cerrar() { if (el) el.classList.remove('open'); }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && el && el.classList.contains('open')) return cerrar();
    const enCampo = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable);
    if (((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !enCampo)) {
      if (!puede() || location.pathname.endsWith('pase.html')) return;
      e.preventDefault(); abrir();
    }
  });

  /** Guarda la lista de contratos (solo número, cliente, responsable y estado) para buscar sin señal. */
  function guardarContratos(lista) {
    const s = ses(); if (!s || !Array.isArray(lista)) return;
    try { localStorage.setItem(CK, JSON.stringify({ usuario: s.user.nombre, fecha: new Date().toISOString(), contratos: lista.map(c => ({ numero: c.numero, cliente: c.cliente || '', responsable: c.responsable || '', estado: c.estado || '' })) })); } catch (e) {}
  }

  window.X5Buscar = { abrir, cerrar, buscar, puede, guardarContratos };
})();
