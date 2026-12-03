/* =====================================================================
   X5 Cuyo · Hub Comercial — Datos protegidos
   El repositorio es público: el stock y los precios de las agencias se
   publican cifrados (radar/data/*.enc). La clave la da Apps Script solo a
   quien ingresó al Hub, y queda guardada en el teléfono hasta cerrar sesión.
   Uso:  const stock = await X5Datos.json('radar/data/stock.json');
         (busca primero el .enc; si todavía no existe, lee el .json de siempre)
   ===================================================================== */
(function () {
  'use strict';
  if (window.X5Datos) return;
  const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwd9HUXBTCrmuZKglXS7cvPa56RHW3LcQQuXz-OgaMzYVQvcTnUZDA-QOukvf0bWqTu/exec';
  const K = 'x5_clave_datos';
  const lee = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const ses = () => { try { const s = JSON.parse(lee('x5_session') || 'null'); return s && s.token ? s : null; } catch (e) { return null; } };
  const b64 = (t) => Uint8Array.from(atob(t), c => c.charCodeAt(0));

  async function post(body) {
    const r = await fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return r.json();
  }

  let pedido = null;
  /** Clave de los datos (32 bytes en base64). nuevo=true la vuelve a pedir aunque haya una guardada. */
  function clave(nuevo) {
    const g = lee(K);
    if (g && !nuevo) return Promise.resolve(g);
    const s = ses(); if (!s) return Promise.reject(new Error('sin_sesion'));
    if (!pedido) pedido = post({ action: 'clave_datos', token: s.token }).then(r => {
      if (!r || !r.ok || !r.clave) throw new Error((r && r.error) || 'sin_clave');
      try { localStorage.setItem(K, r.clave); } catch (e) {}
      return r.clave;
    }).finally(() => { pedido = null; });
    return pedido;
  }

  async function abrir(buf, k) {
    const key = await crypto.subtle.importKey('raw', b64(k), 'AES-GCM', false, ['decrypt']);
    const plano = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
    const txt = await new Response(new Blob([plano]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    return JSON.parse(txt);
  }

  /** Lee un archivo de datos del Radar, cifrado o no. */
  async function json(url) {
    if (window.RADAR_DEMO) return (await fetch(url, { cache: 'no-store' })).json(); // modo demo: datos inventados
    const enc = url.replace(/\.json$/, '.enc');
    const r = await fetch(enc, { cache: 'no-store' });
    if (!r.ok) return (await fetch(url, { cache: 'no-store' })).json(); // todavía sin cifrar
    const buf = new Uint8Array(await r.arrayBuffer());
    try { return await abrir(buf, await clave()); }
    catch (e) { if (e && /sin_sesion|sesion_vencida|sin_permiso/.test(e.message)) throw e; return abrir(buf, await clave(true)); } // la clave cambió: pedirla de nuevo
  }

  /** Reglas del Armador del equipo (Apps Script). Guarda la última copia para usarla sin señal. */
  async function reglasArmador() {
    const s = ses(); if (!s) return null;
    try {
      const r = await post({ action: 'armador_reglas', token: s.token });
      if (r && r.ok && r.reglas) { try { localStorage.setItem('x5_reglas_armador', JSON.stringify(r.reglas)); } catch (e) {} return r.reglas; }
      if (r && r.ok) return null;
    } catch (e) {}
    try { return JSON.parse(lee('x5_reglas_armador') || 'null'); } catch (e) { return null; }
  }
  async function guardarReglasArmador(reglas) {
    const s = ses(); if (!s) throw new Error('sin_sesion');
    const r = await post({ action: 'armador_reglas_guardar', token: s.token, reglas });
    if (!r || !r.ok) throw new Error((r && r.error) || 'error');
    try { localStorage.setItem('x5_reglas_armador', JSON.stringify(reglas)); } catch (e) {}
    return true;
  }

  window.X5Datos = { json, clave, reglasArmador, guardarReglasArmador };
})();
