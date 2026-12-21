// Pruebas del rol «Pactador» (node apps-script/test/pactador.test.js)
const assert = require('assert'), { crear } = require('./mock');
const personal = [['Gerente Uno', 'Gerente Comercial', 'Activo', '', 'x', ''], ['Jefe Ana', 'Jefe de Ventas', 'Activo', 'Gerente Uno', 'x', ''],
  ['Vendedor Carlos', 'Asesor', 'Activo', 'Jefe Ana', 'x', ''], ['Pacta Pía', 'Pactador', 'Activo', 'Jefe Ana', 'x', ''], ['Pacta Otro', 'Pactador', 'Activo', 'Jefe Ana', 'x', ''],
  ['Ex Vendedor', 'Asesor', 'Baja', 'Jefe Ana', 'x', ''], ['Super Visor', 'Supervisor', 'Activo', '', 'x', '']];
let ok = 0, fail = 0;
const T = (n, f) => { try { f(); ok++; console.log('  ✓ ' + n); } catch (e) { fail++; console.log('  ✗ ' + n + '\n    ' + (e.stack || e).split('\n').slice(0, 6).join('\n    ')); } };
const m0 = () => {
  const m = crear(personal), tok = {};
  m.como = (nombre, b) => { tok[nombre] = tok[nombre] || m.post({ action: 'login', nombre, clave: 'x' }).token; return m.post(Object.assign({ token: tok[nombre] }, b)); };
  return m;
};
const lead = (id, asignado_a, extra) => Object.assign({ id, cliente: 'Cliente ' + id, telefono: '2615550000', interes: 'Cronos', origen: 'Meta Ads', asignado_a, fecha_asignacion: '2026-10-26', estado: 'pendiente' }, extra || {});
const ent = (id, lead_id, asesor, extra) => Object.assign({ id, cliente: 'Cliente', vehiculo: 'Cronos', asesor, fecha: '2026-10-28', hora: '10:00', lugar: 'Agencia', lead_id }, extra || {});
const P = 'Pacta Pía';

T('carga, edita y elimina sus leads; no los de otro ni a nombre de otro', () => {
  const m = m0();
  assert(m.como(P, { action: 'add', tabla: 'Leads', data: lead('L1', P) }).ok);
  assert.strictEqual(m.como(P, { action: 'add', tabla: 'Leads', data: lead('L2', 'Vendedor Carlos') }).error, 'sin_permiso');
  assert(m.como(P, { action: 'update', tabla: 'Leads', data: { id: 'L1', estado: 'entrevista_pactada', notas: 'llamó' } }).ok);
  assert.strictEqual(m.como(P, { action: 'update', tabla: 'Leads', data: { id: 'L1', asignado_a: 'Vendedor Carlos' } }).error, 'sin_permiso');
  m.como('Vendedor Carlos', { action: 'add', tabla: 'Leads', data: lead('L3', 'Vendedor Carlos') });
  assert.strictEqual(m.como(P, { action: 'update', tabla: 'Leads', data: { id: 'L3', notas: 'x' } }).error, 'sin_permiso');
  assert.strictEqual(m.como(P, { action: 'delete', tabla: 'Leads', data: { id: 'L3' } }).error, 'sin_permiso');
  assert(m.como(P, { action: 'delete', tabla: 'Leads', data: { id: 'L1' } }).ok);
});

T('pacta la entrevista de su lead a un vendedor: queda a nombre del vendedor, con teléfono y quién la pactó, y se le avisa', () => {
  const m = m0(); m.libro.Personal.filas[3][5] = '111'; // Telegram del vendedor
  m.como(P, { action: 'add', tabla: 'Leads', data: lead('L1', P) });
  const r = m.como(P, { action: 'add', tabla: 'Hoja 1', data: ent('E1', 'L1', 'Vendedor Carlos', { resultado: 'venta', monto: '999', pactado_por: 'Otro' }) });
  assert(r.ok, JSON.stringify(r));
  const h = m.libro['Hoja 1'].filas, col = n => h[0].indexOf(n), fila = h[1];
  assert.strictEqual(fila[col('asesor')], 'Vendedor Carlos'); assert.strictEqual(fila[col('pactado_por')], P);
  assert.strictEqual(String(fila[col('telefono')]), '2615550000'); assert.strictEqual(fila[col('resultado')], ''); assert.strictEqual(fila[col('monto')], '');
  assert(m.enviados.some(e => JSON.stringify(e).includes('Te pactaron una entrevista')), 'aviso al vendedor');
  // El vendedor la ve en su agenda y la maneja; el pactador no puede tocarla
  assert(m.como('Vendedor Carlos', { action: 'datos' }).agenda.some(a => String(a.id) === 'E1'));
  assert.strictEqual(m.como(P, { action: 'update', tabla: 'Hoja 1', data: { id: 'E1', resultado: 'venta' } }).error, 'sin_permiso');
  assert(m.como('Vendedor Carlos', { action: 'update', tabla: 'Hoja 1', data: { id: 'E1', estado: 'realizada', pactado_por: 'Cambio' } }).ok);
  assert.strictEqual(m.libro['Hoja 1'].filas[1][col('pactado_por')], P, 'pactado_por no se puede pisar');
});

T('no pacta: sin lead propio, a una baja, a un supervisor, a otro pactador, ni dos veces el mismo lead', () => {
  const m = m0();
  m.como(P, { action: 'add', tabla: 'Leads', data: lead('L1', P) });
  m.como('Pacta Otro', { action: 'add', tabla: 'Leads', data: lead('L9', 'Pacta Otro') });
  assert.strictEqual(m.como(P, { action: 'add', tabla: 'Hoja 1', data: ent('E0', '', 'Vendedor Carlos') }).error, 'sin_permiso');
  assert.strictEqual(m.como(P, { action: 'add', tabla: 'Hoja 1', data: ent('E0', 'L9', 'Vendedor Carlos') }).error, 'sin_permiso');
  ['Ex Vendedor', 'Super Visor', 'Pacta Otro', 'Gerente Uno'].forEach(a => assert.strictEqual(m.como(P, { action: 'add', tabla: 'Hoja 1', data: ent('E0', 'L1', a) }).error, 'asesor_invalido', a));
  assert(m.como(P, { action: 'add', tabla: 'Hoja 1', data: ent('E1', 'L1', 'Jefe Ana') }).ok, 'al jefe de ventas sí');
  assert.strictEqual(m.como(P, { action: 'add', tabla: 'Hoja 1', data: ent('E2', 'L1', 'Vendedor Carlos') }).error, 'ya_pactada');
});

T('solo ve sus leads, de la agenda lo mínimo de sus entrevistas pactadas y del personal a quién pactar', () => {
  const m = m0();
  m.como(P, { action: 'add', tabla: 'Leads', data: lead('L1', P) });
  m.como('Vendedor Carlos', { action: 'add', tabla: 'Leads', data: lead('L3', 'Vendedor Carlos') });
  m.como('Vendedor Carlos', { action: 'add', tabla: 'Hoja 1', data: ent('E9', '', 'Vendedor Carlos') });
  m.como(P, { action: 'add', tabla: 'Hoja 1', data: ent('E1', 'L1', 'Vendedor Carlos', { notas: 'privado' }) });
  const d = m.como(P, { action: 'datos' });
  assert(d.ok); assert.deepStrictEqual(d.leads.map(l => String(l.id)), ['L1']);
  assert.deepStrictEqual(d.agenda.map(a => String(a.id)), ['E1']); assert.strictEqual(d.agenda[0].notas, undefined);
  assert.deepStrictEqual(d.personal.map(p => p.nombre).sort(), ['Jefe Ana', P, 'Vendedor Carlos'].sort());
  assert.deepStrictEqual(d.solicitudes, []); assert.deepStrictEqual(d.metas, []);
  // El jefe del pactador ve sus leads
  assert(m.como('Jefe Ana', { action: 'datos' }).leads.some(l => String(l.id) === 'L1'));
});

T('todo lo demás del Hub le queda cerrado', () => {
  const m = m0();
  ['contratos_datos', 'radar_datos', 'padrinos_datos', 'asistencia_datos', 'gestoria_datos', 'solicitudes_datos', 'legajos_lista', 'tarjeta_mia', 'entreno_datos',
    'leads_importar', 'leads_reasignar', 'leads_reprogramar', 'archivar', 'metas_guardar', 'plantillas_guardar', 'armador_reglas_guardar', 'legajo_subir']
    .forEach(a => assert.strictEqual(m.como(P, { action: a }).error, 'sin_permiso', a));
  assert.strictEqual(m.como(P, { action: 'delete', tabla: 'Hoja 1', data: { id: 'x' } }).error, 'sin_permiso');
  assert.strictEqual(m.como(P, { action: 'add', tabla: 'Flota', data: { id: 'x' } }).error, 'sin_permiso');
  // Lo que sí usa: Armador (reglas) y Entrenador (guardar prácticas)
  assert(m.como(P, { action: 'armador_reglas' }).ok);
  assert(m.como(P, { action: 'entreno_guardar', registros: [{ modo: 'duelo', objecion: 'precio', puntaje: 3, maximo: 5 }] }).ok);
});

console.log(`\n${ok} bien, ${fail} con error`); process.exit(fail ? 1 : 0);
