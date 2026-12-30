/* =====================================================================
   X5 Cuyo · Hub Comercial — Utilidades compartidas
   Cargar en todas las mini apps:  <script src="x5-core.js"></script>
   ===================================================================== */
(function () {
  'use strict';

  const X5 = {};

  /* Ingreso único: sin sesión del Hub, cualquier herramienta manda al inicio a ingresar y después vuelve.
     Quedan libres el inicio (tiene el ingreso) y el pase de los padrinos (lo abren los clientes). */
  try {
    const pagina = location.pathname.split('/').pop() || 'index.html';
    const demo = pagina === 'gestoria.html' && /[?&]demo=firma\b/.test(location.search); // ejemplo público de la Firma DOM, sin sesión
    if (['index.html', 'pase.html'].indexOf(pagina) < 0 && !demo) {
      const s = JSON.parse(localStorage.getItem('x5_session') || 'null');
      if (!s || !s.token) { location.replace('index.html?volver=' + encodeURIComponent(pagina)); return; }
    }
  } catch (e) {}

  /* Rol «Pactador» (vendedor setter): solo Leads, Armador de Plan y Entrenador de objeciones.
     Si abre otra herramienta (por un enlace viejo o escribiendo la dirección), vuelve a sus leads.
     Las páginas públicas de clientes (pase, tarjeta, solicitud, verificar) no se tocan. */
  try {
    const s = JSON.parse(localStorage.getItem('x5_session') || 'null');
    if (s && s.user && s.user.rol === 'Pactador') {
      const ruta = location.pathname, pag = ruta.split('/').pop() || 'index.html';
      const CERRADAS = ['contratos.html', 'contrato.html', 'simulador.html', 'padrinos.html', 'unificador.html', 'dni.html', 'x5check.html', 'asistencia.html', 'gestoria.html', 'mi-tarjeta.html'];
      const enCarpeta = /\/(radar|escaner|hubbie)\//.test(ruta);
      if (enCarpeta || CERRADAS.indexOf(pag) > -1) { location.replace((enCarpeta ? '../' : '') + 'crm.html?tab=leads'); return; }
    }
  } catch (e) {}

  /** Escapa texto para insertarlo en HTML (evita que un nombre con < o ' rompa la página). */
  X5.esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** $ 1.234.567 */
  X5.money = (n) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Number(n) || 0);
  /** $12,3M / $850K — para ejes y etiquetas cortas */
  X5.moneyShort = (n) => {
    n = Number(n) || 0;
    const a = Math.abs(n);
    if (a >= 1e6) return '$' + (n / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + 'M';
    if (a >= 1e3) return '$' + Math.round(n / 1e3).toLocaleString('es-AR') + 'K';
    return '$' + Math.round(n);
  };

  /** Fecha local YYYY-MM-DD (no UTC: evita que después de las 21 hs "hoy" sea mañana). */
  X5.hoyISO = (d = new Date()) => {
    const z = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  };
  const limpiaFecha = (v) => String(v).replace(/[<>"'&`]/g, '');
  X5.fechaCorta = (iso) => {
    if (!iso) return '';
    iso = limpiaFecha(iso);
    const s = iso.split('T')[0].split('-');
    return s.length === 3 ? `${s[2]}/${s[1]}` : iso;
  };
  X5.fechaLarga = (iso) => {
    if (!iso) return '';
    iso = limpiaFecha(iso);
    const s = iso.split('T')[0].split('-');
    return s.length === 3 ? `${s[2]}/${s[1]}/${s[0]}` : iso;
  };

  /* ── Toast ─────────────────────────────────────────────────────── */
  let host;
  X5.toast = (msg, tipo = '', ms = 2600) => {
    if (!host) { host = document.createElement('div'); host.className = 'x5-toast-host'; document.body.appendChild(host); }
    const t = document.createElement('div');
    t.className = 'x5-toast ' + tipo;
    t.textContent = msg;
    host.appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, ms);
    return t; // para poder sacarlo antes (por ejemplo, un «Guardando…»)
  };

  /* ── Guardar / compartir archivos ──────────────────────────────────
     Funciona en: navegador (descarga), iPhone (hoja de compartir) y la
     APK de Android Studio, que debe exponer:
        window.X5Android.saveFile(base64, nombre, mime)   → guarda en Descargas
        window.X5Android.shareFile(base64, nombre, mime)  → abre "Compartir"
     (opcional; si no existe, se usa el método web) */
  const blobToBase64 = (blob) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });

  X5.esApp = () => !!(window.X5Android && window.X5Android.saveFile);
  // Versión de la app Android instalada (desde la 2.2 la da el puente; antes, solo el user agent)
  X5.appVersion = () => {
    try { if (window.X5Android && window.X5Android.appVersion) return String(window.X5Android.appVersion()); } catch (e) {}
    const m = navigator.userAgent.match(/X5CuyoApp\/([\d.]+)/); return m ? m[1] : null;
  };
  // ¿La app instalada es anterior a la 2.2? (no puede pedir la ubicación ni actualizarse sola)
  X5.appVieja = () => { const v = X5.appVersion(); if (!v) return false; const p = v.split(/[ .(]/).map(Number); return p[0] < 2 || (p[0] === 2 && (p[1] || 0) < 2); };

  X5.guardarArchivo = async (blob, nombre) => {
    const mime = blob.type || 'application/octet-stream';
    if (X5.esApp()) {
      window.X5Android.saveFile(await blobToBase64(blob), nombre, mime);
      return 'app';
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nombre; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return 'descarga';
  };

  X5.puedeCompartir = (blob, nombre) => {
    if (window.X5Android && window.X5Android.shareFile) return true;
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File([blob], nombre, { type: blob.type })] })); }
    catch (e) { return false; }
  };

  X5.compartirArchivo = async (blob, nombre, texto = '') => {
    if (window.X5Android && window.X5Android.shareFile) {
      window.X5Android.shareFile(await blobToBase64(blob), nombre, blob.type);
      return true;
    }
    const file = new File([blob], nombre, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: nombre, text: texto }); return true; }
      catch (e) { if (e.name === 'AbortError') return false; }
    }
    await X5.guardarArchivo(blob, nombre);
    return true;
  };

  /* ── Imágenes ──────────────────────────────────────────────────── */
  /** Carga un File/Blob como <img>, respetando la orientación EXIF. */
  X5.cargarImagen = (file) => new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { res(img); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    img.onerror = (e) => { URL.revokeObjectURL(url); rej(e); };
    img.src = url;
  });

  /** Reduce una foto a un lado máximo y la devuelve como JPEG (Blob). */
  X5.comprimir = async (fileOrImg, maxLado = 1800, calidad = 0.82) => {
    const img = fileOrImg instanceof HTMLImageElement || fileOrImg instanceof HTMLCanvasElement ? fileOrImg : await X5.cargarImagen(fileOrImg);
    const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
    const k = Math.min(1, maxLado / Math.max(w0, h0));
    const c = document.createElement('canvas');
    c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', calidad));
    return { blob, width: c.width, height: c.height };
  };

  /** Nombre de archivo seguro: "Juan Pérez" → "Juan_Perez" */
  X5.slug = (s) => String(s || 'archivo').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'archivo';

  /* ── Service worker (registro único para todas las páginas) ─────── */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then(reg => {
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          nw && nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              X5.toast('Hay una versión nueva. Se aplicará al volver a abrir.', '', 4000);
            }
          });
        });
      }).catch(() => {});
    });
  }

  /* Al salir: borra del teléfono la sesión y las copias de datos. Quedan los cambios sin enviar, que salen al volver a ingresar. */
  X5.borrarDatos = () => ['x5_session', 'x5_db', 'x5_clave_datos', 'x5_reglas_armador', 'x5_contratos', 'x5_gestoria', 'x5_auditoria', 'hubbie_db', 'hubbie_clave'].forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });

  window.X5 = X5;
})();

/* Hubbie: asistente de voz flotante (solo celular). Se carga una vez por página. */
(function () {
  try {
    if (document.querySelector('script[data-hubbie]')) return;
    var src = (document.currentScript && document.currentScript.src) || '';
    var dir = src.slice(0, src.lastIndexOf('/') + 1);
    var s = document.createElement('script'); s.src = dir + 'hubbie/flotante.js?v=7'; s.defer = true; s.setAttribute('data-hubbie', '1');
    (document.body || document.documentElement).appendChild(s);
  } catch (e) {}
})();
