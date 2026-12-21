/* =====================================================================
   Hubbie dentro del Hub Comercial — botón flotante de voz.
   En el celular aparece en todas las herramientas: se toca, se habla,
   Hubbie responde y hace el cambio en el Hub, sin salir de la pantalla.
   Usa la misma sesión del Hub. Sin IA: entiende con reglas de frases.
   Voz: en la app Android, el reconocedor del teléfono (puente X5Voz);
   en el navegador del celular, el reconocedor del navegador.
   Desarrollado por The DOM Studio Web · 261-3431216 · thedomstudioweb@gmail.com
   ===================================================================== */
(function () {
  'use strict';
  if (window.__hubbieFlotante) return;
  window.__hubbieFlotante = true;

  const pag = location.pathname.split('/').pop() || 'index.html';
  if (['pase.html', 'solicitud.html'].includes(pag)) return;
  let ses = null;
  try { ses = JSON.parse(localStorage.getItem('x5_session') || 'null'); } catch (e) {}
  if (!ses || !ses.user || !ses.token) return;
  if (['Personal', 'RRHH', 'Control', 'Pactador'].includes(ses.user.rol)) return;
  // Es para el celular: en la app Android o en pantallas chicas con pantalla táctil
  const enApp = /X5CuyoApp/.test(navigator.userAgent) || !!window.X5Voz;
  const celular = enApp || (matchMedia('(max-width: 900px)').matches && matchMedia('(pointer: coarse)').matches);
  if (!celular) return;

  const base = (document.currentScript && document.currentScript.src || '').replace(/flotante\.js.*$/, '');
  const LLAVE = new Promise((ok) => { if (window.HubbieLlave) return ok(); const s = document.createElement('script'); s.src = base + 'llave.js?v=1'; s.onload = ok; s.onerror = ok; document.head.appendChild(s); });
  // «¿Cómo te fue?»: se carga enseguida para anotar las llamadas desde el primer toque
  const DESPUES = new Promise((ok) => { if (window.HubbieDespues) return ok(); const s = document.createElement('script'); s.src = base + 'despues.js?v=1'; s.onload = ok; s.onerror = ok; document.head.appendChild(s); });
  window.HUBBIE_SESION = 'x5_session';
  const ARCHIVOS = ['hablar.js', 'intenciones.js', 'armador.js', '../objeciones-x5.js', 'hub.js', 'motor.js'];
  let cargado = null;
  function cargar() {
    if (cargado) return cargado;
    cargado = ARCHIVOS.reduce((p, f) => p.then(() => new Promise((ok, mal) => {
      if (f.includes('objeciones') && window.X5Obj) return ok();
      const s = document.createElement('script'); s.src = base + f + '?v=7'; s.onload = ok; s.onerror = () => mal(new Error(f)); document.head.appendChild(s);
    })), Promise.resolve());
    return cargado;
  }

  /* ── Estilos ───────────────────────────────────────────────── */
  const css = `
  .hbf-btn{position:fixed;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 84px);z-index:9998;width:60px;height:60px;border-radius:50%;border:2px solid #E3182D;background:#1B1B1D;box-shadow:0 8px 22px rgba(0,0,0,.35);display:grid;place-items:center;cursor:pointer;transition:transform .15s;padding:6px 8px 4px}
  .hbf-btn .hb-llave{width:40px;height:48px}
  .hbf-cara{width:44px;height:52px;flex:none}
  .hbf-btn:active{transform:scale(.94)}
  .hbf-btn svg{width:26px;height:26px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round}
  .hbf-velo{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9998;opacity:0;pointer-events:none;transition:opacity .2s}
  .hbf-hoja{position:fixed;left:0;right:0;bottom:0;z-index:9999;max-height:72vh;height:72vh;display:flex;flex-direction:column;background:#161618;color:#F2F2F3;border-top:1px solid rgba(255,255,255,.14);border-radius:20px 20px 0 0;transform:translateY(105%);transition:transform .25s ease;font-family:Montserrat,system-ui,sans-serif;padding-bottom:env(safe-area-inset-bottom,0px)}
  .hbf-abierta .hbf-velo{opacity:1;pointer-events:auto}
  .hbf-abierta .hbf-hoja{transform:none}
  .hbf-abierta .hbf-btn{display:none}
  .hbf-cab{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.08)}
  .hbf-cab b{font-weight:800;letter-spacing:.14em;font-size:.85rem;text-transform:uppercase}
  .hbf-cab span{flex:1;color:#A3A7AD;font-size:.72rem}
  .hbf-x{width:36px;height:36px;border-radius:10px;border:1px solid rgba(255,255,255,.1);background:#232326;color:#F2F2F3;font-size:1.1rem;cursor:pointer}
  .hbf-charla{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px}
  .hbf-b{max-width:88%;padding:9px 12px;border-radius:16px;font-size:.9rem;line-height:1.4}
  .hbf-yo{align-self:flex-end;background:#2C2C30;border-bottom-right-radius:5px}
  .hbf-hb{align-self:flex-start;background:#1B1B1D;border:1px solid rgba(255,255,255,.08);border-bottom-left-radius:5px}
  .hbf-hb::before{content:'HUBBIE';display:block;font-size:.58rem;letter-spacing:.14em;font-weight:800;color:#FF5266;margin-bottom:2px}
  .hbf-t{align-self:stretch;background:#1B1B1D;border:1px solid rgba(255,255,255,.08);border-radius:14px;overflow:hidden}
  .hbf-t h4{margin:0;padding:8px 12px;font-size:.66rem;letter-spacing:.12em;text-transform:uppercase;color:#A3A7AD;border-bottom:1px solid rgba(255,255,255,.08)}
  .hbf-f{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid rgba(255,255,255,.06);font-size:.84rem}
  .hbf-f:last-child{border-bottom:0}
  .hbf-f div{flex:1;min-width:0}.hbf-f small{display:block;color:#A3A7AD;font-size:.74rem}
  .hbf-f.mal small{color:#ff7a85}
  .hbf-f a{width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:#232326;color:#F2F2F3;text-decoration:none;font-size:.9rem}
  .hbf-oye{display:none;align-items:center;gap:8px;margin:0 12px 8px;padding:8px 10px;border-radius:10px;background:rgba(227,24,45,.15);border:1px solid rgba(227,24,45,.35);font-size:.82rem}
  .hbf-oye b{color:#FF5266;white-space:nowrap}.hbf-oye span{opacity:.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .hbf-escucha .hbf-oye{display:flex}
  .hbf-barra{display:flex;gap:6px;padding:0 12px 12px}
  .hbf-barra input{flex:1;min-width:0;height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:#1B1B1D;color:#F2F2F3;padding:0 12px;font:inherit;font-size:.9rem;outline:none}
  .hbf-barra button{width:44px;height:44px;border-radius:12px;border:0;background:#2C2C30;display:grid;place-items:center;cursor:pointer}
  .hbf-barra svg{width:20px;height:20px;stroke:#fff;fill:none;stroke-width:1.9;stroke-linecap:round}
  .hbf-barra .hbf-mic{background:#E3182D}
  .hbf-escucha .hbf-barra .hbf-mic{animation:hbf-late 1.1s ease-in-out infinite}
  @keyframes hbf-late{0%,100%{box-shadow:0 0 0 0 rgba(227,24,45,.55)}50%{box-shadow:0 0 0 8px rgba(227,24,45,0)}}
  .hbf-globo{position:fixed;right:84px;bottom:calc(env(safe-area-inset-bottom,0px) + 92px);z-index:9998;max-width:min(240px,calc(100vw - 110px));padding:9px 12px;border-radius:14px 14px 4px 14px;background:#F2F2F3;color:#1B1B1D;font-size:.84rem;font-weight:600;line-height:1.3;box-shadow:0 8px 22px rgba(0,0,0,.35);cursor:pointer;animation:hbf-asoma .35s ease-out}
  .hbf-globo small{display:block;font-weight:500;color:#6F737A;font-size:.7rem;margin-top:2px}
  .hbf-abierta .hbf-globo{display:none}
  @keyframes hbf-asoma{from{opacity:0;transform:translateY(6px) scale(.96)}to{opacity:1;transform:none}}
  .hbf-firma{text-align:center;font-size:.58rem;color:#6F737A;padding:0 0 8px}.hbf-firma b{color:#d4af37;font-weight:600}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const MIC = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  const raiz = document.createElement('div');
  raiz.innerHTML = `
    <button class="hbf-btn" aria-label="Hablar con Hubbie">${MIC}</button>
    <div class="hbf-velo"></div>
    <section class="hbf-hoja" role="dialog" aria-label="Hubbie">
      <div class="hbf-cab"><div class="hbf-cara hb-quieto"></div><b>Hubbie</b><span>Asistente de voz del Hub</span><button class="hbf-x" aria-label="Cerrar">✕</button></div>
      <div class="hbf-charla"><div class="hbf-b hbf-hb">Hola, ${esc(String(ses.user.nombre || '').split(' ')[0])}. Decime qué necesitás: «hay un lead nuevo», «¿qué tengo hoy?», «pasá a Juan a seguimiento»…</div></div>
      <div class="hbf-oye"><b>Te escucho…</b><span class="hbf-parcial"></span></div>
      <form class="hbf-barra" autocomplete="off">
        <input placeholder="Escribí acá…" enterkeyhint="send">
        <button type="button" class="hbf-mic" aria-label="Hablar">${MIC}</button>
        <button type="submit" aria-label="Enviar"><svg viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-3-7z"/></svg></button>
      </form>
      <div class="hbf-firma">Hubbie · <b>The DOM Studio Web</b></div>
    </section>`;
  document.body.appendChild(raiz);
  LLAVE.then(() => {
    if (!window.HubbieLlave) return;
    const c = document.createElement('style'); c.textContent = window.HubbieLlave.css; document.head.appendChild(c);
    raiz.querySelector('.hbf-btn').innerHTML = '<span class="hb-quieto" style="display:block">' + window.HubbieLlave.svg('Hablar con Hubbie') + '</span>';
    raiz.querySelector('.hbf-cara').innerHTML = window.HubbieLlave.svg();
  });
  // Cara de la llave según lo que está haciendo Hubbie
  function cara(estado) { const c = raiz.querySelector('.hbf-cara'); if (c) c.className = 'hbf-cara hb-' + estado; }
  const $ = (q) => raiz.querySelector(q);
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  /* ── Voz ───────────────────────────────────────────────────── */
  const AND = window.X5Voz || null;
  const SRW = window.SpeechRecognition || window.webkitSpeechRecognition;
  let esperaFin = null, esperaHabla = null;
  window.__x5voz = function (tipo, texto) {
    if (tipo === 'parcial') $('.hbf-parcial').textContent = texto || '';
    if (tipo === 'fin' && esperaFin) { const f = esperaFin; esperaFin = null; f(texto || ''); }
    if (tipo === 'hablado' && esperaHabla) { const f = esperaHabla; esperaHabla = null; f(); }
  };
  let webRec = null;
  function escuchar() {
    if (AND) return new Promise(ok => { esperaFin = ok; try { AND.escuchar(); } catch (e) { esperaFin = null; ok(''); } setTimeout(() => { if (esperaFin === ok) { esperaFin = null; try { AND.parar(); } catch (e) {} ok($('.hbf-parcial').textContent || ''); } }, 50000); });
    if (!SRW) return Promise.resolve(null);
    return new Promise(ok => {
      let fin = '', listo = false; const cerrar = () => { if (!listo) { listo = true; ok(fin); } };
      // Escucha continua: una pausa corta no corta la frase; se entrega tras una pausa larga
      let pausa = null; const COLGADA = /\b(y|o|a|al|de|del|el|la|los|las|un|una|para|con|en|que|por|es|telefono|teléfono|numero|número|a las|entre|hasta|desde|mil|millones?)$/i;
      const esperar = () => { clearTimeout(pausa); if (fin.trim()) pausa = setTimeout(() => { try { webRec.stop(); } catch (e) {} }, COLGADA.test(fin.trim()) ? 4000 : 2300); };
      webRec = new SRW(); webRec.lang = 'es-AR'; webRec.interimResults = true; webRec.maxAlternatives = 1; webRec.continuous = true;
      webRec.onresult = (e) => { let t = ''; for (const r of e.results) t += r[0].transcript + ' '; fin = t.replace(/\s+/g, ' ').trim(); $('.hbf-parcial').textContent = fin; esperar(); };
      webRec.onerror = cerrar; webRec.onend = () => { clearTimeout(pausa); cerrar(); };
      try { webRec.start(); } catch (e) { cerrar(); }
      setTimeout(() => { try { webRec.stop(); } catch (e) {} }, 45000);
    });
  }
  function parar() { try { AND ? AND.parar() : webRec && webRec.stop(); } catch (e) {} }
  const paraDecir = (t) => String(t || '').replace(/[«»"]/g, '').replace(/\$ ?/g, '').replace(/·/g, ',').replace(/\bX5\b/g, 'equis cinco');
  function decir(t) {
    const txt = paraDecir(t);
    if (AND) return new Promise(ok => { esperaHabla = ok; try { AND.hablar(txt); } catch (e) { esperaHabla = null; ok(); } setTimeout(() => { if (esperaHabla === ok) { esperaHabla = null; ok(); } }, Math.min(30000, 1500 + txt.length * 90)); });
    if (!window.speechSynthesis) return Promise.resolve();
    return new Promise(ok => {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(txt); u.lang = 'es-AR'; u.rate = 1.05;
      const v = speechSynthesis.getVoices().find(x => /^es/i.test(x.lang)); if (v) u.voice = v;
      u.onend = u.onerror = () => ok(); speechSynthesis.speak(u);
    });
  }
  function callar() { try { AND ? AND.callar() : speechSynthesis.cancel(); } catch (e) {} }

  /* ── Charla ────────────────────────────────────────────────── */
  const charla = $('.hbf-charla');
  function burbuja(t, quien) { const d = document.createElement('div'); d.className = 'hbf-b ' + (quien === 'yo' ? 'hbf-yo' : 'hbf-hb'); d.textContent = t; charla.appendChild(d); charla.scrollTop = charla.scrollHeight; }
  function tarjeta(t) {
    if (!t || !t.filas || !t.filas.length) return;
    const d = document.createElement('div'); d.className = 'hbf-t';
    d.innerHTML = `<h4>${esc(t.titulo)} · ${t.filas.length}</h4>` + t.filas.slice(0, 15).map(f => {
      const tel = f.tel ? String(f.tel).replace(/\D/g, '') : '';
      return `<div class="hbf-f ${f.marca || ''}"><div>${esc(f.t)}<small>${esc(f.s || '')}</small></div>` + (tel ? `<a href="tel:${tel}"${f.ref ? ` data-hb-tabla="${esc(f.ref.tabla)}" data-hb-id="${esc(f.ref.id)}" data-hb-cliente="${esc(f.t)}"` : ''}>📞</a><a href="https://wa.me/549${tel}">💬</a>` : '') + (f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">↗</a>` : '') + '</div>';
    }).join('');
    charla.appendChild(d); charla.scrollTop = charla.scrollHeight;
  }

  let ocupado = false, escrito = null, seguidas = 0;
  async function turno(textoEscrito, seguida) {
    if (ocupado) return; ocupado = true;
    try {
      await cargar();
      let texto = textoEscrito;
      if (texto == null) {
        raiz.classList.add('hbf-escucha'); $('.hbf-parcial').textContent = ''; cara('escucha');
        texto = await escuchar();
        raiz.classList.remove('hbf-escucha');
        if (escrito != null) { texto = escrito; escrito = null; textoEscrito = texto; }
        if (texto === null) { ocupado = false; burbuja('Este navegador no tiene reconocimiento de voz. Escribime abajo.', 'hb'); return; }
      }
      if (!texto || !texto.trim()) { ocupado = false; cara('quieto'); return; }
      burbuja(texto, 'yo');
      cara('piensa');
      const r = await window.Motor.procesar(texto);
      if (!r) { ocupado = false; cara('quieto'); return; }
      burbuja(r.decir, 'hb'); tarjeta(r.tarjeta);
      if (/^No te entendí/.test(r.decir) && window.Hub && window.Hub.anotarFrase) window.Hub.anotarFrase(texto, 'hub');
      // Si cambió algo, la pantalla del Hub se pone al día
      if (/^Listo/.test(r.decir) && typeof window.sincronizar === 'function') window.sincronizar().catch(() => {});
      cara('habla');
      await decir(r.decir);
      cara('quieto');
      ocupado = false;
      if (r.accion) return accion(r.accion);
      seguidas = /^No te entendí/.test(r.decir) ? seguidas + 1 : 0;
      if (!textoEscrito && !r.fin && seguidas < 3 && abierta()) setTimeout(() => turno(null, true), 300);
    } catch (e) {
      raiz.classList.remove('hbf-escucha'); ocupado = false;
      burbuja('No pude cargar Hubbie. Revisá la conexión.', 'hb');
    }
    void seguida;
  }
  function accion(a) {
    if (a.llamada && window.HubbieDespues) window.HubbieDespues.llamada(a.llamada.tabla, a.llamada.item);
    if (a.tipo === 'url') location.href = a.url;
    if (a.tipo === 'hub') window.Hub.abrirHub(a.ruta);
  }
  const abierta = () => document.body.classList.contains('hbf-abierta');
  function abrir(on) {
    document.body.classList.toggle('hbf-abierta', on);
    raiz.classList.toggle('hbf-abierta', on);
    if (!on) { parar(); callar(); if (window.Motor) window.Motor.cancelar(); }
  }
  // Los estilos de abierto/cerrado van en la raíz
  raiz.classList.add('hbf');
  st.textContent += '.hbf.hbf-abierta .hbf-velo{opacity:1;pointer-events:auto}.hbf.hbf-abierta .hbf-hoja{transform:none}.hbf.hbf-abierta .hbf-btn{display:none}';

  $('.hbf-btn').onclick = () => { if (globo) return tocarGlobo(); abrir(true); turno(); };
  $('.hbf-velo').onclick = () => abrir(false);
  $('.hbf-x').onclick = () => abrir(false);
  $('.hbf-mic').onclick = () => { if (raiz.classList.contains('hbf-escucha')) parar(); else { callar(); turno(); } };
  $('.hbf-barra').onsubmit = (e) => {
    e.preventDefault(); const inp = $('.hbf-barra input'); const t = inp.value.trim(); if (!t) return; inp.value = '';
    if (raiz.classList.contains('hbf-escucha')) { escrito = t; parar(); return; }
    callar(); if (ocupado) setTimeout(() => turno(t), 500); else turno(t);
  };
  // El botón Atrás del teléfono cierra el panel
  window.addEventListener('popstate', () => { if (abierta()) abrir(false); });
  // Se precarga en segundo plano para que responda al instante
  setTimeout(() => cargar().catch(() => {}), 2500);

  /* ── «¿Cómo te fue?» después de una llamada o de una entrevista ──
     Llamada: al volver a la app (o a los 15 minutos) se abre Hubbie y pregunta.
     Entrevista: 1 hora después de su hora aparece un globo junto a la llave; al tocarlo, pregunta. */
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="tel:"]');
    if (!a || !window.HubbieDespues) return;
    if (a.dataset.hbTabla) return window.HubbieDespues.llamada(a.dataset.hbTabla, { id: a.dataset.hbId, cliente: a.dataset.hbCliente });
    const fila = a.closest('[data-tabla][data-id]');
    if (fila) window.HubbieDespues.llamada(fila.dataset.tabla, { id: fila.dataset.id, cliente: (fila.querySelector('h3') || {}).textContent || '' });
  }, true);
  // Si cargó el resultado a mano en la tarjeta del lead, no hace falta preguntar
  document.addEventListener('change', (e) => {
    const fila = e.target.closest && e.target.closest('[data-tabla][data-id]');
    if (fila && window.HubbieDespues && /^(estado|notas|resultado)$/.test(e.target.dataset.campo || '')) window.HubbieDespues.resuelta(fila.dataset.tabla, fila.dataset.id);
  }, true);

  let globo = null, revisando = false;
  function mostrarGlobo(p) {
    globo = p;
    let g = raiz.querySelector('.hbf-globo');
    if (!g) { g = document.createElement('div'); g.className = 'hbf-globo'; g.onclick = tocarGlobo; raiz.appendChild(g); }
    g.innerHTML = `¿Cómo te fue con ${esc(String(p.obj.item.cliente || '').split(' ')[0])}?<small>Tocá y contame</small>`;
    const b = raiz.querySelector('.hbf-btn .hb-quieto'); if (b) b.className = 'hb-habla';
    if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
  }
  function sacarGlobo() {
    globo = null; const g = raiz.querySelector('.hbf-globo'); if (g) g.remove();
    const b = raiz.querySelector('.hbf-btn .hb-habla'); if (b) b.className = 'hb-quieto';
  }
  async function preguntar(p) {
    await cargar();
    const r = window.Motor.despues(p.obj, p.tipo);
    abrir(true);
    ocupado = true;
    burbuja(r.decir, 'hb'); cara('habla');
    await decir(r.decir);
    cara('quieto'); ocupado = false;
    if (abierta()) setTimeout(() => turno(null, true), 300);
  }
  function tocarGlobo() { const p = globo; sacarGlobo(); if (p) preguntar(p).catch(() => {}); }
  async function revisar(motivo) {
    if (revisando || ocupado || abierta() || globo || document.visibilityState !== 'visible') return;
    revisando = true;
    try {
      await DESPUES; await cargar();
      if (!window.HubbieDespues || !window.Hub) return;
      // Primero con lo que ya está en el teléfono (si es de hace menos de 10 minutos); solo si hay algo para preguntar, se trae lo último del Hub
      const antes = window.Hub.cache && window.Hub.cache();
      if (antes && Date.now() - (antes._t || 0) < 10 * 60000 && !window.HubbieDespues.pendiente(antes, ses.user.nombre, motivo)) return;
      const db = await window.Hub.datos(true);
      const p = window.HubbieDespues.pendiente(db, ses.user.nombre, motivo);
      if (!p || ocupado || abierta()) return;
      window.HubbieDespues.preguntado(p);
      if (p.tipo === 'llamada') await preguntar(p);  // acaba de cortar: pregunta enseguida
      else mostrarGlobo(p);                           // entrevista: avisa sin interrumpir
    } catch (e) { /* sin conexión: se vuelve a revisar en un rato */ } finally { revisando = false; }
  }
  window.__x5vuelve = () => setTimeout(() => revisar('vuelve'), 700);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') window.__x5vuelve(); });
  setInterval(() => revisar('tiempo'), 60000);
  setTimeout(() => revisar('tiempo'), 6000);
})();
