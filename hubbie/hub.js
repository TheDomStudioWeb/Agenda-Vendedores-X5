/* =====================================================================
   Hubbie · Conexión con el Hub Comercial X5
   Usa las mismas funciones del Hub (Apps Script) con el usuario y la clave
   de cada vendedor: ve y carga lo mismo que en el Hub, ni más ni menos.
   Los cambios sin señal quedan en cola y se envían solos al volver.
   ===================================================================== */
(function (root) {
  'use strict';
  const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwd9HUXBTCrmuZKglXS7cvPa56RHW3LcQQuXz-OgaMzYVQvcTnUZDA-QOukvf0bWqTu/exec';
  const PAGES = 'https://thedomstudioweb.github.io/Agenda-Vendedores-X5/';
  const SUPERVISION = ['Gerente Comercial', 'Jefe de Ventas', 'Referente']; // pueden cargar y asignar a su equipo (igual que en el Apps Script)
  const OBSERVADORES = ['Supervisor', 'Director Comercial General']; // ven todo, no modifican

  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  // Dentro del Hub usa la misma sesión del Hub (x5_session); en la app Hubbie, la suya
  const SES_KEY = root.HUBBIE_SESION || 'hubbie_sesion';
  const EN_HUB = SES_KEY === 'x5_session';
  let ses = ls.get(SES_KEY, null);
  let db = ls.get('hubbie_db', null);
  let cola = ls.get('hubbie_cola', []);
  const escuchas = [];

  async function post(body, ms) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms || 25000);
    try {
      const r = await fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal });
      return await r.json();
    } finally { clearTimeout(t); }
  }
  async function get(params) {
    const r = await fetch(SCRIPT_URL + '?' + new URLSearchParams(params), { cache: 'no-store' });
    return r.json();
  }
  function conSesion(body) {
    if (EN_HUB) ses = ls.get(SES_KEY, ses); // el Hub puede haber renovado la sesión
    if (!ses) throw new Error('sin_sesion');
    return post(Object.assign({ token: ses.token }, body)).then(r => {
      if (r && r.error === 'sesion_vencida') { salir(); throw new Error('sesion_vencida'); }
      return r;
    });
  }

  /* ── Sesión ─────────────────────────────────────────────────────── */
  async function usuarios() { const r = await get({ action: 'usuarios' }); return (r && r.usuarios) || []; }
  async function entrar(nombre, clave) {
    const r = await post({ action: 'login', nombre, clave });
    if (!r || !r.ok) throw new Error((r && r.error) || 'error');
    ses = { token: r.token, user: r.usuario };
    ls.set(SES_KEY, ses);
    return ses.user;
  }
  function salir() { db = null; ls.del('hubbie_db'); ls.del('hubbie_clave'); if (!EN_HUB) { ses = null; ls.del(SES_KEY); } escuchas.forEach(f => f('salir')); }
  const usuario = () => ses && ses.user;
  const supervisa = () => !!(ses && SUPERVISION.includes(ses.user.rol));
  const soloLectura = () => !!(ses && (OBSERVADORES.includes(ses.user.rol) || /control|rrhh|personal/i.test(ses.user.rol || '')));

  /* ── Datos del CRM ──────────────────────────────────────────────── */
  let cargando = null;
  function datos(forzar) {
    if (db && !forzar && Date.now() - (db._t || 0) < 60000) return Promise.resolve(db);
    if (!cargando) cargando = conSesion({ action: 'datos' }).then(r => {
      if (!r || !r.ok) throw new Error((r && r.error) || 'error');
      if (r.token_nuevo) { ses.token = r.token_nuevo; ls.set(SES_KEY, ses); }
      if (r.usuario) { ses.user = r.usuario; ls.set(SES_KEY, ses); }
      // Lo que todavía está en la cola se vuelve a aplicar encima, para no «perderlo» de la vista
      db = { agenda: r.agenda || [], leads: r.leads || [], personal: r.personal || [], flota: r.flota || [], metas: r.metas || [], padrinos_saludar: r.padrinos_saludar || 0, _t: Date.now() };
      cola.forEach(aplicarLocal);
      ls.set('hubbie_db', db);
      return db;
    }).catch(e => { if (db) return db; throw e; }).finally(() => { cargando = null; });
    return cargando;
  }
  const hoja = (tabla) => tabla === 'leads' ? 'Leads' : 'Hoja 1';
  function aplicarLocal(op) {
    if (!db) return;
    const L = op.tabla === 'Leads' ? db.leads : db.agenda;
    const i = L.findIndex(x => String(x.id) === String(op.data.id));
    if (op.action === 'add' && i < 0) L.push(Object.assign({}, op.data));
    if (op.action === 'update' && i > -1) Object.assign(L[i], op.data);
    if (op.action === 'delete' && i > -1) L.splice(i, 1);
  }

  /** Guarda en el Hub (alta o cambio). Si no hay señal, queda en cola. */
  async function guardar(action, tabla, data) {
    if (soloLectura()) throw new Error('solo_lectura');
    const op = { action, tabla: hoja(tabla), data: Object.assign({}, data), t: Date.now() };
    aplicarLocal(op); ls.set('hubbie_db', db);
    cola.push(op); ls.set('hubbie_cola', cola);
    return enviarCola();
  }
  let enviando = false;
  async function enviarCola() {
    if (enviando) return { pendiente: true };
    enviando = true;
    let res = { ok: true };
    try {
      while (cola.length) {
        const op = cola[0];
        let r;
        try { r = await conSesion({ action: op.action, tabla: op.tabla, data: op.data }); }
        catch (e) { if (e.message === 'sesion_vencida') throw e; res = { pendiente: true }; break; }
        if (r && (r.ok || r.duplicado)) { cola.shift(); ls.set('hubbie_cola', cola); continue; }
        // Errores que no se arreglan reintentando: se descarta y se avisa
        cola.shift(); ls.set('hubbie_cola', cola);
        res = { ok: false, error: (r && r.error) || 'error' };
        break;
      }
    } finally { enviando = false; }
    return res;
  }
  if (typeof window !== 'undefined') window.addEventListener('online', () => { if (cola.length) enviarCola().catch(() => {}); });
  const pendientes = () => cola.length;

  /* ── Datos protegidos del Radar (cifrados en el repositorio público) ── */
  const b64 = (t) => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  async function clave(nuevo) {
    const g = ls.get('hubbie_clave', null);
    if (g && !nuevo) return g;
    const r = await conSesion({ action: 'clave_datos' });
    if (!r || !r.ok || !r.clave) throw new Error((r && r.error) || 'sin_clave');
    ls.set('hubbie_clave', r.clave);
    return r.clave;
  }
  async function abrir(buf, k) {
    const key = await crypto.subtle.importKey('raw', b64(k), 'AES-GCM', false, ['decrypt']);
    const plano = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
    const txt = await new Response(new Blob([plano]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    return JSON.parse(txt);
  }
  const cacheJson = {};
  async function protegido(ruta) {
    if (cacheJson[ruta] && Date.now() - cacheJson[ruta].t < 10 * 60000) return cacheJson[ruta].d;
    const r = await fetch(PAGES + ruta.replace(/\.json$/, '.enc'), { cache: 'no-store' });
    let d;
    if (!r.ok) d = await (await fetch(PAGES + ruta, { cache: 'no-store' })).json();
    else {
      const buf = new Uint8Array(await r.arrayBuffer());
      try { d = await abrir(buf, await clave()); } catch (e) { if (/sin_permiso|sesion/.test(e.message)) throw e; d = await abrir(buf, await clave(true)); }
    }
    cacheJson[ruta] = { d, t: Date.now() };
    return d;
  }
  async function publico(ruta) {
    if (cacheJson[ruta] && Date.now() - cacheJson[ruta].t < 60 * 60000) return cacheJson[ruta].d;
    const d = await (await fetch(PAGES + ruta, { cache: 'no-store' })).json();
    cacheJson[ruta] = { d, t: Date.now() };
    return d;
  }
  const stock = () => protegido('radar/data/stock.json');
  const guia = () => publico('radar/data/guia-cca.json');
  const baseSimulador = () => publico('radar/data/simulador-base.json').catch(() => null);
  async function reglasArmador() {
    try { const r = await conSesion({ action: 'armador_reglas' }); if (r && r.ok && r.reglas) { ls.set('hubbie_reglas', r.reglas); return r.reglas; } } catch (e) {}
    return ls.get('hubbie_reglas', null);
  }

  /* ── Otras herramientas ─────────────────────────────────────────── */
  const contratos = () => conSesion({ action: 'contratos_datos' });
  const padrinos = () => conSesion({ action: 'padrinos_datos' });
  const marcar = (tipo, geo) => conSesion({ action: 'asistencia_marcar', tipo, geo: geo || null });
  // Gerencia: asistencia de otra persona (ver su turno abierto y cerrarlo con la hora que diga)
  const asistencia = (nombre) => conSesion({ action: 'asistencia_datos', nombre: nombre || '' });
  const corregirAsistencia = (b) => conSesion(Object.assign({ action: 'asistencia_corregir' }, b));
  /** Frase que Hubbie no entendió: queda en la hoja «Hubbie» del Hub para mejorar las reglas. Si falla, no pasa nada. */
  function anotarFrase(texto, donde) {
    const t = String(texto || '').trim();
    if (!t || !ses) return;
    try { conSesion({ action: 'hubbie_log', texto: t.slice(0, 300), donde: donde || (EN_HUB ? 'hub' : 'app') }).catch(() => {}); } catch (e) {}
  }

  /** Abre una pantalla del Hub en el navegador (donde el vendedor ya tiene su sesión). */
  function abrirHub(ruta) { const u = PAGES + (ruta || ''); if (EN_HUB) { location.href = u; return; } try { window.open(u, '_system'); } catch (e) { location.href = u; } }

  root.Hub = { entrar, salir, usuarios, usuario, supervisa, soloLectura, datos, guardar, enviarCola, pendientes, stock, guia, baseSimulador, reglasArmador, contratos, padrinos, marcar, asistencia, corregirAsistencia, anotarFrase, abrirHub, cache: () => db, alSalir: (f) => escuchas.push(f), PAGES, ls };
})(typeof window !== 'undefined' ? window : globalThis);
