/* =====================================================================
   X5 Cuyo · Hub Comercial — Visor de PDF a pantalla completa
   Dibuja las páginas con pdf.js (libs/), sin el visor del navegador (las fotos, tal cual):
   así a quien solo consulta no le aparece la opción de descargar.
   Uso: X5Visor.abrir('Título', async () => ({ ok, pdf: base64, nombre, descarga, mime }))
   ===================================================================== */
(function () {
  'use strict';
  if (window.X5Visor) return;
  const base = /\/radar\//.test(location.pathname) ? '../' : '';
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let el = null, pdfjs = null, actual = null;

  const cargarPdfjs = () => pdfjs || (pdfjs = new Promise((ok, mal) => {
    if (window.pdfjsLib) return ok(window.pdfjsLib);
    const sc = document.createElement('script'); sc.src = base + 'libs/pdfjs.min.js';
    sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'libs/pdfjs.worker.min.js'; ok(window.pdfjsLib); };
    sc.onerror = () => { pdfjs = null; mal(new Error('No se pudo cargar el visor. Revisá la conexión.')); };
    document.head.appendChild(sc);
  }));

  function montar() {
    if (el) return el;
    const st = document.createElement('style');
    st.textContent = `
.x5v { position: fixed; inset: 0; z-index: 960; background: #0d0d0e; display: flex; flex-direction: column; }
.x5v[hidden] { display: none; }
.x5v-h { display: flex; align-items: center; gap: 8px; padding: calc(10px + env(safe-area-inset-top, 0px)) 12px 10px; background: #161618; color: #F2F2F3; border-bottom: 1px solid rgba(255,255,255,.1); }
.x5v-h b { flex: 1; min-width: 0; font: 700 .86rem var(--font, sans-serif); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.x5v-h button { height: 40px; padding: 0 14px; border-radius: 12px; border: 1px solid rgba(255,255,255,.18); background: #232326; color: #F2F2F3; font: 600 .84rem var(--font, sans-serif); cursor: pointer; }
.x5v-h button.prim { background: #E3182D; border-color: #E3182D; color: #fff; }
.x5v-h button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.x5v-c { flex: 1; overflow: auto; padding: 12px; display: flex; flex-direction: column; align-items: center; gap: 12px; -webkit-user-select: none; user-select: none; }
.x5v-c canvas { max-width: 100%; height: auto; background: #fff; border-radius: 4px; box-shadow: 0 4px 18px rgba(0,0,0,.5); }
.x5v-c p { color: #A3A7AD; font: 500 .86rem var(--font, sans-serif); margin: 40px 0; text-align: center; }`;
    document.head.appendChild(st);
    el = document.createElement('div');
    el.className = 'x5v'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'x5v-t');
    el.innerHTML = '<div class="x5v-h"><b id="x5v-t"></b><button type="button" class="prim" id="x5v-dl" hidden>Descargar</button><button type="button" id="x5v-x">Cerrar</button></div><div class="x5v-c" id="x5v-c"></div>';
    document.body.appendChild(el);
    el.querySelector('#x5v-x').onclick = cerrar;
    el.querySelector('#x5v-c').addEventListener('contextmenu', (e) => e.preventDefault());
    el.querySelector('#x5v-dl').onclick = () => {
      if (!actual || !actual.blob) return;
      if (window.X5 && X5.guardarArchivo) X5.guardarArchivo(actual.blob, actual.nombre).then(() => X5.toast && X5.toast('Archivo descargado', 'ok'));
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(actual.blob); a.download = actual.nombre; a.click(); }
    };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el && !el.hidden) cerrar(); });
    return el;
  }

  function cerrar() { if (!el) return; el.hidden = true; el.querySelector('#x5v-c').innerHTML = ''; actual = null; document.body.style.overflow = ''; }

  /** titulo: texto de la barra · cargar: función que devuelve la respuesta del servidor con el PDF en base64 */
  async function abrir(titulo, cargar) {
    montar();
    const c = el.querySelector('#x5v-c'), dl = el.querySelector('#x5v-dl');
    el.querySelector('#x5v-t').textContent = titulo || 'Documento';
    dl.hidden = true; c.innerHTML = '<p>Abriendo…</p>'; el.hidden = false; document.body.style.overflow = 'hidden';
    el.querySelector('#x5v-x').focus();
    const yo = {}; actual = yo;
    try {
      const [r, lib] = await Promise.all([cargar(), cargarPdfjs()]);
      if (!r || !r.ok || !r.pdf) throw new Error((r && r.mensaje) || 'No se pudo abrir el documento.');
      if (actual !== yo) return;
      const bytes = Uint8Array.from(atob(r.pdf), ch => ch.charCodeAt(0));
      yo.nombre = r.nombre || 'documento.pdf';
      yo.blob = r.descarga ? new Blob([bytes], { type: r.mime || 'application/pdf' }) : null;
      dl.hidden = !r.descarga;
      if (/^image\//.test(r.mime || '')) {
        const im = new Image(); im.src = `data:${r.mime};base64,${r.pdf}`; await im.decode(); if (actual !== yo) return;
        const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; cv.getContext('2d').drawImage(im, 0, 0);
        cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', titulo || 'Foto'); c.innerHTML = ''; c.appendChild(cv); return;
      }
      const doc = await lib.getDocument({ data: bytes }).promise;
      c.innerHTML = '';
      const ancho = Math.min(c.clientWidth - 24, 900), dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (let i = 1; i <= doc.numPages; i++) {
        if (actual !== yo) return;
        const pg = await doc.getPage(i), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: ancho / v1.width * dpr });
        const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; cv.style.width = ancho + 'px';
        cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `Página ${i} de ${doc.numPages}`); c.appendChild(cv);
        await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
      }
    } catch (err) { if (actual === yo) c.innerHTML = `<p>${esc(err.message || 'No se pudo abrir el documento.')}</p>`; }
  }

  window.X5Visor = { abrir, cerrar };
})();
