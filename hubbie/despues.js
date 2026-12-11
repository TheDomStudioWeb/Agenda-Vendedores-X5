/* =====================================================================
   Hubbie · Después de la llamada y de la entrevista
   Recuerda a quién llamó el vendedor y qué entrevistas ya pasaron, para
   preguntarle «¿Cómo te fue?» y cargar el resultado con su respuesta.
   - Llamada: pregunta cuando vuelve a la app, o a los 15 minutos.
   - Entrevista: pregunta 1 hora después de la hora pactada (una sola vez).
   ===================================================================== */
(function (root) {
  'use strict';
  const K_LLAMADA = 'hubbie_llamada', K_ENT = 'hubbie_ent_preguntadas';
  const MIN = 60000;
  const LLAMADA_ESPERA = 15 * MIN;   // si no se detecta la vuelta, pregunta igual a los 15 minutos
  const VUELTA_MINIMA = 8000;        // volver antes de 8 segundos no cuenta como llamada hecha
  const LLAMADA_VENCE = 12 * 60 * MIN;
  const ENT_ESPERA = 60 * MIN;       // la entrevista se da por terminada 1 hora después de su hora
  const ENT_HASTA = 3 * 24 * 60 * MIN;

  const leer = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const guardar = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  /** El vendedor tocó «llamar» a un lead o al cliente de una entrevista. */
  function llamada(tabla, item) {
    if (!item || item.id == null) return;
    guardar(K_LLAMADA, { tabla: tabla === 'agenda' ? 'agenda' : 'leads', id: String(item.id), cliente: item.cliente || '', t: Date.now() });
  }
  /** Si el vendedor cargó el resultado a mano, ya no hace falta preguntar. */
  function resuelta(tabla, id) {
    const ll = leer(K_LLAMADA, null);
    if (ll && String(ll.id) === String(id) && (!tabla || ll.tabla === tabla)) guardar(K_LLAMADA, null);
  }

  function inicio(e) {
    const f = String(e.fecha || '').replace(/^'/, '').slice(0, 10), h = String(e.hora || '').replace(/^'/, '').slice(0, 5);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || !/^\d{1,2}:\d{2}$/.test(h)) return null;
    return new Date(f + 'T' + h.padStart(5, '0') + ':00');
  }

  /**
   * ¿Hay algo para preguntar? motivo: 'vuelve' (el vendedor volvió a la app) o 'tiempo'.
   * Devuelve {tipo:'llamada'|'entrevista', obj:{tabla, item}} o null.
   */
  function pendiente(db, yo, motivo, ahora) {
    ahora = ahora || Date.now();
    const ll = leer(K_LLAMADA, null);
    if (ll) {
      const edad = ahora - ll.t;
      if (edad > LLAMADA_VENCE) guardar(K_LLAMADA, null);
      else if ((motivo === 'vuelve' && edad >= VUELTA_MINIMA) || edad >= LLAMADA_ESPERA) {
        const L = (ll.tabla === 'agenda' ? db.agenda : db.leads) || [];
        const item = L.find(x => String(x.id) === ll.id);
        if (item) return { tipo: 'llamada', obj: { tabla: ll.tabla, item } };
        guardar(K_LLAMADA, null);
      }
    }
    const ya = leer(K_ENT, []);
    const e = (db.agenda || [])
      .filter(a => String(a.asesor) === String(yo) && (a.estado || 'pendiente') === 'pendiente' && !ya.includes(String(a.id)))
      .map(a => ({ a, i: inicio(a) }))
      .filter(o => o.i && ahora - o.i >= ENT_ESPERA && ahora - o.i <= ENT_HASTA)
      .sort((x, y) => x.i - y.i)[0];
    return e ? { tipo: 'entrevista', obj: { tabla: 'agenda', item: e.a } } : null;
  }

  /** Ya se preguntó: no se vuelve a preguntar lo mismo. */
  function preguntado(p) {
    if (!p) return;
    if (p.tipo === 'llamada') guardar(K_LLAMADA, null);
    else { const ya = leer(K_ENT, []); ya.push(String(p.obj.item.id)); guardar(K_ENT, ya.slice(-80)); }
  }

  root.HubbieDespues = { llamada, resuelta, pendiente, preguntado, inicio, ESPERAS: { LLAMADA_ESPERA, ENT_ESPERA } };
})(typeof window !== 'undefined' ? window : globalThis);
