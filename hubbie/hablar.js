/* =====================================================================
   Hubbie · Lenguaje
   Entiende lo que se dice en voz alta, sin IA: números dichos con palabras,
   teléfonos, montos («cuatro palos», «400 lucas»), fechas y horas
   («el jueves que viene a la tarde»). Todo con reglas, dentro del teléfono.
   ===================================================================== */
(function (root) {
  'use strict';

  /** Minúsculas, sin tildes ni signos; deja letras, números, espacios y «:». */
  function norm(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/ñ/g, 'n').replace(/(\d)[.,](\d{3})\b/g, '$1$2').replace(/(\d)[.,](\d{3})\b/g, '$1$2').replace(/[^a-z0-9:\s]/g, ' ').replace(/(\d):(\d)/g, '$1\u0001$2').replace(/:/g, ' ').replace(/\u0001/g, ':').replace(/\s+/g, ' ').trim();
  }

  /* ── Números con palabras ───────────────────────────────────────── */
  const UNI = { cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9 };
  const ESP = { diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
    veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 };
  const DEC = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
  const CEN = { cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400,
    quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900 };
  const MIL = { mil: 1e3, luca: 1e3, lucas: 1e3, k: 1e3 };
  const MILLON = { millon: 1e6, millones: 1e6, palo: 1e6, palos: 1e6, melon: 1e6, melones: 1e6 };

  // Orden de cada palabra dentro de un grupo de tres cifras: centenas 3, decenas 2, unidades/especiales 1
  function orden(w) {
    if (w in CEN) return 3;
    if (w in DEC) return 2;
    if (w in ESP) return ESP[w] >= 20 ? 1.5 : 1;
    if (w in UNI) return 1;
    return 0;
  }
  const esPalabraNum = (w) => /^\d+$/.test(w) || w in UNI || w in ESP || w in DEC || w in CEN || w in MIL || w in MILLON;

  /**
   * Parte el texto en fichas: palabras sueltas y grupos numéricos.
   * Un grupo es un número continuo («cuatro millones quinientos mil», «doscientos sesenta y uno»).
   * Si después de unidades viene otra centena o decena, empieza otro grupo: así un teléfono dicho
   * «doscientos sesenta y uno, quinientos cincuenta y cinco» da dos grupos (261 y 555).
   */
  function fichas(texto) {
    const w = norm(texto).split(' ').filter(Boolean);
    const out = [];
    let g = null;
    const cerrar = () => { if (g) { g.valor = g.total + g.parcial + g.chico; out.push(g); g = null; } };
    const nuevo = (i) => ({ tipo: 'num', total: 0, parcial: 0, chico: 0, ult: 9, ini: i, fin: i, palabras: [], digitos: '', mult: false });
    for (let i = 0; i < w.length; i++) {
      const p = w[i];
      // «y» une decenas con unidades («sesenta y uno») y «y medio» suma la mitad del multiplicador
      if (p === 'y' && g) {
        const sig = w[i + 1];
        if (sig === 'medio' || sig === 'media') {
          if (g.multUlt) { g.total += g.multUlt / 2; g.palabras.push('y', sig); g.fin = i + 1; i++; continue; }
        }
        if (sig && (sig in UNI) && g.ult === 2) { continue; }
        cerrar(); out.push({ tipo: 'pal', p, i }); continue;
      }
      if (p === 'medio' && w[i + 1] && (w[i + 1] in MILLON || w[i + 1] in MIL)) {
        cerrar(); g = nuevo(i); g.chico = 0.5; g.ult = 1; g.palabras.push(p); g.fin = i; continue;
      }
      if (/^\d+$/.test(p)) {
        // Cifras ya escritas (reconocedor de Google): cada bloque es su propio grupo
        cerrar(); g = nuevo(i); g.chico = +p; g.digitos = p; g.ult = 1; g.palabras.push(p); g.fin = i; g.esCifra = true; continue;
      }
      if (p in MILLON) {
        if (!g) { g = nuevo(i); g.chico = 1; }
        const base = (g.total + g.parcial + g.chico) || 1;
        g.total = base * 1e6; g.parcial = 0; g.chico = 0; g.ult = 9; g.multUlt = 1e6; g.mult = true; g.palabras.push(p); g.fin = i; continue;
      }
      if (p in MIL) {
        if (!g) { g = nuevo(i); g.chico = 1; }
        const base = (g.parcial + g.chico) || (g.total ? 0 : 1);
        if (base) { g.total += base * 1e3; } else { g.total *= 1e3; }
        g.parcial = 0; g.chico = 0; g.ult = 9; g.multUlt = 1e3; g.mult = true; g.palabras.push(p); g.fin = i; continue;
      }
      const o = orden(p);
      if (o) {
        const v = UNI[p] ?? ESP[p] ?? DEC[p] ?? CEN[p];
        // ¿Sigue el mismo número o empieza otro?
        const sigue = g && !g.esCifra && (o < g.ult) && !(o === 1 && g.ult === 1.5);
        if (!sigue) { cerrar(); g = nuevo(i); }
        if (o === 3) { g.parcial += v; }
        else { g.chico += v; }
        if (o === 3 && g.chico) { g.parcial += g.chico; g.chico = 0; }
        g.ult = o; g.palabras.push(p); g.fin = i;
        if (o === 3) g.multUlt = 0;
        continue;
      }
      cerrar(); out.push({ tipo: 'pal', p, i });
    }
    cerrar();
    // Dígitos de cada grupo, tal como se dijeron (para armar teléfonos)
    out.forEach(f => { if (f.tipo === 'num' && !f.digitos) f.digitos = f.mult ? '' : String(Math.round(f.valor)); });
    return out;
  }

  /** Primer número del texto (o null). */
  function numero(texto) {
    const f = fichas(texto).find(x => x.tipo === 'num');
    return f ? f.valor : null;
  }

  /* ── Teléfono ───────────────────────────────────────────────────── */
  /** Busca un teléfono: grupos numéricos seguidos cuyas cifras sumen 7 a 13. Devuelve {tel, ini, fin} o null. */
  function telefono(texto) {
    const f = fichas(texto);
    let mejor = null;
    for (let a = 0; a < f.length; a++) {
      if (f[a].tipo !== 'num' || f[a].mult) continue;
      let d = '', b = a;
      for (; b < f.length; b++) {
        const x = f[b];
        if (x.tipo === 'num' && !x.mult && x.digitos) { d += x.digitos; continue; }
        if (x.tipo === 'pal' && ['y', 'guion', 'raya', 'mas', 'el', 'cero'].includes(x.p)) { if (x.p === 'cero') d += '0'; continue; }
        break;
      }
      const limpio = d.replace(/^0+/, '').replace(/^54(9)?(?=\d{10}$)/, '').replace(/^15(?=\d{6,8}$)/, '');
      if (limpio.length >= 7 && limpio.length <= 13) {
        const cand = { tel: normTel(limpio), ini: f[a].ini, fin: f[b - 1].fin ?? f[b - 1].i, largo: limpio.length };
        if (!mejor || Math.abs(cand.largo - 10) < Math.abs(mejor.largo - 10)) mejor = cand;
      }
    }
    return mejor;
  }
  /** Teléfono de Mendoza como lo carga el Hub: 261xxxxxxx (si dicen 7 cifras, se suma el 261). */
  function normTel(d) {
    d = String(d || '').replace(/\D/g, '');
    if (d.startsWith('54')) { d = d.slice(2); if (d.startsWith('9')) d = d.slice(1); }
    if (d.startsWith('0')) d = d.slice(1);
    if (d.length === 7) d = '261' + d;
    if (/^2611?5\d{7}$/.test(d)) d = d.replace(/^(261)15/, '$1');
    return d;
  }
  /** Teléfono dicho de a pares, para que se entienda al leerlo en voz alta. */
  function telEnVoz(t) {
    const d = String(t || '').replace(/\D/g, '');
    if (d.length === 10) return `${d.slice(0, 3)}, ${d.slice(3, 6)}, ${d.slice(6, 8)}, ${d.slice(8)}`;
    return d.split('').join(' ');
  }

  /* ── Montos ─────────────────────────────────────────────────────── */
  /** Todos los montos del texto, en pesos. «cuatro palos» 4.000.000 · «400 lucas» 400.000 · «un palo y medio» 1.500.000. */
  function montos(texto) {
    const f = fichas(texto), out = [];
    f.forEach((x, k) => {
      if (x.tipo !== 'num') return;
      let v = x.valor;
      // «400» seguido de «mil» ya viene multiplicado; cifras sueltas grandes valen como están
      const sig = f[k + 1];
      if (sig && sig.tipo === 'pal' && sig.p === 'pesos') { /* nada */ }
      out.push({ valor: v, ini: x.ini, fin: x.fin, mult: x.mult });
    });
    return out;
  }
  /** Monto en palabras para decirlo: 4.500.000 → «4 millones 500 mil». */
  function montoEnVoz(n) {
    n = Math.round(Number(n) || 0);
    if (n >= 1e6) {
      const m = Math.floor(n / 1e6), r = Math.round((n - m * 1e6) / 1e3);
      return `${m === 1 ? 'un millón' : m + ' millones'}${r ? ' ' + r + ' mil' : ''}`;
    }
    if (n >= 1e3) return `${Math.round(n / 1e3)} mil`;
    return String(n);
  }
  const pesos = (n) => '$ ' + Math.round(Number(n) || 0).toLocaleString('es-AR');

  /* ── Fechas y horas ─────────────────────────────────────────────── */
  const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const z = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  const sumar = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); return x; };

  /**
   * Fecha y hora dichas en el texto. Devuelve {fecha:'AAAA-MM-DD'|null, hora:'HH:MM'|null, quitar:[[ini,fin],…]}.
   * «quitar» marca las palabras usadas, para que no se confundan con el nombre o el interés.
   */
  function cuando(texto, ahora) {
    ahora = ahora || new Date();
    const w = norm(texto).split(' ').filter(Boolean);
    const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 12);
    let fecha = null, hora = null, parte = null;
    const quitar = [];
    const marca = (a, b) => quitar.push([a, b]);

    for (let i = 0; i < w.length; i++) {
      const p = w[i], s = w[i + 1], s2 = w[i + 2];
      if (p === 'hoy') { fecha = iso(hoy); marca(i, i); continue; }
      if (p === 'ayer') { fecha = iso(sumar(hoy, -1)); marca(i, i); continue; }
      if (p === 'anteayer' || p === 'antier') { fecha = iso(sumar(hoy, -2)); marca(i, i); continue; }
      if (p === 'antes' && s === 'de' && s2 === 'ayer') { fecha = iso(sumar(hoy, -2)); marca(i, i + 2); i += 2; continue; }
      if (p === 'pasado' && s === 'manana') { fecha = iso(sumar(hoy, 2)); marca(i, i + 1); i++; continue; }
      if (p === 'manana') {
        // «de la mañana» / «a la mañana» / «por la mañana» es la parte del día, no el día siguiente
        const ant = w[i - 1], ant2 = w[i - 2];
        if (ant === 'la' && ['de', 'a', 'por', 'en'].includes(ant2)) { parte = 'manana'; marca(i - 2, i); continue; }
        fecha = iso(sumar(hoy, 1)); marca(i, i); continue;
      }
      if (p === 'semana' && (s === 'que' && s2 === 'viene' || w[i - 1] === 'proxima')) {
        const d = sumar(hoy, ((8 - hoy.getDay()) % 7) || 7); fecha = iso(d); marca(w[i - 1] === 'proxima' ? i - 2 : i - 1, s === 'que' ? i + 2 : i); continue;
      }
      const di = DIAS.indexOf(p);
      if (di > -1) {
        let n = (di - hoy.getDay() + 7) % 7;
        let fin = i;
        if (s === 'que' && s2 === 'viene') { if (n === 0) n = 7; fin = i + 2; }
        if (s === 'proximo' || s === 'siguiente') { if (n === 0) n = 7; fin = i + 1; }
        if (w[i - 1] === 'proximo' || w[i - 1] === 'otro') { if (n === 0) n = 7; }
        fecha = iso(sumar(hoy, n)); marca(['el', 'proximo', 'este', 'otro', 'dia'].includes(w[i - 1]) ? i - 1 : i, fin);
        if (w[i - 2] === 'el' && w[i - 1] === 'proximo') marca(i - 2, i - 2);
        continue;
      }
      // «en dos días», «en 3 días»
      if (p === 'en' && s && (s2 === 'dias' || s2 === 'dia')) {
        const n = numero(s); if (n != null && n < 60) { fecha = iso(sumar(hoy, n)); marca(i, i + 2); i += 2; continue; }
      }
      // «el 15», «el quince de diciembre», «15 de diciembre»
      if ((p === 'el' && s) || (esPalabraNum(p) && s === 'de' && MESES.includes(s2))) {
        const k = p === 'el' ? i + 1 : i;
        const n = numero(w[k]) ?? null;
        const mesI = w[k + 1] === 'de' ? MESES.indexOf(w[k + 2]) : -1;
        if (n != null && n >= 1 && n <= 31 && Number.isInteger(n) && (mesI > -1 || p === 'el') && !(w[k + 1] && ['de', 'a'].includes(w[k + 1]) && mesI < 0 && w[k + 2] === 'la')) {
          // «el 15» sin mes: este mes, o el que viene si ya pasó
          if (mesI > -1 || !(w[k + 1] && (w[k + 1] in MIL || w[k + 1] in MILLON))) {
            let d = new Date(hoy.getFullYear(), mesI > -1 ? mesI : hoy.getMonth(), n, 12);
            if (d < hoy && mesI < 0) d = new Date(hoy.getFullYear(), hoy.getMonth() + 1, n, 12);
            if (d < hoy && mesI > -1) d = new Date(hoy.getFullYear() + 1, mesI, n, 12);
            fecha = iso(d); marca(i, mesI > -1 ? k + 2 : k); i = mesI > -1 ? k + 2 : k; continue;
          }
        }
      }
      // Partes del día
      if (p === 'mediodia') { parte = 'mediodia'; marca(['al', 'el'].includes(w[i - 1]) ? i - 1 : i, i); continue; }
      if ((p === 'tarde' || p === 'noche' || p === 'siesta') && w[i - 1] === 'la' && ['a', 'de', 'por', 'en'].includes(w[i - 2])) { parte = p; marca(i - 2, i); continue; }
      // Hora: «a las 10», «a las diez y media», «10:30», «18 hs», «a la una»
      if ((p === 'las' || p === 'la') && s && (esPalabraNum(s) || /^\d{1,2}:\d{2}$/.test(s))) {
        const h = leerHora(w, i + 1);
        if (h) { hora = h; marca(w[i - 1] === 'a' ? i - 1 : i, h.fin); i = h.fin; continue; }
      }
      if (/^\d{1,2}:\d{2}$/.test(p)) { const [a, b] = p.split(':').map(Number); if (a < 24 && b < 60) { hora = { h: a, m: b, fin: i, explicita: true }; marca(i, i); continue; } }
      if (/^\d{1,2}$/.test(p) && ['hs', 'horas', 'hrs', 'h'].includes(s)) { hora = { h: +p, m: 0, fin: i + 1, explicita: +p > 12 }; marca(i, i + 1); i++; continue; }
    }

    let hh = null;
    // «El jueves» dicho un jueves a una hora que ya pasó: es el de la semana que viene
    const diaSemana = quitar.length && fecha && fecha === iso(hoy) && !w.includes('hoy');
    if (hora) {
      let h = hora.h;
      // Sin «de la mañana»: de 1 a 8 se entiende de la tarde (horario comercial). «de la noche/tarde» suma 12.
      if (!hora.explicita) {
        if (parte === 'tarde' || parte === 'noche' || parte === 'siesta') { if (h < 12) h += 12; }
        else if (parte !== 'manana' && h >= 1 && h <= 8) h += 12;
      }
      hh = `${z(h % 24)}:${z(hora.m)}`;
    } else if (parte) {
      hh = { manana: '10:00', mediodia: '12:00', siesta: '15:00', tarde: '17:00', noche: '20:00' }[parte];
    }
    if (diaSemana && hh && hh < `${z(ahora.getHours())}:${z(ahora.getMinutes())}` && DIAS.some(d => w.includes(d))) fecha = iso(sumar(hoy, 7));
    return { fecha, hora: hh, quitar };
  }
  function leerHora(w, k) {
    const p = w[k];
    if (/^\d{1,2}:\d{2}$/.test(p)) { const [a, b] = p.split(':').map(Number); return { h: a, m: b, fin: k, explicita: a > 12 }; }
    let h = /^\d+$/.test(p) ? +p : (UNI[p] ?? ESP[p]);
    if (h == null || h > 24) return null;
    let m = 0, fin = k;
    const s = w[k + 1], s2 = w[k + 2];
    if (s === 'y' && (s2 === 'media')) { m = 30; fin = k + 2; }
    else if (s === 'y' && s2 === 'cuarto') { m = 15; fin = k + 2; }
    else if (s === 'menos' && s2 === 'cuarto') { h -= 1; m = 45; fin = k + 2; }
    else if (s === 'y' && s2 && (esPalabraNum(s2))) { const n = numero(w.slice(k + 2, k + 4).join(' ')); if (n != null && n < 60) { m = n; fin = k + 2 + (w[k + 3] && orden(w[k + 3]) === 1 && w[k + 4] !== undefined ? 0 : 0); } }
    else if (/^\d{2}$/.test(s || '') && +s < 60) { m = +s; fin = k + 1; }
    else if (s && DEC[s] != null && DEC[s] < 60) { m = DEC[s]; fin = k + 1; if (w[k + 2] === 'y' && UNI[w[k + 3]] != null) { m += UNI[w[k + 3]]; fin = k + 3; } }
    else if (s && ESP[s] != null && ESP[s] >= 10 && ESP[s] < 60) { m = ESP[s]; fin = k + 1; }
    if (['hs', 'horas', 'hrs'].includes(w[fin + 1])) fin++;
    return { h, m, fin, explicita: h > 12 };
  }

  /** Fecha para decir en voz alta: «hoy», «mañana», «el jueves 12». */
  function fechaEnVoz(f, ahora) {
    if (!f) return '';
    ahora = ahora || new Date();
    const hoy = iso(ahora), man = iso(sumar(ahora, 1));
    if (f === hoy) return 'hoy';
    if (f === man) return 'mañana';
    if (f === iso(sumar(ahora, -1))) return 'ayer';
    const d = new Date(f + 'T12:00:00');
    const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    return `el ${dias[d.getDay()]} ${d.getDate()}`;
  }
  const horaEnVoz = (h) => {
    if (!h) return '';
    const [a, b] = h.split(':').map(Number);
    return `a las ${a}${b ? (b === 30 ? ' y media' : b === 15 ? ' y cuarto' : ':' + z(b)) : ''}`;
  };

  /** Días hábiles (lunes a sábado, como cuenta X5) desde hoy hasta fin de mes, incluido hoy. */
  function diasHabiles(ahora) {
    ahora = ahora || new Date();
    const fin = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 0).getDate();
    let n = 0;
    for (let d = ahora.getDate(); d <= fin; d++) if (new Date(ahora.getFullYear(), ahora.getMonth(), d).getDay() !== 0) n++;
    return n;
  }

  /** Quita del texto las palabras marcadas (rangos de índices sobre el texto normalizado). */
  function sinRangos(texto, rangos) {
    const w = norm(texto).split(' ').filter(Boolean);
    const fuera = new Set();
    rangos.forEach(([a, b]) => { for (let i = Math.max(0, a); i <= b; i++) fuera.add(i); });
    return w.filter((_, i) => !fuera.has(i)).join(' ');
  }

  /** Nombre propio: «juan perez» → «Juan Perez». */
  const titulo = (t) => String(t || '').split(' ').filter(Boolean).map(x => x[0].toUpperCase() + x.slice(1)).join(' ');

  /** Parecido entre dos palabras (distancia de edición). */
  function dist(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length; if (!m || !n) return Math.max(m, n);
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  /** ¿Cuánto se parece lo dicho a un nombre? 0 = nada. Cuenta palabras que coinciden (exactas, por prefijo o casi iguales). */
  function parecido(dicho, nombre) {
    const a = norm(dicho).split(' ').filter(x => x.length > 1), b = norm(nombre).split(' ').filter(x => x.length > 1);
    let s = 0;
    a.forEach(x => {
      let mejor = 0;
      b.forEach(y => {
        if (x === y) mejor = Math.max(mejor, 1);
        else if (x.length >= 4 && (y.startsWith(x) || x.startsWith(y))) mejor = Math.max(mejor, .8);
        else if (x.length >= 5 && dist(x, y) <= 1) mejor = Math.max(mejor, .7);
        else if (x.length >= 7 && dist(x, y) <= 2) mejor = Math.max(mejor, .5);
      });
      s += mejor;
    });
    return s;
  }

  const api = { norm, fichas, numero, telefono, normTel, telEnVoz, montos, montoEnVoz, pesos, cuando, fechaEnVoz, horaEnVoz, diasHabiles, sinRangos, titulo, parecido, iso, sumar };
  root.Hablar = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
