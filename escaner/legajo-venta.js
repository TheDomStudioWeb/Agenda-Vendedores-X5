/* Legajo de la venta (solo dentro del Hub Comercial).
   Desde «Armar legajo» de una venta informada en el CRM, el Escáner abre con ?venta=&cliente=&contrato=.
   El vendedor escanea el contrato, suma el DNI (frente y dorso) y, si hace falta, la foto de la transferencia;
   al armar el PDF aparece «Guardar legajo de la venta», que lo sube al Drive de legajos y lo enlaza a la venta.
   Desarrollado por The DOM Studio Web. */
(function () {
  var q = new URLSearchParams(location.search), venta = q.get('venta');
  if (!venta) return;
  var SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwd9HUXBTCrmuZKglXS7cvPa56RHW3LcQQuXz-OgaMzYVQvcTnUZDA-QOukvf0bWqTu/exec';
  var cliente = q.get('cliente') || '', contrato = q.get('contrato') || '';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // Volver al CRM, no al inicio
  var volver = document.querySelector('.volver'); if (volver) { volver.href = '../crm.html'; volver.textContent = '‹ Volver al CRM'; }
  if (cliente && !$('nombre').value) $('nombre').value = 'Legajo ' + cliente;
  document.title = 'Legajo de ' + (cliente || 'la venta') + ' · Escáner';

  var css = document.createElement('style');
  css.textContent = '.venta{background:var(--panel);border:1px solid var(--oro);border-radius:16px;padding:14px 16px;margin-top:16px}'
    + '.venta b{display:block;font:800 17px/1.25 var(--font,Montserrat),sans-serif;color:var(--text,var(--crema))}'
    + '.venta p{font-size:13px;color:var(--gris);margin-top:4px}'
    + '.venta ol{margin:10px 0 0 18px;font-size:14px;color:var(--crema)}.venta li{margin:3px 0}'
    + '#drive-msg{font-size:13px;color:var(--gris);margin-top:10px}#drive-msg a{color:var(--oro)}';
  document.head.appendChild(css);
  var cab = document.createElement('section'); cab.className = 'venta';
  cab.innerHTML = '<b>Legajo de ' + esc(cliente || 'la venta') + '</b><p>' + (contrato ? 'Contrato ' + esc(contrato) + ' · ' : '') + 'Se guarda en la carpeta de legajos y le avisa a tu jefe.</p>'
    + '<ol><li>Escaneá el contrato (todas las hojas).</li><li>Sumá el DNI frente y dorso con «Sumar al PDF».</li><li>Si hace falta, agregá la foto de la transferencia.</li><li>Tocá «Armar PDF» y después «Guardar legajo de la venta».</li></ol>';
  var head = document.querySelector('.wrap header'); head.parentNode.insertBefore(cab, head.nextSibling);

  // Botón principal en «PDF listo»
  var fila = document.querySelector('#listo .fila');
  var btn = document.createElement('button'); btn.className = 'btn'; btn.type = 'button'; btn.id = 'btn-drive'; btn.textContent = 'Guardar legajo de la venta'; btn.style.width = '100%'; btn.style.marginTop = '12px';
  fila.parentNode.insertBefore(btn, fila);
  var msg = document.createElement('p'); msg.id = 'drive-msg'; fila.parentNode.insertBefore(msg, fila.nextSibling);
  $('guardar').classList.add('sec');
  var priv = document.querySelector('.privado'); if (priv) priv.textContent = 'El escaneo se arma en tu teléfono. Al tocar «Guardar legajo de la venta», el PDF se sube a la carpeta de legajos en Drive.';
  // Cada PDF nuevo habilita de nuevo el botón
  $('armar').addEventListener('click', function () { btn.disabled = false; btn.textContent = 'Guardar legajo de la venta'; msg.textContent = ''; });

  var sesion = function () { try { return JSON.parse(localStorage.getItem('x5_session') || 'null'); } catch (e) { return null; } };
  var aBase64 = function (blob) { return new Promise(function (ok, mal) { var fr = new FileReader(); fr.onload = function () { ok(String(fr.result).split(',')[1] || ''); }; fr.onerror = function () { mal(fr.error); }; fr.readAsDataURL(blob); }); };
  var pdf = function () { return window.ESCANER_PDF || null; };   // el PDF que armó el Escáner

  btn.addEventListener('click', async function () {
    var f = pdf(); if (!f) return DS.toast('Primero tocá «Armar PDF».', 'bad', 4000);
    var s = sesion(); if (!s || !s.token) return DS.toast('Ingresá primero al Hub en este teléfono.', 'bad', 5000);
    if (f.size > 20 * 1048576) return DS.toast('El PDF supera los 20 MB. Sacá alguna página o volvé a escanear.', 'bad', 6000);
    if (!navigator.onLine) return DS.toast('Sin señal: probá cuando haya conexión.', 'bad', 4000);
    btn.disabled = true; btn.textContent = 'Guardando en Drive…';
    try {
      var r = await (await fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'legajo_subir', token: s.token, venta_id: venta, pdf: await aBase64(f) }) })).json();
      if (!r || !r.ok) {
        var MSG = { sesion_vencida: 'Tu sesión venció: volvé a ingresar al Hub.', no_es_venta: 'Primero guardá la venta en el CRM.', sin_permiso: 'No podés cargar el legajo de esta venta.', no_encontrado: 'No encontré la venta. Abrila desde el CRM.' };
        throw new Error((r && MSG[r.error]) || 'No se pudo guardar' + (r && r.error ? ' (' + r.error + ')' : '') + '.');
      }
      // El CRM de este teléfono lo ve al instante, sin esperar la próxima sincronización
      try { var d = JSON.parse(localStorage.getItem('x5_db') || 'null'), v = d && (d.agenda || []).find(function (x) { return String(x.id) === String(venta); }); if (v) { v.legajo_url = r.url; v.legajo_fecha = r.fecha; v.legajo_por = r.por; localStorage.setItem('x5_db', JSON.stringify(d)); } } catch (e) {}
      btn.textContent = 'Legajo guardado ✓';
      msg.innerHTML = 'Listo: <a href="' + esc(r.url) + '" target="_blank" rel="noopener">ver en Drive</a> · <a href="../crm.html">volver al CRM</a>';
      DS.toast('Legajo guardado en Drive ✓', 'ok', 4000);
    } catch (e) { btn.disabled = false; btn.textContent = 'Guardar legajo de la venta'; DS.toast((e && e.message) || 'Se cortó la conexión. Probá de nuevo.', 'bad', 6000); }
  });
})();
