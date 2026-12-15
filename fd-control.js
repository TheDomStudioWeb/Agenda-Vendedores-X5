/* Firma DOM · controles automáticos de las fotos de identidad (The DOM Studio Web)
   Todo corre en el celular, sin servicios pagos y sin mandar las fotos a ningún lado:
   - selfie de frente: que haya una sola cara y mirando a la cámara;
   - selfie girando: que haya una cara con la cabeza girada (muestra que no es la misma foto ni una foto de una foto);
   - DNI frente: lee el código de barras (PDF417) y saca el número de documento para compararlo con el cargado.
   No compara la cara del DNI con la selfie: eso es biometría y con fotos de DNI viejas falla seguido.
   Si una librería no carga (sin conexión), el control queda «sin verificar» y no bloquea. */
window.FDControl = (() => {
  const FD_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/face_detection@0.4.1646425229/';
  const ZX_URL = 'https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.9/dist/iife/reader/index.js';
  const UMBRAL_GIRO = 0.28;   // por debajo: mirando a cámara; por encima: cabeza girada

  const script = (src) => new Promise((ok, mal) => {
    const ya = document.querySelector(`script[src="${src}"]`);
    if (ya) { if (ya.dataset.listo) return ok(); ya.addEventListener('load', ok); ya.addEventListener('error', () => mal(new Error('carga'))); return; }
    const s = document.createElement('script'); s.src = src; s.crossOrigin = 'anonymous';
    s.onload = () => { s.dataset.listo = '1'; ok(); }; s.onerror = () => { s.remove(); mal(new Error('carga')); };
    document.head.appendChild(s);
  });
  // Imagen a canvas, con el lado mayor limitado (el código de barras necesita resolución; la cara, no tanta)
  const lienzo = (src, max) => new Promise((ok, mal) => {
    const url = typeof src === 'string' ? src : URL.createObjectURL(src), im = new Image();
    im.onload = () => {
      const e = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * e); c.height = Math.round(im.height * e); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      if (url !== src) URL.revokeObjectURL(url); ok(c);
    };
    im.onerror = () => { if (url !== src) URL.revokeObjectURL(url); mal(new Error('foto')); };
    im.src = url;
  });

  /* ── Caras (MediaPipe Face Detection, modelo corto: caras a menos de 2 m) ── */
  let fdP = null, cola = Promise.resolve();
  function detector() {
    if (!fdP) {
      fdP = (async () => {
        await script(FD_BASE + 'face_detection.js');
        const fd = new window.FaceDetection({ locateFile: (f) => FD_BASE + f });
        fd.setOptions({ model: 'short', minDetectionConfidence: 0.5 });
        await fd.initialize();
        return fd;
      })();
      fdP.catch(() => { fdP = null; });
    }
    return fdP;
  }
  // El detector tiene un solo callback de resultados: las consultas van de a una
  function caras(c) {
    const t = cola.then(async () => {
      const fd = await detector();
      return new Promise((ok) => { fd.onResults((r) => ok(r.detections || [])); fd.send({ image: c }); });
    });
    cola = t.catch(() => {});
    return t;
  }
  // Giro de la cabeza: cuánto se corre la nariz del centro de los ojos y cuán distinta es la distancia ojo-oreja de cada lado
  function giro(det, c) {
    const L = det.landmarks || [], W = c.width;
    if (L.length < 6) return 0;
    const ojoD = L[0].x * W, ojoI = L[1].x * W, nariz = L[2].x * W, orejaD = L[4].x * W, orejaI = L[5].x * W;
    const entreOjos = Math.abs(ojoI - ojoD) || 1;
    const corrida = Math.abs(nariz - (ojoD + ojoI) / 2) / entreOjos;
    const dD = Math.abs(ojoD - orejaD), dI = Math.abs(ojoI - orejaI), asim = Math.abs(dD - dI) / ((dD + dI) || 1);
    return Math.max(corrida, asim);
  }
  async function selfie(src, tipo) {
    let c, d;
    try { c = await lienzo(src, 960); d = await caras(c); } catch (e) { return { ok: null, txt: 'No se pudo revisar la foto (sin conexión).' }; }
    if (!d.length) return { ok: false, txt: 'No se ve una cara. Que se vea entera, con buena luz.' };
    if (d.length > 1) return { ok: false, txt: 'Hay más de una cara: que salga solo quien firma.' };
    const g = giro(d[0], c);
    if (tipo === 'selfie_mov') return g >= UMBRAL_GIRO ? { ok: true, txt: 'Cara con la cabeza girada.', giro: g } : { ok: false, txt: 'La cabeza no se ve girada: que gire hacia un costado.', giro: g };
    return g < UMBRAL_GIRO ? { ok: true, txt: 'Cara mirando a la cámara.', giro: g } : { ok: false, txt: 'Tiene que mirar de frente a la cámara.', giro: g };
  }

  /* ── DNI: código de barras PDF417 del frente ── */
  async function codigos(c) {
    if ('BarcodeDetector' in window) {
      try {
        const f = await window.BarcodeDetector.getSupportedFormats();
        if (f.includes('pdf417')) {
          const r = await new window.BarcodeDetector({ formats: ['pdf417'] }).detect(c);
          if (r.length) return r.map(x => x.rawValue);
        }
      } catch (e) { /* se prueba con ZXing */ }
    }
    await zxing();
    const x = c.getContext('2d').getImageData(0, 0, c.width, c.height);
    const r = await window.ZXingWASM.readBarcodes(x, { formats: ['PDF417'], tryHarder: true, maxNumberOfSymbols: 2 });
    return r.filter(y => y.isValid && y.text).map(y => y.text);
  }
  let zxP = null;
  function zxing() {
    if (!zxP) {
      zxP = script(ZX_URL).then(() => window.ZXingWASM.prepareZXingModule({
        overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? ZX_URL.replace('iife/reader/index.js', 'reader/' + p) : pre + p }, fireImmediately: true }));
      zxP.catch(() => { zxP = null; });
    }
    return zxP;
  }
  // Los campos del código van separados por «@»; el número de documento es el campo de 7 u 8 dígitos
  function datosDNI(texto) {
    const campos = String(texto).split('@').map(s => s.trim());
    const nums = campos.filter(s => /^\d{7,8}$/.test(s));
    const fecha = campos.find(s => /^\d{2}\/\d{2}\/\d{4}$/.test(s)) || '';
    const letras = campos.filter(s => /^[A-ZÁÉÍÓÚÑÜ' .-]{2,}$/i.test(s) && !/^[MFX]$/i.test(s) && !/^ARG/i.test(s));
    return { nums, apellido: letras[0] || '', nombre: letras[1] || '', nacimiento: fecha };
  }
  const miles = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  async function dni(src, esperado) {
    const dniOp = String(esperado || '').replace(/\D/g, '');
    let textos = [];
    try { const c = await lienzo(src, 2200); textos = await codigos(c); } catch (e) { return { ok: null, txt: 'No se pudo revisar el código del DNI (sin conexión).' }; }
    if (!textos.length) return { ok: false, txt: 'No se pudo leer el código de barras. Que se vea entero, derecho y sin reflejos.' };
    const d = datosDNI(textos[0]);
    if (!d.nums.length) return { ok: false, txt: 'El código leído no parece de un DNI argentino.' };
    const nombre = [d.apellido, d.nombre].filter(Boolean).join(', ');
    if (!dniOp) return { ok: true, txt: `DNI ${miles(d.nums[0])} leído del código${nombre ? ' (' + nombre + ')' : ''}.`, dni: d.nums[0], nombre };
    if (d.nums.includes(dniOp)) return { ok: true, txt: `DNI ${miles(dniOp)} leído del código: coincide${nombre ? ' (' + nombre + ')' : ''}.`, dni: dniOp, nombre };
    return { ok: false, distinto: true, txt: `El código dice DNI ${miles(d.nums[0])} y la operación tiene ${miles(dniOp)}. Revisá que sea el DNI correcto o corregí el dato.`, dni: d.nums[0], nombre };
  }

  // Cargar las librerías antes de que hagan falta (al entrar al paso de las fotos)
  function precargar() { detector().catch(() => {}); if (!('BarcodeDetector' in window)) zxing().catch(() => {}); }

  // Qué se controla en cada foto
  function revisar(k, src, dniEsperado) {
    if (k === 'selfie' || k === 'selfie_mov') return selfie(src, k);
    if (k === 'dni_frente') return dni(src, dniEsperado);
    return Promise.resolve(null);
  }
  // Texto para la constancia: una línea por firmante
  function resumen(ctrl) {
    const r = (c, si, no) => !c ? '' : c.ok === true ? si(c) : c.ok === null ? no + ' sin verificar (sin conexión)' : no + ' no verificado';
    return [
      r(ctrl.dni_frente, c => c.txt.replace(/\.$/, ''), 'DNI'),
      r(ctrl.selfie, () => 'cara detectada en la selfie de frente', 'selfie de frente'),
      r(ctrl.selfie_mov, () => 'giro de cabeza detectado', 'selfie girando')
    ].filter(Boolean).join(' · ');
  }
  return { revisar, precargar, resumen, datosDNI, giro, UMBRAL_GIRO };
})();
