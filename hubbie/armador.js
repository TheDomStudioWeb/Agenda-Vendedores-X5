/* =====================================================================
   Hubbie · Armador de Plan
   La misma cuenta que el Armador del Hub (armador.html): sistemas de 10 y
   5 anticipos, entrega programada, motos y validación contra el usado más
   económico del Radar. Usa las reglas del equipo que da Apps Script.
   ===================================================================== */
(function (root) {
  'use strict';

  const DEF = { p10min: 90000, cuotaMax: 700000, p5min: 350000, cap5: 6000000, progCap: 10000000, progContrato: 3500000, admision: 4, intUsado: 50, int0km: 35, intMoto: 60, motoMin: 2000000,
    vector: '90000 40000\n130000 50000\n200000 50000\n250000 50000\n300000 55000\n350000 55000\n400000 65000\n450000 65000\n500000 65000\n550000 65000\n600000 100000\n700000 150000' };
  const MAX_CUOTA = 84;
  const r100k = (n) => Math.round(n / 1e5) * 1e5;

  function leerVector(txt) {
    return String(txt).split(/\n/).map(l => (l.match(/\$?\s?\d[\d.]{3,}/g) || []).map(x => +x.replace(/\D/g, '')).filter(n => n >= 10000))
      .filter(n => n.length).map(n => ({ cuota: n[0], sellado: n[1] || 0 })).sort((a, b) => a.cuota - b.cuota);
  }
  function parametros(reglas) {
    const v = Object.assign({}, DEF, reglas || {});
    const n = (k) => +String(v[k]).replace(/[^\d.]/g, '') || 0;
    return { p10min: n('p10min'), cuotaMax: n('cuotaMax'), p5min: n('p5min'), cap5: n('cap5'), progCap: n('progCap'), progContrato: n('progContrato'),
      ga: (n('admision') || 0) / 100, iu: (n('intUsado') || 50) / 100, i0: (n('int0km') || 35) / 100, im: (n('intMoto') || 60) / 100, motoMin: n('motoMin') || 2000000,
      vector: leerVector(v.vector) };
  }

  /** Precio X5 de una unidad del Radar (misma regla que el Radar, con sus valores por defecto). */
  function precioX5(a, rp) {
    rp = rp || {};
    const usd = rp.usd ?? 1540, pct = (rp.pct ?? 20) / 100, corte = rp.corte ?? 30000000, pb = (rp.pbajo ?? 20) / 100, pa = (rp.palto ?? 10) / 100;
    const costo = a.precio == null ? null : (a.moneda === 'USD' ? a.precio * usd : a.precio);
    const ref = a.guia ? (a.guia.mejor?.valor ?? a.guia.med) : null;
    const cero = a.anio >= new Date().getFullYear();
    const g = ref != null ? r100k(cero ? ref : ref * (1 + pct)) : null;
    const ag = costo != null ? r100k(costo * (1 + (costo < corte ? pb : pa))) : null;
    return g == null ? ag : ag == null ? g : Math.max(g, ag);
  }

  /**
   * Calcula el plan.
   * d = {cuota, usado, efectivo, tipo:'auto'|'moto', urg:'ya'|'medio'|'tiempo', ritmo:1|2}
   * ref = {reglas, stock, base} (todo opcional)
   * Devuelve {s (sistema elegido), lista, minimos} o {error}.
   */
  function calcular(d, ref) {
    ref = ref || {};
    const p = parametros(ref.reglas);
    const mes = d.cuota || 0, usado = d.usado || 0, efectivo = d.efectivo || 0, K = usado + efectivo;
    const tipo = d.tipo || 'auto', urg = d.urg || 'medio', ritmoSel = d.ritmo || 1;
    if (!mes) return { error: 'sin_cuota' };
    const tope = (bruto, capital, i) => r100k((bruto + capital) / (i + p.ga));
    const disponible = (b, c) => tope(b, c, p.iu);
    const disponible0 = (b, c) => tipo === 'moto' ? null : tope(b, c, p.i0);

    function planCuotas(id, nombre, n, min, max) {
      if (mes < min) return { id, nombre, n, ok: false, motivo: `necesita un anticipo de al menos ${min}` };
      const ritmo = ritmoSel === 2 && mes / 2 >= min ? 2 : 1;
      let objetivo = mes / ritmo;
      const contratos = objetivo > max ? Math.ceil(objetivo / max) : 1;
      objetivo = objetivo / contratos;
      const v = p.vector.filter(x => x.cuota >= min && x.cuota <= max && x.cuota <= objetivo).pop();
      if (!v) return { id, nombre, n, ok: false, motivo: 'no hay un valor de anticipo que entre' };
      const bruto = n * v.cuota * contratos, meses = n / ritmo;
      return { id, nombre, n, ok: true, ritmo, contratos, cuota: v.cuota, sellado: v.sellado, bruto, capital: K, meses,
        poder: disponible(bruto, K), poder0: disponible0(bruto, K), plazo: meses <= 2.5 ? '45 a 60 días' : `${Math.ceil(meses)} meses` };
    }
    function programado() {
      const base = { id: 'prog', nombre: 'Entrega programada', n: 5 };
      if (tipo === 'moto') return { ...base, ok: false, motivo: 'solo autos y camionetas' };
      if (K < p.progCap) return { ...base, ok: false, motivo: 'necesita más capital' };
      const enVector = p.vector.find(x => x.cuota * 5 >= p.progContrato);
      const cuota = enVector ? enVector.cuota : Math.ceil(p.progContrato / 5 / 1e4) * 1e4, bruto = cuota * 5;
      if (efectivo + mes < bruto) return { ...base, ok: false, motivo: 'no llega a pagar el contrato' };
      const delCapital = Math.min(efectivo, bruto), resto = K - delCapital;
      return { ...base, ok: true, ritmo: 5, contratos: 1, cuota, bruto, capital: resto, delCapital, meses: .8,
        poder: disponible(bruto, resto), poder0: disponible0(bruto, resto), plazo: '20 a 25 días' };
    }
    function minimos() {
      let u = null, c = null;
      const anio = new Date().getFullYear();
      ((ref.stock && ref.stock.autos) || []).forEach(a => {
        const x = precioX5(a, ref.radarParams); if (!x) return;
        if (a.anio >= anio) c = c == null ? x : Math.min(c, x); else u = u == null ? x : Math.min(u, x);
      });
      Object.values((ref.base && ref.base.base) || {}).forEach(cat => { if (cat && cat['0km']) c = c == null ? cat['0km'] : Math.min(c, cat['0km']); });
      return { usado: u, cero: c };
    }
    const m = minimos();
    function ajustarAlMinimo(L) {
      L.filter(x => x.ok).forEach(x => {
        x.minU = m.usado;
        if (m.usado && x.poder < m.usado && x.id !== 'prog') {
          const porCuota = x.cuota * x.contratos;
          const k = Math.max(x.n + 1, Math.ceil(((p.iu + p.ga) * m.usado - x.capital) / porCuota));
          if (k > MAX_CUOTA) { x.noLlega = true; x.poder0 = null; return; }
          x.k = k; x.meses = k / x.ritmo;
          x.poder = tope(k * porCuota, x.capital, p.iu);
          x.poder0 = tipo === 'moto' ? null : tope(k * porCuota, x.capital, p.i0);
          x.nombre = 'Plan de financiación X5';
        }
        if (x.poder0 && (!m.cero || x.poder0 < m.cero)) x.poder0 = null;
      });
    }
    function ajustarMoto(L) {
      L.filter(x => x.ok).forEach(x => {
        const porCuota = x.cuota * x.contratos;
        const k = Math.max(10, Math.ceil((p.motoMin - x.capital) / porCuota));
        x.poder0 = null; x.moto = true;
        if (k > MAX_CUOTA) { x.noLlega = true; return; }
        x.k = k; x.meses = k / x.ritmo;
        x.poder = tope(k * porCuota, x.capital, p.im);
        x.nombre = 'Plan de financiación X5';
      });
    }

    const L = [planCuotas('p10', '10 anticipos', 10, p.p10min, p.cuotaMax)];
    if (tipo === 'moto') L.push({ id: 'p5', ok: false, motivo: 'para motos solo hay 10 anticipos' }, { id: 'prog', ok: false, motivo: 'solo autos' });
    else L.push(K > p.cap5 ? planCuotas('p5', '5 anticipos', 5, p.p5min, p.cuotaMax) : { id: 'p5', nombre: '5 anticipos', n: 5, ok: false, motivo: 'necesita más capital' }, programado());
    if (tipo === 'moto') ajustarMoto(L); else ajustarAlMinimo(L);

    const ok = L.filter(s => s.ok);
    let s = null;
    if (ok.length) {
      const by = (id) => ok.find(x => x.id === id);
      if (urg === 'ya') s = by('prog') || by('p5') || by('p10');
      else if (urg === 'medio') s = by('p5') || by('prog') || by('p10');
      else s = ok.reduce((a, b) => b.poder > a.poder ? b : a);
    }
    return { s, lista: L, minimos: m, p };
  }

  /** Lo que Hubbie dice del plan (sin gastos ni descuentos: solo el monto final). */
  function enVoz(r, Hb, nombre) {
    const M = Hb.montoEnVoz;
    if (r.error === 'sin_cuota') return null;
    const s = r.s;
    if (!s) return `Con esa cuota no llega al anticipo mínimo de ${M(r.p.p10min)}. Fijate si puede sumar algo más por mes.`;
    const quien = nombre ? `${nombre} ` : '';
    if (s.noLlega) return s.moto
      ? `Con ese anticipo ${quien}no llega al mínimo para negociar una moto en un plazo razonable. Conviene subir el anticipo o sumar capital.`
      : `Con ese anticipo ${quien}no llega al usado más económico del Radar en un plazo razonable. Conviene subir el anticipo o sumar capital.`;
    let t = `${quien ? quien + 'tiene' : 'Tiene'} ${M(s.poder)} disponibles${s.moto ? ' en motos' : ' en usados'}`;
    if (s.poder0) t += `, y hasta ${M(s.poder0)} en cero kilómetro`;
    t += '. ';
    if (s.k) t += `Es un plan de financiación X5 con anticipo de ${M(s.cuota)}${s.contratos > 1 ? ` en ${s.contratos} contratos` : ''}, y retira desde el anticipo ${s.k}, en unos ${Math.ceil(s.meses)} meses.`;
    else t += `Va con ${s.nombre}, anticipo de ${M(s.cuota)}${s.contratos > 1 ? ` en ${s.contratos} contratos` : ''}, y negocia desde ${s.plazo}.`;
    return t + ' Sujeto a aprobación crediticia.';
  }

  const api = { calcular, enVoz, precioX5, parametros, DEF };
  root.Armador = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
