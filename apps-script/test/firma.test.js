// Pruebas de Firma DOM (node apps-script/test/firma.test.js)
const assert = require('assert'), crypto = require('crypto'), { crear } = require('./mock');
const personal = [['Gerente Uno', 'Gerente Comercial', 'Activo', '', 'x', ''], ['Gestora Laura', 'Gestoría', 'Activo', 'Gerente Uno', 'x', ''], ['Sup Uno', 'Supervisor', 'Activo', '', 'x', ''], ['Vendedor Carlos', 'Asesor', 'Activo', 'Gerente Uno', 'x', '']];
let ok = 0, fail = 0;
const T = (n, f) => { try { f(); ok++; console.log('  ✓ ' + n); } catch (e) { fail++; console.log('  ✗ ' + n + '\n    ' + (e.stack || e).split('\n').slice(0, 4).join('\n    ')); } };
const tok = (m, n) => m.post({ action: 'login', nombre: n, clave: 'x' }).token;
const OP = { tipo: 'entrega', empresa: 'x5', sucursal: 'Mendoza', fecha: '2026-12-15', titular: 'Pérez Juan Carlos', dni: '30111222', marca: 'Fiat', modelo: 'Cronos' };
const jpg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), crypto.randomBytes(3000)]).toString('base64');
const fotos = { dni_frente: jpg, dni_dorso: jpg, selfie: jpg, selfie_mov: jpg };
const pdfBytes = Buffer.concat([Buffer.from('%PDF-1.7\n'), crypto.randomBytes(5000)]), pdf = pdfBytes.toString('base64');
const sha = crypto.createHash('sha256').update(pdfBytes).digest('hex');
const preparar = () => { const m = crear(personal), t = tok(m, 'Gestora Laura'); const id = m.post({ action: 'gestoria_guardar', token: t, op: OP }).operacion.id; return { m, t, id }; };
const cerrar = (x, extra) => x.m.post(Object.assign({ action: 'gestoria_firma_cerrar', token: x.t, id: x.id, fid: x.fid, consentimiento: true, firmantes: [{ rol: 'titular', nombre: OP.titular, dni: OP.dni }], evidencias: [fotos], pdf, documentos: ['Formulario de entrega'], dispositivo: 'Android Chrome', ubicacion: { lat: -32.89, lng: -68.84, precision: 12 } }, extra));

T('iniciar da un código de firma con formato FD-AAAAMMDD-XXXXXX', () => {
  const x = preparar(), r = x.m.post({ action: 'gestoria_firma_iniciar', token: x.t, id: x.id });
  assert(r.ok, JSON.stringify(r)); assert(/^FD-\d{8}-[A-Z0-9]{6}$/.test(r.fid), r.fid); assert(r.verificar.endsWith('?id=' + r.fid));
});
T('código por mail: se manda, el incorrecto se rechaza y el correcto cierra con huella, legajo, respaldos y copia al cliente', () => {
  const x = preparar(); x.fid = x.m.post({ action: 'gestoria_firma_iniciar', token: x.t, id: x.id }).fid;
  assert.strictEqual(x.m.post({ action: 'gestoria_firma_codigo', token: x.t, fid: x.fid, email: 'no-es-mail' }).error, 'email_invalido');
  const e = x.m.post({ action: 'gestoria_firma_codigo', token: x.t, fid: x.fid, email: 'Juan@Correo.com' }); assert(e.ok && e.enviado === 'ju***@correo.com', JSON.stringify(e));
  const codigo = x.m.correos[0].subject.match(/(\d{6})/)[1];
  const mal = cerrar(x, { codigo: codigo === '111111' ? '222222' : '111111' }); assert.strictEqual(mal.error, 'codigo_incorrecto'); assert.strictEqual(mal.quedan, 4);
  const r = cerrar(x, { codigo }); assert(r.ok, JSON.stringify(r));
  assert.strictEqual(r.hash, sha); assert(r.url && r.copia === 'mail juan@correo.com');
  const copia = x.m.correos[1]; assert(copia.attachments && copia.attachments.length === 1 && copia.htmlBody.includes(x.fid)); assert.strictEqual(copia.replyTo, 'darancibia@x5argentina.com'); assert(!copia.bcc && !('conCopia' in copia));
  const fila = x.m.libro.Firmas.filas; assert.strictEqual(fila.length, 2); const h = fila[0], v = fila[1], c = (k) => v[h.indexOf(k)];
  assert.strictEqual(c('verificacion'), 'codigo_mail'); assert.strictEqual(c('hash'), sha); assert.strictEqual(c('por'), 'Gestora Laura'); assert(String(c('ubicacion')).replace(/^'/, '').startsWith('-32.89000,-68.84000'));
  const d = x.m.post({ action: 'gestoria_datos', token: x.t }); assert(d.operaciones[0].legajo_url, 'el legajo quedó en la operación');
  assert.strictEqual(cerrar(x, { codigo }).error, 'firma_vencida', 'no se puede cerrar dos veces');
});
T('presencial: sin código hace falta el motivo; con motivo cierra sin mandar copia', () => {
  const x = preparar(); x.fid = x.m.post({ action: 'gestoria_firma_iniciar', token: x.t, id: x.id }).fid;
  assert.strictEqual(cerrar(x).error, 'falta_verificacion');
  const r = cerrar(x, { motivo_presencial: 'El cliente no tiene mail; DNI a la vista' }); assert(r.ok, JSON.stringify(r)); assert.strictEqual(r.copia, ''); assert.strictEqual(x.m.correos.length, 0);
});
T('faltan fotos, consentimiento o el PDF no es PDF: no se guarda nada', () => {
  const x = preparar(); x.fid = x.m.post({ action: 'gestoria_firma_iniciar', token: x.t, id: x.id }).fid;
  const M = { motivo_presencial: 'DNI a la vista' };
  assert.strictEqual(cerrar(x, Object.assign({ consentimiento: false }, M)).error, 'falta_consentimiento');
  const r = cerrar(x, Object.assign({ evidencias: [{ dni_frente: jpg, dni_dorso: jpg, selfie: jpg }] }, M)); assert.strictEqual(r.error, 'faltan_fotos'); assert.strictEqual(r.foto, 'selfie_mov');
  assert.strictEqual(cerrar(x, Object.assign({ evidencias: [{ dni_frente: 'data:image/png;base64,iVBOR', dni_dorso: jpg, selfie: jpg, selfie_mov: jpg }] }, M)).error, 'faltan_fotos');
  assert.strictEqual(cerrar(x, Object.assign({ pdf: Buffer.from('hola').toString('base64') }, M)).error, 'no_es_pdf');
  assert(!x.m.libro.Firmas || x.m.libro.Firmas.filas.length <= 1);
});
T('5 códigos incorrectos bloquean la firma', () => {
  const x = preparar(); x.fid = x.m.post({ action: 'gestoria_firma_iniciar', token: x.t, id: x.id }).fid;
  x.m.post({ action: 'gestoria_firma_codigo', token: x.t, fid: x.fid, email: 'a@b.com' }); const bueno = x.m.correos[0].subject.match(/(\d{6})/)[1], malo = bueno === '123456' ? '654321' : '123456';
  for (let i = 0; i < 5; i++) cerrar(x, { codigo: malo });
  assert.strictEqual(cerrar(x, { codigo: bueno }).error, 'demasiados_intentos');
});
T('supervisión no firma; asesores no entran', () => {
  const x = preparar();
  assert.strictEqual(x.m.post({ action: 'gestoria_firma_iniciar', token: tok(x.m, 'Sup Uno'), id: x.id }).error, 'sin_permiso');
  assert.strictEqual(x.m.post({ action: 'gestoria_firma_iniciar', token: tok(x.m, 'Vendedor Carlos'), id: x.id }).error, 'sin_permiso');
});
T('verificación pública: sin sesión, con iniciales, y dice si el PDF coincide', () => {
  const x = preparar(); x.fid = x.m.post({ action: 'gestoria_firma_iniciar', token: x.t, id: x.id }).fid;
  cerrar(x, { motivo_presencial: 'DNI a la vista' });
  let v = x.m.post({ action: 'firma_verificar', id: x.fid.toLowerCase() }); assert(v.ok && v.existe, JSON.stringify(v));
  assert.strictEqual(v.titular, 'P. J. C.'); assert.strictEqual(v.coincide, null); assert.strictEqual(v.tipo, 'Entrega de unidad'); assert(!JSON.stringify(v).includes('30111222'), 'no muestra el DNI');
  assert.strictEqual(x.m.post({ action: 'firma_verificar', id: x.fid, hash: sha }).coincide, true);
  assert.strictEqual(x.m.post({ action: 'firma_verificar', id: x.fid, hash: '00' + sha.slice(2) }).coincide, false);
  assert.strictEqual(x.m.post({ action: 'firma_verificar', id: 'FD-20261215-ZZZZZZ' }).existe, false);
  assert.strictEqual(x.m.post({ action: 'firma_verificar', id: 'cualquiera' }).error, 'codigo_invalido');
});
console.log(`\n${ok} bien, ${fail} con error`); process.exit(fail ? 1 : 0);
