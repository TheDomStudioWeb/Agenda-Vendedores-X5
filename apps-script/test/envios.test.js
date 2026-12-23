// Pruebas de envío y recepción de documentación (node apps-script/test/envios.test.js)
const assert = require('assert'), { crear } = require('./mock');
const personal = [['Gerente Uno', 'Gerente Comercial', 'Activo', '', 'x', '111'], ['Gestora Laura', 'Gestoría', 'Activo', 'Gerente Uno', 'x', '222'], ['Sup Uno', 'Supervisor', 'Activo', '', 'x', '333'],
  ['Jefe Ana', 'Jefe de Ventas', 'Activo', 'Gerente Uno', 'x', '444']];
let ok = 0, fail = 0;
const T = (n, f) => { try { f(); ok++; console.log('  ✓ ' + n); } catch (e) { fail++; console.log('  ✗ ' + n + '\n    ' + (e.stack || e).split('\n').slice(0, 4).join('\n    ')); } };
const tok = (m, n) => m.post({ action: 'login', nombre: n, clave: 'x' }).token;
const E = { sentido: 'recibimos', urgente: true, origen: 'Casa central', destino: 'Mendoza', contenido: 'Título y cédula\nAB123CD', remitente: 'Marta', destinatario: 'Laura', medio: 'encomienda', transporte: 'Andreani', guia: '00012345678901234567', fecha_envio: '2026-10-24', fecha_estimada: '2026-10-27' };
const b64 = (...b) => Buffer.from(b).toString('base64'), PDF = Buffer.from('%PDF-1.4 guía').toString('base64'), JPG = b64(0xFF, 0xD8, 0xFF, 0xE0, 1, 2);
const alta = (m, t, x, mas) => m.post(Object.assign({ action: 'gestoria_envio_guardar', token: t, envio: Object.assign({}, E, x) }, mas));

T('se carga, conserva la guía con ceros y sale en gestoria_datos', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'), r = alta(m, t); assert(r.ok, JSON.stringify(r));
  const e = m.post({ action: 'gestoria_datos', token: tok(m, 'Sup Uno') }).envios[0];
  assert.strictEqual(e.guia, '00012345678901234567'); assert.strictEqual(e.estado, 'en_camino'); assert.strictEqual(e.urgente, true); assert.strictEqual(e.creado_por, 'Gestora Laura'); assert.strictEqual(e.contenido, 'Título y cédula\nAB123CD');
});
T('avisa por Telegram a Gerencia y Gestoría, menos a quien lo cargó', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'); m.enviados.length = 0; alta(m, t);
  assert.deepStrictEqual(m.enviados.map(x => x.chat_id), ['111']); assert(/URGENTE/.test(m.enviados[0].text) && /Andreani/.test(m.enviados[0].text) && !/Falta saber/.test(m.enviados[0].text));
  assert(/gestoria\.html\?envio=E\d+/.test(m.enviados[0].reply_markup.inline_keyboard[0][0].url));
});
T('lo que nos mandan se carga aunque no se sepa nada, y el aviso dice qué falta', () => {
  const m = crear(personal), t = tok(m, 'Gerente Uno'); m.enviados.length = 0;
  const vacio = { contenido: '', remitente: '', destinatario: '', transporte: '', guia: '', fecha_envio: '', fecha_estimada: '' };
  assert(alta(m, t, vacio).ok); assert(/Falta saber: qué contiene, quién lo mandó, a nombre de quién, cuándo salió, quién lo trae, la guía/.test(m.enviados[0].text));
  assert.strictEqual(alta(m, t, Object.assign({ sentido: 'enviamos' }, vacio)).error, 'envio_incompleto');
  assert.strictEqual(alta(m, t, { origen: '' }).error, 'falta_lugar'); assert.strictEqual(alta(m, t, { medio: 'paloma' }).error, 'faltan_datos'); assert.strictEqual(alta(m, t, { fecha_envio: '24/10' }).error, 'falta_fecha');
  m.enviados.length = 0; alta(m, t, { guia: '' }, { adjuntos: ['guia'] }); assert(!/Falta saber/.test(m.enviados[0].text), 'la foto de la guía viene en camino');
});
T('la empresa del envío se guarda y sale en el aviso; sin ese dato (envíos anteriores) es Plan X5', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'); m.enviados.length = 0; const e = alta(m, t, { empresa: 'motorplan' }).envio;
  assert.strictEqual(e.empresa, 'motorplan'); assert(/MotorPlan/.test(m.enviados[0].text)); assert.strictEqual(alta(m, t, { empresa: '' }).error, 'empresa_invalida'); alta(m, t);
  const h = m.libro.GestoriaEnvios.filas; h[2][h[0].indexOf('empresa')] = ''; assert.strictEqual(m.post({ action: 'gestoria_datos', token: t }).envios.find(x => x.id !== e.id).empresa, 'x5'); assert.strictEqual(alta(m, t, { empresa: 'otra' }).error, 'empresa_invalida');
  assert.strictEqual(alta(m, t, { id: e.id }).envio.empresa, 'motorplan', 'una pantalla vieja no la borra');
});
T('editar no duplica ni vuelve a avisar', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'), id = alta(m, t).envio.id; m.enviados.length = 0;
  assert(alta(m, t, { id, destinatario: 'Pedro' }).ok); const l = m.post({ action: 'gestoria_datos', token: t }).envios;
  assert.strictEqual(l.length, 1); assert.strictEqual(l[0].destinatario, 'Pedro'); assert.strictEqual(m.enviados.length, 0);
  assert.strictEqual(alta(m, t, { id: 'E9' }).error, 'no_encontrado');
});
T('adjunta PDF y foto en Drive / Envíos / mes, los abre y los quita', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'), id = alta(m, t).envio.id, sube = (datos, tipo) => m.post({ action: 'gestoria_envio_archivo', token: t, id, tipo: tipo || 'guia', nombre: 'foto:1.jpeg', datos });
  assert(sube(PDF).ok); const r = sube(JPG, 'documentacion'); assert(r.ok, JSON.stringify(r));
  assert.strictEqual(r.envio.archivos.length, 2); assert.strictEqual(r.envio.archivos[1].nombre, '2026-10-24 - Casa central a Mendoza - Documentación - foto 1.jpg');
  const a = r.envio.archivos[1], v = m.post({ action: 'gestoria_envio_ver', token: t, id, archivo: a.id }); assert(v.ok && v.descarga && v.mime === 'image/jpeg' && v.pdf === JPG);
  const s = m.post({ action: 'gestoria_envio_ver', token: tok(m, 'Sup Uno'), id, archivo: a.id }); assert(s.ok && !s.descarga);
  assert.strictEqual(m.post({ action: 'gestoria_envio_ver', token: t, id, archivo: 'arch00000000000000000099' }).error, 'no_encontrado');
  assert.strictEqual(sube(Buffer.from('<script>').toString('base64')).error, 'archivo_invalido'); assert.strictEqual(sube(PDF, 'toString').error, 'faltan_datos');
  assert.strictEqual(m.post({ action: 'gestoria_envio_quitar', token: t, id, archivo: a.id }).envio.archivos.length, 1);
  assert.strictEqual(m.post({ action: 'gestoria_datos', token: t }).envios[0].archivos.length, 1);
});
T('recepción: pide quién recibió y el detalle si hubo diferencias; avisa', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'), id = alta(m, t).envio.id, rec = (x) => m.post(Object.assign({ action: 'gestoria_envio_recibir', token: t, id, quien: 'Laura', fecha: '2026-10-26' }, x));
  assert.strictEqual(rec({ quien: '' }).error, 'falta_receptor'); assert.strictEqual(rec({ como: 'diferencias' }).error, 'falta_diferencia'); m.enviados.length = 0;
  const r = rec({ como: 'diferencias', nota: 'Falta la cédula' }); assert(r.ok && r.envio.estado === 'recibido'); assert(/con diferencias/.test(m.enviados[0].text) && /Falta la cédula/.test(m.enviados[0].text));
});
T('anular pide motivo y bloquea cambios', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'), id = alta(m, t).envio.id;
  assert.strictEqual(m.post({ action: 'gestoria_envio_anular', token: t, id }).error, 'falta_motivo'); assert(m.post({ action: 'gestoria_envio_anular', token: t, id, motivo: 'Repetido' }).ok);
  assert.strictEqual(alta(m, t, { id }).error, 'anulada'); assert.strictEqual(m.post({ action: 'gestoria_envio_archivo', token: t, id, tipo: 'guia', datos: PDF }).error, 'anulada');
});
T('permisos: supervisión solo mira; jefes no entran; Gestoría puede activar Telegram', () => {
  const m = crear(personal); alta(m, tok(m, 'Gerente Uno'));
  assert.strictEqual(alta(m, tok(m, 'Sup Uno')).error, 'sin_permiso'); assert.strictEqual(alta(m, tok(m, 'Jefe Ana')).error, 'sin_permiso');
  assert.strictEqual(m.post({ action: 'gestoria_envio_ver', token: tok(m, 'Jefe Ana'), id: 'E1' }).error, 'sin_permiso');
  m.props.TELEGRAM_BOT = 'bot'; const r = m.post({ action: 'gestoria_telegram', token: tok(m, 'Gestora Laura') }); assert(r.ok && /t\.me\/bot/.test(r.url));
});
T('un texto que empieza con = no queda como fórmula', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'), e = alta(m, t, { transporte: '=1+1' }).envio; assert.strictEqual(e.transporte, '=1+1');
  assert.strictEqual(m.libro.GestoriaEnvios.filas[1][m.libro.GestoriaEnvios.filas[0].indexOf('transporte')], "'=1+1");
});
console.log(`\n${ok} bien, ${fail} con error`); process.exit(fail ? 1 : 0);
