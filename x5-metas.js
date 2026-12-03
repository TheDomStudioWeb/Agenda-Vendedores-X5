/* =====================================================================
   X5 Cuyo · Hub Comercial — Meta del mes y ritmo
   La meta (cantidad de ventas del mes) la carga gerencia o el jefe en
   Métricas. Acá se calcula cuánto falta y a qué ritmo hay que ir para
   llegar al cierre de mes (la única fecha límite real de X5).
   Días hábiles: de lunes a sábado (el domingo no cuenta).
   ===================================================================== */
(function () {
  'use strict';
  if (window.X5Metas) return;
  const z = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  const soloFecha = (v) => String(v || '').split('T')[0];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  /** Días hábiles (lunes a sábado) desde hoy, incluido, hasta el último día del mes. */
  function diasHabiles(hoy) {
    const d = hoy ? new Date(hoy) : new Date(); d.setHours(12, 0, 0, 0);
    const fin = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12);
    let n = 0;
    for (const x = new Date(d); x <= fin; x.setDate(x.getDate() + 1)) if (x.getDay() !== 0) n++;
    return n;
  }

  /** Entrevista con resultado (sirve para medir la conversión). */
  const realizada = (a) => a.estado === 'realizado' || ['venta', 'seguimiento', 'descartado'].includes(a.resultado);

  /**
   * Progreso del mes para una persona o un grupo.
   * nombres: lista de asesores (uno solo para la meta propia).
   * Devuelve null si nadie del grupo tiene meta cargada este mes.
   */
  function progreso(db, nombres, hoy) {
    const h = hoy ? new Date(hoy) : new Date(), mes = iso(h).slice(0, 7);
    const set = new Set(nombres);
    const metas = (db.metas || []).filter(m => m.mes === mes && set.has(m.asesor) && Number(m.meta) > 0);
    if (!metas.length) return null;
    const meta = metas.reduce((s, m) => s + Number(m.meta), 0);
    const conMeta = new Set(metas.map(m => m.asesor));
    const A = (db.agenda || []).filter(a => conMeta.has(a.asesor));
    const ventas = A.filter(a => a.resultado === 'venta' && soloFecha(a.fecha).slice(0, 7) === mes).length;
    // Conversión de los últimos 90 días (si hay pocas entrevistas, la del equipo visible)
    const desde = iso(new Date(h.getTime() - 90 * 864e5));
    const conv = (lista) => { const r = lista.filter(a => soloFecha(a.fecha) >= desde && realizada(a)); return r.length >= 5 ? r.filter(a => a.resultado === 'venta').length / r.length : null; };
    let tasa = conv(A), deEquipo = false;
    if (!tasa) { tasa = conv(db.agenda || []); deEquipo = !!tasa; }
    const faltan = Math.max(0, meta - ventas), dias = diasHabiles(h);
    const entrevistas = tasa && faltan ? Math.ceil(faltan / tasa) : 0;
    return { mes, nombreMes: MESES[h.getMonth()], meta, ventas, faltan, dias, tasa, deEquipo, entrevistas, porDia: dias ? entrevistas / dias : entrevistas, pct: Math.min(100, Math.round(ventas / meta * 100)) };
  }

  /** «1 de cada 4 entrevistas» */
  function textoTasa(t) { if (!t) return ''; const n = Math.max(1, Math.round(1 / t)); return n === 1 ? 'casi todas las entrevistas' : `1 de cada ${n} entrevistas`; }
  /** Ritmo en palabras: «unas 2 por día» / «1 cada 3 días hábiles» */
  function textoRitmo(porDia) {
    if (!porDia) return '';
    if (porDia >= 1) { const n = Math.round(porDia * 10) / 10; return `unas ${String(n).replace('.', ',')} por día hábil`; }
    return `1 cada ${Math.max(2, Math.round(1 / porDia))} días hábiles`;
  }

  window.X5Metas = { diasHabiles, progreso, textoTasa, textoRitmo };
})();
