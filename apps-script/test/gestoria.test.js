// Pruebas del módulo Gestoría (node apps-script/test/gestoria.test.js)
const assert = require('assert'), { crear } = require('./mock');
const personal = [['Gerente Uno', 'Gerente Comercial', 'Activo', '', 'x', ''], ['Gestora Laura', 'Gestoría', 'Activo', 'Gerente Uno', 'x', ''], ['Sup Uno', 'Supervisor', 'Activo', '', 'x', ''],
  ['Dir Diego', 'Director Comercial General', 'Activo', '', 'x', ''], ['Jefe Ana', 'Jefe de Ventas', 'Activo', 'Gerente Uno', 'x', ''], ['Vendedor Carlos', 'Asesor', 'Activo', 'Jefe Ana', 'x', '']];
let ok = 0, fail = 0;
const T = (n, f) => { try { f(); ok++; console.log('  ✓ ' + n); } catch (e) { fail++; console.log('  ✗ ' + n + '\n    ' + (e.stack || e).split('\n').slice(0, 4).join('\n    ')); } };
const tok = (m, n) => m.post({ action: 'login', nombre: n, clave: 'x' }).token;
const OP = { tipo: 'entrega', empresa: 'motorplan', sucursal: 'Mendoza', fecha: '2026-10-29', hora: '11:30', titular: 'Vargas Guillermo Alejandro', dni: '29681972', domicilio: 'Sucre 2935', unidad_tipo: 'moto', condicion: '0km',
  marca: 'Gilera', modelo: 'VC 150cc', chasis: '8CXVC150TTND18867', motor: 'AD162FMJT0055540', dominio: '', docs: ['certificado', 'manual'] };

T('gestoría y gerencia cargan; la operación vuelve con id y quién la cargó', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura');
  const r = m.post({ action: 'gestoria_guardar', token: t, op: OP }); assert(r.ok, JSON.stringify(r));
  assert(r.operacion.id); assert.strictEqual(r.operacion.creado_por, 'Gestora Laura'); assert.deepStrictEqual(r.operacion.docs, ['certificado', 'manual']);
  assert.strictEqual(r.operacion.dni, '29681972'); assert.strictEqual(r.operacion.hora, '11:30');
  const d = m.post({ action: 'gestoria_datos', token: tok(m, 'Gerente Uno') }); assert(d.ok && d.edita); assert.strictEqual(d.operaciones.length, 1); assert.strictEqual(d.operaciones[0].chasis, '8CXVC150TTND18867');
});
T('supervisión y dirección solo leen', () => {
  const m = crear(personal); m.post({ action: 'gestoria_guardar', token: tok(m, 'Gerente Uno'), op: OP });
  ['Sup Uno', 'Dir Diego'].forEach(n => {
    const t = tok(m, n), d = m.post({ action: 'gestoria_datos', token: t }); assert(d.ok && !d.edita && d.operaciones.length === 1, n);
    assert.strictEqual(m.post({ action: 'gestoria_guardar', token: t, op: OP }).error, 'sin_permiso');
    assert.strictEqual(m.post({ action: 'gestoria_ajustes', token: t, ajustes: {} }).error, 'sin_permiso');
  });
});
T('jefes y asesores no entran', () => {
  const m = crear(personal);
  ['Jefe Ana', 'Vendedor Carlos'].forEach(n => assert.strictEqual(m.post({ action: 'gestoria_datos', token: tok(m, n) }).error, 'sin_permiso'));
});
T('el rol Gestoría no entra al CRM ni a contratos, y no figura como vendedor', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura');
  assert.strictEqual(m.post({ action: 'datos', token: t }).error, 'sin_permiso');
  assert.strictEqual(m.post({ action: 'contratos_datos', token: t }).error, 'sin_permiso');
  const d = m.post({ action: 'datos', token: tok(m, 'Gerente Uno') }); assert(!d.personal.some(p => p.nombre === 'Gestora Laura'));
});
T('editar no duplica; validaciones de tipo, empresa, titular y fecha', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura');
  const id = m.post({ action: 'gestoria_guardar', token: t, op: OP }).operacion.id;
  const r = m.post({ action: 'gestoria_guardar', token: t, op: Object.assign({}, OP, { id, dominio: 'A123BCD' }) }); assert(r.ok);
  const d = m.post({ action: 'gestoria_datos', token: t }); assert.strictEqual(d.operaciones.length, 1); assert.strictEqual(d.operaciones[0].dominio, 'A123BCD');
  assert.strictEqual(m.post({ action: 'gestoria_guardar', token: t, op: Object.assign({}, OP, { tipo: 'otro' }) }).error, 'tipo_invalido');
  assert.strictEqual(m.post({ action: 'gestoria_guardar', token: t, op: Object.assign({}, OP, { empresa: 'zz' }) }).error, 'empresa_invalida');
  assert.strictEqual(m.post({ action: 'gestoria_guardar', token: t, op: Object.assign({}, OP, { titular: ' ' }) }).error, 'falta_titular');
  assert.strictEqual(m.post({ action: 'gestoria_guardar', token: t, op: Object.assign({}, OP, { fecha: '29/10' }) }).error, 'falta_fecha');
  assert.strictEqual(m.post({ action: 'gestoria_guardar', token: t, op: Object.assign({}, OP, { id: '999' }) }).error, 'no_encontrado');
});
T('un texto que empieza con = no queda como fórmula', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura');
  m.post({ action: 'gestoria_guardar', token: t, op: Object.assign({}, OP, { notas: '=HYPERLINK("x")' }) });
  const fila = m.libro.Gestoria.filas[1], i = m.libro.Gestoria.filas[0].indexOf('notas'); assert.strictEqual(fila[i], "'=HYPERLINK(\"x\")");
});
T('anular pide motivo y después no se puede editar', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'), id = m.post({ action: 'gestoria_guardar', token: t, op: OP }).operacion.id;
  assert.strictEqual(m.post({ action: 'gestoria_anular', token: t, id }).error, 'falta_motivo');
  assert(m.post({ action: 'gestoria_anular', token: t, id, motivo: 'Cargada dos veces' }).ok);
  const o = m.post({ action: 'gestoria_datos', token: t }).operaciones[0]; assert(o.anulada && o.anulada_por === 'Gestora Laura' && o.anulada_motivo === 'Cargada dos veces');
  assert.strictEqual(m.post({ action: 'gestoria_guardar', token: t, op: Object.assign({}, OP, { id }) }).error, 'anulada');
});
T('ajustes por empresa y sucursales (sin guiones, sin repetidos)', () => {
  const m = crear(personal), t = tok(m, 'Gerente Uno');
  const r = m.post({ action: 'gestoria_ajustes', token: t, ajustes: { empresas: { x5: { cuit: '30-11111111-1', color: 'rojo', inventado: 'no' } }, sucursales: ['Mendoza', 'San-Juan', 'Mendoza', ''] } });
  assert(r.ok); assert.strictEqual(r.ajustes.empresas.x5.cuit, '30-11111111-1'); assert.strictEqual(r.ajustes.empresas.x5.color, ''); assert(!('inventado' in r.ajustes.empresas.x5));
  assert.deepStrictEqual(r.ajustes.sucursales, ['Mendoza', 'San Juan']);
  assert.deepStrictEqual(m.post({ action: 'gestoria_datos', token: tok(m, 'Sup Uno') }).ajustes.sucursales, ['Mendoza', 'San Juan']);
});
T('legajo firmado: PDF a Drive con nombre Titular-Auto-Sucursal, por empresa y mes; el nuevo reemplaza al anterior', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'), id = m.post({ action: 'gestoria_guardar', token: t, op: OP }).operacion.id;
  const pdf = Buffer.from('%PDF-1.4 prueba').toString('base64');
  assert.strictEqual(m.post({ action: 'gestoria_legajo', token: t, id, pdf: Buffer.from('hola').toString('base64') }).error, 'no_es_pdf');
  const r = m.post({ action: 'gestoria_legajo', token: t, id, pdf }); assert(r.ok, JSON.stringify(r));
  assert.strictEqual(r.nombre, 'VARGAS GUILLERMO ALEJANDRO-GILERA VC 150CC-Mendoza.pdf');
  const r2 = m.post({ action: 'gestoria_legajo', token: t, id, pdf }); assert(r2.ok && r2.reemplazo);
  const o = m.post({ action: 'gestoria_datos', token: t }).operaciones[0]; assert.strictEqual(o.legajo_url, r2.url); assert.strictEqual(o.legajo_por, 'Gestora Laura');
  assert.strictEqual(m.post({ action: 'gestoria_legajo', token: tok(m, 'Sup Uno'), id, pdf }).error, 'sin_permiso');
});
T('nombre del legajo de una rescisión', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura');
  const id = m.post({ action: 'gestoria_guardar', token: t, op: { tipo: 'rescision', empresa: 'motorplan', sucursal: 'Mendoza', fecha: '2026-11-03', titular: 'Juan Cristian Alejandro', dni: '31869091', valor_nominal: '2.000.000', contrato: '4521' } }).operacion.id;
  const r = m.post({ action: 'gestoria_legajo', token: t, id, pdf: Buffer.from('%PDF-1.4').toString('base64') }); assert.strictEqual(r.nombre, 'JUAN CRISTIAN ALEJANDRO-RESCISIÓN 4521-Mendoza.pdf');
});

T('seguimiento: lo nuevo queda pendiente, puede ir sin fecha y se marca por partes', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'), g = (x) => m.post({ action: 'gestoria_guardar', token: t, op: Object.assign({}, OP, x) }), e = (x) => m.post(Object.assign({ action: 'gestoria_entregar', token: t }, x));
  m.reloj('2026-12-23T12:00:00-03:00');
  const o = g({ fecha: '', pendiente: true }).operacion; assert(o && !o.fecha && !o.unidad_entregada && !o.papeleria_entregada);
  assert.strictEqual(e({ id: o.id, que: ['unidad'], fecha: '2026-12-24' }).error, 'fecha_futura'); assert.strictEqual(e({ id: o.id, que: [], fecha: '2026-12-23' }).error, 'faltan_datos');
  let r = e({ id: o.id, que: ['unidad'], fecha: '2026-12-22' }).operacion; assert(r.unidad_entregada === '2026-12-22' && r.unidad_por === 'Gestora Laura' && !r.papeleria_entregada && r.fecha === '2026-12-22');
  r = g({ id: o.id, fecha: '2026-12-21', color: 'Rojo' }).operacion; assert(r.unidad_entregada === '2026-12-21' && r.color === 'Rojo' && !r.papeleria_entregada, 'editar corrige la fecha y no pierde el seguimiento');
  assert.strictEqual(g({ id: o.id, fecha: '' }).error, 'falta_fecha'); assert.strictEqual(g({ id: o.id, fecha: '2027-01-05' }).error, 'fecha_futura');
  r = e({ id: o.id, que: ['papeleria'], fecha: '2026-12-23' }).operacion; assert(r.papeleria_entregada === '2026-12-23' && r.fecha === '2026-12-21');
  r = e({ id: o.id, que: ['unidad'], deshacer: true }).operacion; assert(!r.unidad_entregada && !r.unidad_por && r.papeleria_entregada);
  const d = m.post({ action: 'gestoria_datos', token: t }); assert(d.seguimiento); assert.strictEqual(d.operaciones[0].papeleria_entregada, '2026-12-23');
  assert.strictEqual(m.post({ action: 'gestoria_entregar', token: tok(m, 'Sup Uno'), id: o.id, que: ['unidad'], fecha: '2026-12-22' }).error, 'sin_permiso');
});
T('seguimiento: entrega ya hecha, con o sin papelería; no acepta fecha futura', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'), g = (x) => m.post({ action: 'gestoria_guardar', token: t, op: Object.assign({}, OP, x) });
  m.reloj('2026-12-23T12:00:00-03:00');
  let o = g({ fecha: '2026-05-10', pendiente: false }).operacion; assert(o.unidad_entregada === '2026-05-10' && o.papeleria_entregada === '2026-05-10');
  o = g({ fecha: '2026-05-10', pendiente: false, falta_papeleria: true }).operacion; assert(o.unidad_entregada && !o.papeleria_entregada);
  assert.strictEqual(g({ fecha: '2027-01-10', pendiente: false }).error, 'fecha_futura'); assert.strictEqual(g({ fecha: '', pendiente: false }).error, 'falta_fecha');
  assert(g({ fecha: '2026-12-23' }).operacion.unidad_entregada, 'pantalla anterior, fecha de hoy'); assert(!g({ fecha: '2027-01-10' }).operacion.unidad_entregada, 'pantalla anterior, fecha futura');
  assert.strictEqual(g({ tipo: 'rescision', fecha: '' }).error, 'falta_fecha');
});
T('seguimiento: las operaciones anteriores valen entregadas o pendientes según su fecha, y no cambian solas con los días', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'); m.reloj('2026-12-23T12:00:00-03:00');
  ['2026-11-01', '2026-12-28'].forEach(fecha => m.post({ action: 'gestoria_guardar', token: t, op: Object.assign({}, OP, { fecha }) }));
  const h = m.libro.Gestoria.filas, ks = ['seguimiento', 'unidad_entregada', 'papeleria_entregada']; h.slice(1).forEach(f => ks.forEach(k => { f[h[0].indexOf(k)] = ''; }));
  const ver = () => m.post({ action: 'gestoria_datos', token: t }).operaciones.map(o => o.unidad_entregada);
  assert.deepStrictEqual(ver(), ['', '2026-11-01']); m.reloj('2027-01-10T12:00:00-03:00'); assert.deepStrictEqual(ver(), ['', '2026-11-01']);
});
T('seguimiento: con legajo firmado, marcar el retiro no cambia la fecha del documento', () => {
  const m = crear(personal), t = tok(m, 'Gestora Laura'); m.reloj('2026-12-23T12:00:00-03:00');
  const id = m.post({ action: 'gestoria_guardar', token: t, op: Object.assign({}, OP, { fecha: '2026-12-20', pendiente: true }) }).operacion.id;
  assert(m.post({ action: 'gestoria_legajo', token: t, id, pdf: Buffer.from('%PDF-1.4').toString('base64') }).ok);
  const o = m.post({ action: 'gestoria_entregar', token: t, id, que: ['unidad', 'papeleria'], fecha: '2026-12-23' }).operacion; assert(o.fecha === '2026-12-20' && o.unidad_entregada === '2026-12-23' && o.legajo_url);
});

console.log(`\n${ok} bien, ${fail} con error`); process.exit(fail ? 1 : 0);
