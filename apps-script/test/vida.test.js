// Pruebas de la conexión con DOMino Vida (node apps-script/test/vida.test.js)
const assert = require('assert'), { crear } = require('./mock');
const personal = [['Gerente Uno', 'Gerente Comercial', 'Activo', '', 'x', ''], ['Jefe Ana', 'Jefe de Ventas', 'Activo', 'Gerente Uno', 'x', ''],
  ['Vendedor Carlos', 'Asesor', 'Activo', 'Jefe Ana', 'x', ''], ['Vendedora Eva', 'Asesor', 'Activo', 'Jefe Ana', 'x', ''], ['Pacta Pía', 'Pactador', 'Activo', 'Jefe Ana', 'x', ''],
  ['Super Visor', 'Supervisor', 'Activo', '', 'x', ''], ['Dire Gral', 'Director Comercial General', 'Activo', '', 'x', ''], ['Con Trol', 'Control', 'Activo', '', 'x', ''],
  ['Perso Nal', 'Personal', 'Activo', '', 'x', ''], ['Recursos', 'RRHH', 'Activo', '', 'x', ''], ['Gesto Ría', 'Gestoría', 'Activo', '', 'x', ''], ['Ex Vendedor', 'Asesor', 'Baja', 'Jefe Ana', 'x', '']];
const CAB = ['id', 'cliente', 'vehiculo', 'asesor', 'fecha', 'hora', 'estado', 'resultado', 'notas', 'lugar', 'auto_usado', 'nro_contrato', 'monto', 'domicilio', 'lat', 'lng', 'telefono', 'lead_id'];
const fila = (id, asesor, fecha, extra) => { const o = Object.assign({ id, cliente: 'Cliente ' + id, vehiculo: 'VEHICULOX', asesor, fecha, hora: '10:00', estado: 'pendiente', resultado: 'RESULTADOX', notas: 'NOTAX', lugar: 'Domicilio', auto_usado: 'FLOTAX',
  nro_contrato: 'CONTRATOX', monto: '98765432', domicilio: 'CALLEX 123', lat: '-32.88', lng: '-68.84', telefono: '2615550000', lead_id: 'LEADX' }, extra || {}); return CAB.map(k => o[k]); };
const RANGO = { desde: '2026-10-19', hasta: '2026-12-25' };
const nuevo = () => {
  const m = crear(personal), tok = {};
  m.libro['Hoja 1'].filas = [CAB, fila('E1', 'Vendedor Carlos', '2026-10-28'), fila('E2', 'Vendedor Carlos', '2026-10-29', { estado: 'realizado', lugar: 'Agencia' }), fila('E3', 'Vendedor Carlos', '2026-10-30', { estado: 'cancelado' }),
    fila('E4', 'Vendedora Eva', '2026-10-28'), fila('E5', 'Gerente Uno', '2026-10-28'), fila('E6', 'Vendedor Carlos', '2025-01-10'), fila('E7', 'Ex Vendedor', '2026-10-28'), fila('E8', 'Jefe Ana', '2026-10-28')];
  m.libro.Leads.filas = [['id', 'cliente', 'telefono', 'asignado_a', 'estado'], ['LEADX', 'PROSPECTOX', '2615550000', 'Vendedor Carlos', 'pendiente']];
  m.tok = n => tok[n] = tok[n] || m.post({ action: 'login', nombre: n, clave: 'x' }).token;
  m.llave = n => m.post({ action: 'vida_llave', token: m.tok(n) });
  m.vida = (k, x) => m.post(Object.assign({ action: 'vida', k }, RANGO, x || {}));
  return m;
};
let ok = 0, fail = 0;
const T = (n, f) => { try { f(); ok++; console.log('  ✓ ' + n); } catch (e) { fail++; console.log('  ✗ ' + n + '\n    ' + (e.stack || e).split('\n').slice(0, 6).join('\n    ')); } };
const ids = r => { assert(r.ok, JSON.stringify(r)); return r.items.map(i => i.id).sort(); };

T('asesor: solo sus entrevistas del período, con el estado que corresponde', () => {
  const m = nuevo(), r = m.vida(m.llave('Vendedor Carlos').llave);
  assert.deepStrictEqual(ids(r), ['E1', 'E2', 'E3']);
  assert.deepStrictEqual(r.items.map(i => i.estado), ['activo', 'hecho', 'cancelado']);
  assert.deepStrictEqual(r.items[0], { id: 'E1', n: 'Entrevista con Cliente E1', fecha: '2026-10-28', hora: '10:00', dur: 60, lugar: 'Domicilio', estado: 'activo' });
});
T('gerente y jefe: solo las propias, no las del equipo', () => {
  const m = nuevo();
  assert.deepStrictEqual(ids(m.vida(m.llave('Gerente Uno').llave)), ['E5']);
  assert.deepStrictEqual(ids(m.vida(m.llave('Jefe Ana').llave)), ['E8']);
});
T('no viajan leads, teléfonos, direcciones, vehículos, montos, contratos ni notas', () => {
  const m = nuevo();
  ['Vendedor Carlos', 'Gerente Uno', 'Jefe Ana'].forEach(n => {
    const r = m.vida(m.llave(n).llave), t = JSON.stringify(r);
    assert.deepStrictEqual(Object.keys(r).sort(), ['items', 'ok']);
    r.items.forEach(i => assert.deepStrictEqual(Object.keys(i).sort(), ['dur', 'estado', 'fecha', 'hora', 'id', 'lugar', 'n']));
    ['VEHICULOX', 'RESULTADOX', 'NOTAX', 'FLOTAX', 'CONTRATOX', '98765432', 'CALLEX', '-32.88', '-68.84', '2615550000', 'LEADX', 'PROSPECTOX'].forEach(x => assert(!t.includes(x), n + ': ' + x));
  });
});
T('solo lectura, Pactador y roles sin CRM no reciben llave', () => {
  const m = nuevo();
  ['Super Visor', 'Dire Gral', 'Pacta Pía', 'Con Trol', 'Perso Nal', 'Recursos', 'Gesto Ría'].forEach(n => { const r = m.llave(n); assert.strictEqual(r.error, 'sin_permiso', n); assert(!r.llave, n); });
  assert.strictEqual(m.post({ action: 'vida_llave' }).error, 'sesion_vencida');
});
T('persona dada de baja: la llave que ya tenía deja de andar', () => {
  const m = nuevo(), k = m.llave('Vendedor Carlos').llave; assert(m.vida(k).ok);
  const g = crear(personal.map(f => f[0] === 'Vendedor Carlos' ? ['Vendedor Carlos', 'Asesor', 'Baja', 'Jefe Ana', 'x', ''] : f)); g.props.TOKEN_SECRET = m.props.TOKEN_SECRET; // sin la copia de Personal que se guarda un minuto
  const r = g.post(Object.assign({ action: 'vida', k }, RANGO)); assert.strictEqual(r.error, 'clave'); assert(!r.items);
});
T('la llave no abre sesión y el token de sesión no sirve como llave', () => {
  const m = nuevo(), k = m.llave('Vendedor Carlos').llave;
  assert.strictEqual(m.post({ action: 'datos', token: k }).error, 'sesion_vencida');
  assert.strictEqual(m.post({ action: 'vida_llave', token: k }).error, 'sesion_vencida');
  assert.strictEqual(m.vida(m.tok('Vendedor Carlos')).error, 'clave');
});
T('llave alterada, de otra persona, vacía o con fechas raras: no devuelve nada', () => {
  const m = nuevo(), a = m.llave('Vendedor Carlos').llave, b = m.llave('Vendedora Eva').llave;
  [b.split('.')[0] + '.' + a.split('.')[1], a + 'x', a.split('.')[0], '', undefined, '.', {}].forEach(k => assert.strictEqual(m.vida(k).error, 'clave', String(k)));
  [{ desde: '' }, { hasta: '2026-1-1' }, { desde: null }].forEach(x => assert.strictEqual(m.vida(a, x).error, 'fecha_invalida'));
});
T('cambiar VIDA_SERIE anula todas las llaves y se puede conectar de nuevo', () => {
  const m = nuevo(), a = m.llave('Vendedor Carlos').llave, b = m.llave('Gerente Uno').llave;
  m.props.VIDA_SERIE = '2';
  assert.strictEqual(m.vida(a).error, 'clave'); assert.strictEqual(m.vida(b).error, 'clave');
  assert(m.vida(m.llave('Vendedor Carlos').llave).ok);
});
T('«datos» avisa que la conexión está disponible (y al Pactador no)', () => {
  const m = nuevo();
  assert.strictEqual(m.post({ action: 'datos', token: m.tok('Vendedor Carlos') }).vida, true);
  assert.strictEqual(m.post({ action: 'datos', token: m.tok('Pacta Pía') }).vida, undefined);
});
console.log(`\n${ok} bien, ${fail} con error`); process.exit(fail ? 1 : 0);
