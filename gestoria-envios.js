/* =====================================================================
   X5 Cuyo · Hub Comercial — Gestoría: envío y recepción de documentación
   Qué se manda, quién, a nombre de quién y por dónde, con la guía o la
   documentación digital adjunta y la confirmación de quien la recibe.
   Uso (desde gestoria.html): const Envios = GEnvios(ctx)
   ===================================================================== */
window.GEnvios = function (ctx) {
  'use strict';
  const $ = (id) => document.getElementById(id), esc = X5.esc;
  const { post, edita, user, vencida, vista } = ctx;
  const MEDIOS = { encomienda: 'Encomienda', mano: 'En mano', digital: 'Digital' };
  const TIPOS = { guia: 'Guía', documentacion: 'Documentación', recepcion: 'Foto de lo recibido' };
  const ERR = { falta_lugar: 'Completá de dónde sale y a dónde va.', falta_fecha: 'Revisá la fecha.', envio_incompleto: 'Para mandar algo completá qué va, quién lo manda, a nombre de quién y la fecha.', faltan_datos: 'Faltan datos del envío.',
    no_encontrado: 'No se encontró. Actualizá la lista con ↻.', anulada: 'El envío está anulado.', archivo_invalido: 'Solo se aceptan PDF, JPG o PNG.', muy_grande: 'El archivo supera los 20 MB.', muchos_archivos: 'El envío ya tiene 20 archivos.',
    falta_receptor: 'Escribí quién lo recibió.', falta_diferencia: 'Contá qué faltó o qué llegó distinto.', falta_motivo: 'Escribí el motivo.', empresa_invalida: 'Elegí la empresa.', accion_invalida: 'Falta publicar el Code.gs nuevo (v2.40) en Apps Script.', sin_permiso: 'No tenés permiso para esto.',
    demora: 'El servidor no respondió a tiempo (señal débil). Actualizá la lista antes de probar de nuevo: puede haberse guardado.', sin_red: 'Sin conexión. Probá de nuevo cuando haya señal.' };
  const aviso = (e) => X5.toast(ERR[e.message] || 'No se pudo completar. Revisá la conexión.', 'bad', 4500);
  let filtro = 'camino', actual = null, enForm = false;

  const EMPRESAS = { x5: 'Plan X5', motorplan: 'MotorPlan', ambas: 'Plan X5 y MotorPlan' };
  // Los de «ambas» se ven con cualquiera de las dos; los anteriores a la v2.41 son todos de Plan X5
  const deEmpresa = (e) => { const v = ctx.empresa(), s = e.empresa || 'x5'; return !v || s === 'ambas' || s === v; };
  const lista = () => { const d = ctx.datos(); return d && Array.isArray(d.envios) ? d.envios : null; };
  const anotar = (e) => { const l = lista(), i = l.findIndex(x => x.id === e.id); if (i >= 0) l[i] = e; else l.unshift(e); actual = e; ctx.guardarCopia(); };
  // Pide al servidor y deja el envío actualizado en la lista
  async function pedir(b, ms) {
    const r = await post(b, ms);
    if (r.error === 'sesion_vencida') { vencida(); throw new Error('sesion_vencida'); }
    if (!r.ok) throw new Error(r.error);
    if (r.envio) anotar(r.envio);
    return r;
  }

  /* ── Estado de un envío ── */
  const dias = (iso) => Math.round((Date.parse(X5.hoyISO() + 'T12:00:00') - Date.parse(iso + 'T12:00:00')) / 864e5);
  const demorado = (e) => e.estado === 'en_camino' && !!e.fecha_estimada && dias(e.fecha_estimada) > 0;
  function faltan(e) {
    if (e.estado === 'anulado') return [];
    const f = [], hay = (t) => e.archivos.some(a => a.tipo === t);
    if (!e.contenido) f.push('qué contiene');
    if (!e.remitente) f.push('quién lo mandó');
    if (!e.destinatario) f.push('a nombre de quién');
    if (!e.fecha_envio) f.push('cuándo salió');
    if (e.medio === 'digital') { if (!hay('documentacion')) f.push('los archivos'); }
    else { if (!e.transporte) f.push('quién lo trae'); if (e.medio === 'encomienda' && !e.guia && !hay('guia')) f.push('la guía'); }
    return f;
  }
  function chips(e) {
    const c = ctx.seguimiento() ? [`<span class="chip">${EMPRESAS[e.empresa] || EMPRESAS.x5}</span>`] : [];
    if (e.estado === 'anulado') c.push('<span class="chip bad">Anulado</span>');
    else if (e.estado === 'recibido') c.push(e.recibido_como === 'diferencias' ? '<span class="chip warn">Recibido con diferencias</span>' : '<span class="chip ok">Recibido</span>');
    else c.push(demorado(e) ? '<span class="chip bad">Demorado</span>' : '<span class="chip">En camino</span>');
    if (e.urgente && e.estado === 'en_camino') c.push('<span class="chip x5">Urgente</span>');
    const n = e.estado === 'en_camino' ? faltan(e).length : 0; if (n) c.push(`<span class="chip warn">${n === 1 ? 'Falta 1 dato' : 'Faltan ' + n + ' datos'}</span>`);
    if (e.archivos.length) c.push(`<span class="chip">${e.archivos.length === 1 ? '1 archivo' : e.archivos.length + ' archivos'}</span>`);
    return c.join('');
  }
  const como = (e) => [MEDIOS[e.medio], e.transporte, e.guia && 'guía ' + e.guia].filter(Boolean).join(' · ');

  /* ── Lista ── */
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function pintarContador() {
    const l = lista(), n = l ? l.filter(e => e.estado === 'en_camino' && deEmpresa(e)).length : 0;
    $('env-n').textContent = n || ''; $('env-n').hidden = !n;
  }
  function pintarLista() {
    pintarContador();
    const l = lista(); if (!$('t-env')) return;
    if (!l) { $('envs').innerHTML = `<div class="empty">${ctx.datos() ? 'Falta publicar el Code.gs nuevo (v2.40) en Apps Script para usar los envíos.' : 'No se pudo traer la lista. Tocá ↻ para reintentar.'}</div>`; return; }
    const q = norm($('env-buscar').value).trim();
    const ver = l.filter(e => {
      if (!deEmpresa(e)) return false;
      if (filtro === 'anulados') { if (e.estado !== 'anulado') return false; } else if (e.estado === 'anulado') return false;
      if (filtro === 'camino' && e.estado !== 'en_camino') return false;
      if (filtro === 'recibidos' && e.estado !== 'recibido') return false;
      if (filtro === 'faltan' && !(e.estado === 'en_camino' && faltan(e).length)) return false;
      return !q || norm([e.contenido, e.referencia, e.remitente, e.destinatario, e.transporte, e.guia, e.origen, e.destino].join(' ')).includes(q);
    });
    if (filtro === 'camino') ver.sort((a, b) => (b.urgente - a.urgente) || (demorado(b) - demorado(a)) || b.id.localeCompare(a.id));
    const vacio = l.some(e => e.estado !== 'anulado' && deEmpresa(e)) ? (filtro === 'camino' && !q ? 'No hay envíos en camino.' : 'No hay envíos con ese filtro.') : 'Todavía no hay envíos cargados.' + (edita() ? '<br>Tocá <b>+ Envío</b> para informar el primero.' : '');
    $('envs').innerHTML = ver.length ? ver.map(e => `<button class="op${e.estado === 'anulado' ? ' anulada' : ''}" data-id="${esc(e.id)}" style="--emp:${e.estado === 'recibido' ? 'var(--ok)' : e.urgente ? 'var(--x5)' : 'var(--dom-strong)'}">
      <div class="r1"><b>${esc(e.origen)} → ${esc(e.destino)}</b><span class="f">${esc(X5.fechaCorta(e.fecha_envio) || 'sin fecha')}</span></div>
      <div class="v env-cont">${esc(e.contenido || 'No se informó qué contiene')}</div>
      <div class="v">${esc([e.destinatario && 'A nombre de ' + e.destinatario, como(e)].filter(Boolean).join(' · '))}</div>
      <div class="chips">${chips(e)}</div></button>`).join('') : `<div class="empty">${vacio}</div>`;
  }

  /* ── Archivos ── */
  const aBase64 = (blob) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => mal(new Error('archivo_invalido')); r.readAsDataURL(blob); });
  async function preparar(f) { // las fotos se achican para que suban rápido con poca señal
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) return f;
    try { return (await X5.comprimir(f, 2200, 0.82)).blob; } catch (e) { throw new Error('archivo_invalido'); }
  }
  // Sube de a uno y devuelve los que no se pudieron subir
  async function subir(id, items) {
    const mal = []; let error = null;
    for (let i = 0; i < items.length; i++) {
      const t = X5.toast(`Subiendo ${items.length > 1 ? (i + 1) + ' de ' + items.length : 'el archivo'}…`, '', 150000);
      try {
        const blob = await preparar(items[i].file); if (blob.size > 20 * 1048576) throw new Error('muy_grande');
        await pedir({ action: 'gestoria_envio_archivo', id, tipo: items[i].tipo, nombre: items[i].file.name, datos: await aBase64(blob) }, 150000);
      } catch (e) { if (e.message === 'sesion_vencida') { t.remove(); return items; } mal.push(items[i]); error = e; } finally { t.remove(); }
    }
    if (mal.length) X5.toast(`No se ${mal.length === 1 ? 'subió' : 'subieron'}: ${mal.map(x => x.file.name).join(', ')}. ${ERR[error.message] || ''}`, 'bad', 7000);
    else if (items.length) X5.toast(items.length === 1 ? 'Archivo guardado ✓' : 'Archivos guardados ✓', 'ok');
    return mal;
  }
  async function traer(e, a) {
    let r; try { r = await post({ action: 'gestoria_envio_ver', id: e.id, archivo: a.id }, 90000); } catch (x) { r = { ok: false, error: x.message }; }
    if (!r.ok) r.mensaje = r.error === 'sesion_vencida' ? 'Tu sesión venció: volvé a ingresar al Hub.' : r.error === 'no_encontrado' ? 'El archivo ya no está en Drive.' : r.error === 'demora' ? 'Tardó demasiado. Probá con mejor señal.' : ERR[r.error] || 'No se pudo abrir el archivo.';
    return r;
  }
  async function descargar(e, a, b) {
    b.disabled = true; const t = X5.toast('Descargando…', '', 90000), r = await traer(e, a); t.remove(); b.disabled = false;
    if (!r.ok) return X5.toast(r.mensaje, 'bad', 4500);
    await X5.guardarArchivo(new Blob([Uint8Array.from(atob(r.pdf), c => c.charCodeAt(0))], { type: r.mime }), r.nombre);
    X5.toast('Archivo descargado ✓', 'ok');
  }

  /* ── Formulario ── */
  const cabecera = (t) => `<div class="form-h"><button type="button" class="x5-back" data-volver aria-label="Volver"><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button><h2>${t}</h2></div>`;
  const campo = (id, label, valor, attr, hint) => `<div class="field"><label for="n-${id}">${label}</label><input id="n-${id}" value="${esc(valor || '')}" ${attr || ''}>${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
  const seg = (name, ops, v) => `<div class="seg" data-seg="${name}">${ops.map(([val, t]) => `<button type="button" data-v="${val}" class="${v === val ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  function abrirForm(e) {
    if (!edita() || !lista()) return;
    const nuevo = !e, suc = ctx.sucursales(), casa = 'Casa central';
    e = e || { sentido: 'recibimos', origen: casa, destino: suc[0], medio: 'encomienda', urgente: false, fecha_envio: '', archivos: [], empresa: ctx.empresa() };
    const st = { sentido: e.sentido, medio: e.medio, empresa: e.empresa || '' }, cola = []; enForm = true;
    const refs = [...new Set(((ctx.datos() || {}).operaciones || []).filter(o => !o.anulada).map(o => [String(o.titular).toUpperCase(), o.dominio && o.dominio.toUpperCase()].filter(Boolean).join(' · ')))].slice(0, 300);
    $('v-envio').innerHTML = `${cabecera(nuevo ? 'Informar envío' : 'Editar envío')}
      <form id="env-frm" autocomplete="off" onsubmit="return false">
        <div class="card"><div class="card-title"><span><span class="dot"></span>Recorrido</span></div>
          ${ctx.seguimiento() ? `<div class="field"><label>Empresa</label>${seg('empresa', [['x5', 'Plan X5'], ['motorplan', 'MotorPlan'], ['ambas', 'Ambas']], st.empresa)}</div>` : ''}
          <div class="field">${seg('sentido', [['recibimos', 'Llega a la agencia'], ['enviamos', 'Sale de la agencia']], st.sentido)}</div>
          <div class="grid2">${campo('origen', 'Sale de', e.origen, 'list="env-lugares"')}${campo('destino', 'Va a', e.destino, 'list="env-lugares"')}</div>
          <datalist id="env-lugares">${[casa].concat(suc).map(s => `<option value="${esc(s)}">`).join('')}</datalist>
          <label class="chk"><input type="checkbox" id="n-urgente" ${e.urgente ? 'checked' : ''}>Es urgente</label></div>
        <div class="card"><div class="card-title"><span><span class="dot"></span>Qué va y para quién</span></div>
          <div class="field"><label for="n-contenido">Qué contiene</label><textarea id="n-contenido" placeholder="Ej.: título, cédula y formulario 08 firmado">${esc(e.contenido || '')}</textarea></div>
          ${campo('referencia', 'Cliente o dominio', e.referencia, 'list="env-refs"', 'Opcional. Para encontrarlo después.')}
          <datalist id="env-refs">${refs.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
          <div class="grid2">${campo('remitente', 'Quién lo manda', e.remitente, 'autocapitalize="words"')}${campo('destinatario', 'A nombre de quién', e.destinatario, 'autocapitalize="words"')}</div></div>
        <div class="card"><div class="card-title"><span><span class="dot"></span>Cómo va</span></div>
          <div class="field">${seg('medio', [['encomienda', 'Encomienda'], ['mano', 'En mano'], ['digital', 'Digital']], st.medio)}</div>
          <div class="grid2" data-fisico>${campo('transporte', '<span id="n-t-lbl"></span>', e.transporte)}<div data-guia>${campo('guia', 'N.º de guía', e.guia, 'autocapitalize="characters"')}</div></div>
          <div class="grid2">${campo('fecha_envio', 'Fecha de envío', e.fecha_envio, 'type="date"')}<div data-fisico>${campo('fecha_estimada', 'Llega (estimado)', e.fecha_estimada, 'type="date"')}</div></div>
          ${nuevo ? `<div class="env-adj"><label class="btn btn-ghost" data-guia>Adjuntar guía<input type="file" data-tipo="guia" accept="application/pdf,image/*" multiple hidden></label>
            <label class="btn btn-ghost">Adjuntar documentación<input type="file" data-tipo="documentacion" accept="application/pdf,image/*" multiple hidden></label></div>
            <div class="env-arch" id="env-cola"></div><span class="hint">PDF o foto, hasta 20 MB cada uno.</span>` : ''}</div>
        <div class="card"><div class="card-title"><span><span class="dot"></span>Notas</span></div><textarea id="n-notas" aria-label="Notas">${esc(e.notas || '')}</textarea></div>
        <p class="hint" id="env-ayuda"></p>
        <div class="guardar"><button type="button" class="btn btn-ghost" data-volver style="flex:0 0 auto;width:auto">Cancelar</button><button type="button" class="btn" id="env-ok">${nuevo ? 'Informar envío' : 'Guardar cambios'}</button></div>
      </form>`;
    const f = $('env-frm'), V = (k) => $('n-' + k).value.trim();
    const sync = () => {
      f.querySelectorAll('[data-fisico]').forEach(x => { x.hidden = st.medio === 'digital'; });
      f.querySelectorAll('[data-guia]').forEach(x => { x.hidden = st.medio !== 'encomienda'; });
      $('n-t-lbl').textContent = st.medio === 'mano' ? 'Quién lo lleva' : 'Transporte';
      $('env-ayuda').textContent = st.sentido === 'recibimos' ? 'Si no sabés algún dato, dejalo vacío: el envío queda marcado con lo que falta averiguar.' : '';
    };
    const pintarCola = () => { if ($('env-cola')) $('env-cola').innerHTML = cola.map((x, i) => `<div class="a"><div><b>${esc(x.file.name)}</b><span>${TIPOS[x.tipo]}</span></div><button type="button" class="btn btn-ghost btn-sm" data-sacar="${i}">Sacar</button></div>`).join(''); };
    f.onclick = (ev) => {
      const s = ev.target.closest('[data-seg] button'), q = ev.target.closest('[data-sacar]');
      if (q) { cola.splice(+q.dataset.sacar, 1); return pintarCola(); }
      if (!s) return;
      const k = s.parentNode.dataset.seg; if (st[k] === s.dataset.v) return;
      st[k] = s.dataset.v; s.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === s));
      if (k === 'sentido') { const o = $('n-origen').value; $('n-origen').value = $('n-destino').value; $('n-destino').value = o; if (st.sentido === 'enviamos') { if (!V('remitente')) $('n-remitente').value = user.nombre; if (!V('fecha_envio')) $('n-fecha_envio').value = X5.hoyISO(); } else if (V('remitente') === user.nombre) $('n-remitente').value = ''; }
      sync();
    };
    f.querySelectorAll('input[type=file]').forEach(i => { i.onchange = () => { [...i.files].forEach(file => cola.push({ file, tipo: i.dataset.tipo })); i.value = ''; pintarCola(); }; });
    $('v-envio').querySelectorAll('[data-volver]').forEach(b => { b.onclick = () => { enForm = false; if (nuevo) cerrar(); else pintarDetalle(); }; });
    $('env-ok').onclick = async (ev) => {
      const envio = { id: e.id || '', sentido: st.sentido, medio: st.medio, empresa: st.empresa, urgente: $('n-urgente').checked };
      ['origen', 'destino', 'contenido', 'referencia', 'remitente', 'destinatario', 'transporte', 'guia', 'fecha_envio', 'fecha_estimada', 'notas'].forEach(k => { envio[k] = V(k); });
      if (ctx.seguimiento() && !st.empresa) { X5.toast(ERR.empresa_invalida, 'bad', 4000); return f.querySelector('[data-seg="empresa"] button').focus(); }
      if (!st.empresa) delete envio.empresa;
      const pide = ['origen', 'destino'].concat(st.sentido === 'enviamos' ? ['contenido', 'remitente', 'destinatario', 'fecha_envio'] : []).find(k => !envio[k]);
      if (pide) { X5.toast(['origen', 'destino'].includes(pide) ? ERR.falta_lugar : ERR.envio_incompleto, 'bad', 4500); return $('n-' + pide).focus(); }
      const subirAhora = cola.filter(x => x.tipo !== 'guia' || st.medio === 'encomienda');
      const b = ev.currentTarget, txt = b.textContent; b.disabled = true; b.textContent = 'Guardando…';
      try { await pedir({ action: 'gestoria_envio_guardar', envio, adjuntos: subirAhora.map(x => x.tipo) }); }
      catch (x) { b.disabled = false; b.textContent = txt; return x.message === 'sesion_vencida' ? 0 : aviso(x); }
      enForm = false; X5.toast(nuevo ? 'Envío informado ✓' : 'Guardado ✓', 'ok'); pintarDetalle();
      if (subirAhora.length) { await subir(actual.id, subirAhora); if (actual && !enForm) pintarDetalle(); }
    };
    sync(); vista('v-envio');
  }

  /* ── Detalle ── */
  function mensajeWsp(e) {
    const f = e.estado === 'en_camino' ? faltan(e) : [], l = [`Envío de documentación${e.urgente ? ' URGENTE' : ''}: ${e.origen} → ${e.destino}`];
    [['Contiene', e.contenido], ['Lo mandó', e.remitente], ['A nombre de', e.destinatario], ['Va por', como(e)], ['Salió', X5.fechaLarga(e.fecha_envio)], ['Llega', X5.fechaLarga(e.fecha_estimada)]].forEach(([k, v]) => { if (v) l.push(`${k}: ${v}`); });
    if (f.length) l.push('', `Nos falta saber: ${f.join(', ')}. ¿Nos pasás esos datos?`);
    if (e.estado === 'recibido') l.push('', `Recibido el ${X5.fechaLarga(e.recibido_fecha)} por ${e.recibido_por}${e.recibido_como === 'diferencias' ? ', con diferencias: ' + e.recibido_nota : ', completo'}.`);
    return l.join('\n');
  }
  function pintarDetalle() {
    const e = actual; if (!e) return;
    const ro = !edita() || e.estado === 'anulado', f = e.estado === 'en_camino' ? faltan(e) : [], fecha = X5.fechaLarga;
    const filas = [['Empresa', EMPRESAS[e.empresa]], ['Contiene', e.contenido], ['Cliente', e.referencia], ['Lo manda', e.remitente], ['A nombre de', e.destinatario], ['Cómo va', como(e)], ['Salió', fecha(e.fecha_envio)], ['Llega', fecha(e.fecha_estimada)], ['Notas', e.notas], ['Informó', `${e.creado_por} · ${fecha(e.creado.split(' ')[0])} ${e.creado.split(' ')[1] || ''}`]].filter(x => x[1]);
    $('v-envio').innerHTML = `${cabecera(esc(e.origen) + ' → ' + esc(e.destino))}
      <div class="det env-det"><div>
        <div class="chips env-chips">${chips(e)}</div>
        ${e.estado === 'anulado' ? `<div class="card"><b>Anulado por ${esc(e.anulado_por)}</b><div class="muted">${esc(e.anulado_motivo)}</div></div>` : ''}
        ${f.length ? `<div class="legajo-falta">Falta saber: ${esc(f.join(', '))}.</div>` : ''}
        <div class="card resumen"><div class="card-title"><span><span class="dot"></span>Datos del envío</span>${ro ? '' : '<button class="btn btn-ghost btn-sm" id="e-editar">Editar</button>'}</div><dl>${filas.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
        ${e.estado === 'anulado' ? '' : `<a class="btn btn-ghost env-wsp" href="https://wa.me/?text=${encodeURIComponent(mensajeWsp(e))}" target="_blank" rel="noopener">${f.length ? 'Pedir los datos por WhatsApp' : 'Avisar por WhatsApp'}</a>`}
      </div><div>
        <div class="card"><div class="card-title"><span><span class="dot"></span>Guía y documentación</span></div>
          <div class="env-arch">${e.archivos.map(a => `<div class="a"><div><b>${TIPOS[a.tipo] || 'Archivo'}</b><span>${esc(a.nombre.split(' - ').slice(3).join(' - ') || a.nombre)} · ${a.kb > 1023 ? (a.kb / 1024).toFixed(1).replace('.', ',') + ' MB' : a.kb + ' KB'}</span></div>
            <div class="bt"><button class="btn btn-ghost btn-sm" data-ver="${esc(a.id)}">Abrir</button>${edita() ? `<button class="btn btn-ghost btn-sm" data-bajar="${esc(a.id)}">Descargar</button>` : ''}${ro ? '' : `<button class="btn btn-ghost btn-sm" data-quitar="${esc(a.id)}">Quitar</button>`}</div></div>`).join('') || '<div class="muted env-nada">Sin archivos adjuntos.</div>'}</div>
          ${ro ? '' : `<div class="env-adj">${e.medio === 'encomienda' ? '<label class="btn btn-ghost">Adjuntar guía<input type="file" data-tipo="guia" accept="application/pdf,image/*" multiple hidden></label>' : ''}<label class="btn btn-ghost">Adjuntar documentación<input type="file" data-tipo="documentacion" accept="application/pdf,image/*" multiple hidden></label></div>`}</div>
        <div class="card"><div class="card-title"><span><span class="dot"></span>Recepción</span></div>
          ${e.estado === 'recibido' ? `<div class="${e.recibido_como === 'diferencias' ? 'legajo-falta' : 'legajo-ok'}"><div><b>${e.recibido_como === 'diferencias' ? 'Recibido con diferencias' : 'Recibido completo'}</b><br>${esc(e.recibido_por)} · ${esc(fecha(e.recibido_fecha))}${e.recibido_nota ? '<br>' + esc(e.recibido_nota) : ''}</div></div>` : '<div class="muted env-nada">Todavía no se confirmó la recepción.</div>'}
          ${ro ? '' : `<button class="btn ${e.estado === 'recibido' ? 'btn-ghost' : ''}" id="e-recibir" style="margin-top:10px">${e.estado === 'recibido' ? 'Corregir la recepción' : 'Confirmar recepción'}</button>`}</div>
        ${ro ? '' : '<button class="btn btn-danger" id="e-anular" style="margin-top:14px">Anular envío</button>'}
      </div></div>`;
    const v = $('v-envio'), arch = (id) => e.archivos.find(a => a.id === id);
    v.querySelector('[data-volver]').onclick = cerrar;
    if ($('e-editar')) $('e-editar').onclick = () => abrirForm(e);
    if ($('e-recibir')) $('e-recibir').onclick = () => recibir(e);
    if ($('e-anular')) $('e-anular').onclick = () => anular(e);
    v.querySelectorAll('[data-ver]').forEach(b => { b.onclick = () => { const a = arch(b.dataset.ver); X5Visor.abrir((TIPOS[a.tipo] || 'Archivo') + ' · ' + e.origen + ' → ' + e.destino, () => traer(e, a)); }; });
    v.querySelectorAll('[data-bajar]').forEach(b => { b.onclick = () => descargar(e, arch(b.dataset.bajar), b); });
    v.querySelectorAll('[data-quitar]').forEach(b => { b.onclick = async () => {
      if (!confirm('¿Quitar este archivo del envío? Queda 30 días en la papelera de Drive.')) return;
      b.disabled = true; try { await pedir({ action: 'gestoria_envio_quitar', id: e.id, archivo: b.dataset.quitar }); pintarDetalle(); } catch (x) { b.disabled = false; aviso(x); }
    }; });
    v.querySelectorAll('input[type=file]').forEach(i => { i.onchange = async () => { const items = [...i.files].map(file => ({ file, tipo: i.dataset.tipo })); i.value = ''; if (!items.length) return; await subir(e.id, items); if (actual && actual.id === e.id && !enForm) pintarDetalle(); }; });
    vista('v-envio');
  }
  function recibir(e) {
    const d = $('dlg'), dif = e.recibido_como === 'diferencias'; let foto = null;
    d.innerHTML = `<div class="card-title"><span>Confirmar recepción</span></div>
      ${campo('r-quien', 'Quién lo recibió', e.recibido_por || user.nombre)}${campo('r-fecha', 'Fecha', e.recibido_fecha || X5.hoyISO(), 'type="date"')}
      <div class="field">${seg('como', [['completo', 'Llegó completo'], ['diferencias', 'Con diferencias']], dif ? 'diferencias' : 'completo')}</div>
      <div class="field"><label for="n-r-nota">Observación</label><textarea id="n-r-nota" placeholder="Si faltó algo, escribí qué">${esc(e.recibido_nota || '')}</textarea></div>
      <label class="btn btn-ghost" style="margin-bottom:12px"><span id="r-foto-t">Sumar foto de lo recibido</span><input type="file" accept="image/*,application/pdf" id="r-foto" hidden></label>
      <div class="row"><button class="btn btn-ghost" id="r-no">Cancelar</button><button class="btn" id="r-si">Confirmar</button></div>`;
    let sel = dif ? 'diferencias' : 'completo';
    d.querySelector('[data-seg]').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; sel = b.dataset.v; d.querySelectorAll('[data-seg] button').forEach(x => x.classList.toggle('on', x === b)); };
    $('r-foto').onchange = (ev) => { foto = ev.target.files[0] || null; $('r-foto-t').textContent = foto ? 'Foto elegida ✓' : 'Sumar foto de lo recibido'; };
    $('r-no').onclick = () => d.close();
    $('r-si').onclick = async (ev) => {
      const b = ev.currentTarget, quien = $('n-r-quien').value.trim(), nota = $('n-r-nota').value.trim();
      if (!quien) { X5.toast(ERR.falta_receptor, 'bad'); return $('n-r-quien').focus(); }
      if (sel === 'diferencias' && !nota) { X5.toast(ERR.falta_diferencia, 'bad'); return $('n-r-nota').focus(); }
      b.disabled = true;
      try { await pedir({ action: 'gestoria_envio_recibir', id: e.id, quien, fecha: $('n-r-fecha').value, como: sel, nota }); } catch (x) { b.disabled = false; return aviso(x); }
      d.close(); X5.toast('Recepción confirmada ✓', 'ok'); pintarDetalle();
      if (foto) { await subir(e.id, [{ file: foto, tipo: 'recepcion' }]); if (actual && actual.id === e.id && !enForm) pintarDetalle(); }
    };
    d.showModal();
  }
  function anular(e) {
    const d = $('dlg');
    d.innerHTML = `<div class="card-title"><span>Anular envío</span></div><p class="muted" style="font-size:.86rem;margin-top:0">Queda en el filtro Anulados, con tu nombre y el motivo. No se borra.</p>${campo('a-mot', 'Motivo', '', 'placeholder="Ej.: cargado dos veces"')}
      <div class="row"><button class="btn btn-ghost" id="a-no">Cancelar</button><button class="btn btn-danger" id="a-si">Anular</button></div>`;
    $('a-no').onclick = () => d.close();
    $('a-si').onclick = async (ev) => {
      const b = ev.currentTarget, motivo = $('n-a-mot').value.trim(); if (!motivo) return $('n-a-mot').focus();
      b.disabled = true; try { await pedir({ action: 'gestoria_envio_anular', id: e.id, motivo }); d.close(); X5.toast('Envío anulado', 'ok'); pintarDetalle(); } catch (x) { b.disabled = false; aviso(x); }
    };
    d.showModal();
  }
  function cerrar() { actual = null; enForm = false; vista('v-lista'); ctx.pintarLista(); }

  /* ── Avisos por Telegram (el rol Gestoría no entra al CRM, así que los activa acá) ── */
  async function telegram(b) {
    b.disabled = true;
    try {
      const r = await pedir({ action: 'gestoria_telegram' });
      X5.toast(r.vinculado ? 'Ya tenés los avisos activos. Se abre el bot.' : 'Tocá «Iniciar» en Telegram para activar los avisos.', 'ok', 4500); window.open(r.url, '_blank', 'noopener');
    } catch (e) { if (e.message !== 'sesion_vencida') X5.toast(e.message === 'telegram_no_configurado' ? 'Los avisos por Telegram todavía no están configurados.' : ERR[e.message] || 'No se pudo abrir Telegram.', 'bad', 4500); } finally { b.disabled = false; }
  }

  $('env-filtro').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; filtro = b.dataset.f; document.querySelectorAll('#env-filtro button').forEach(x => x.classList.toggle('on', x === b)); pintarLista(); };
  $('env-buscar').oninput = pintarLista;
  $('env-tg').onclick = (ev) => telegram(ev.currentTarget);
  $('nuevo-env').onclick = () => abrirForm(null);
  const abrir = (id) => { const e = (lista() || []).find(x => x.id === id); if (e) { actual = e; pintarDetalle(); } return !!e; };
  $('envs').onclick = (ev) => { const b = ev.target.closest('.op'); if (b) abrir(b.dataset.id); };

  return {
    pintarLista, pintarContador, abrir, disponible: () => !!lista(),
    // Después de actualizar: repinta el detalle abierto (el formulario no se toca, para no perder lo escrito)
    refrescar() { if (actual && !enForm && !$('dlg').open) { const e = (lista() || []).find(x => x.id === actual.id); if (e) { actual = e; pintarDetalle(); } } }
  };
};
