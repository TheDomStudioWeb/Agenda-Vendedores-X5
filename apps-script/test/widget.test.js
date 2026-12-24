// Pruebas del resumen para el widget del launcher (node apps-script/test/widget.test.js)
const assert = require('assert'), { crear } = require('./mock');
const personal = [['Gerente Uno', 'Gerente Comercial', 'Activo', '', 'x', ''], ['Vendedor Carlos', 'Asesor', 'Activo', 'Gerente Uno', 'x', '']];
let ok = 0, fail = 0;
const T = (n, f) => { try { f(); ok++; console.log('  ✓ ' + n); } catch (e) { fail++; console.log('  ✗ ' + n + '\n    ' + (e.stack || e).split('\n').slice(0, 5).join('\n    ')); } };
const AG = ['id', 'cliente', 'asesor', 'fecha', 'hora', 'estado', 'resultado', 'monto', 'codigo_plan', 'aviso_venta'], LD = ['id', 'cliente', 'asignado_a', 'fecha_asignacion', 'hora_limite', 'estado'];
const hoja = (m, n, filas) => { const h = m.libro[n] || (m.libro[n] = Object.assign(Object.create(Object.getPrototypeOf(m.libro.Leads)), m.libro.Leads)); h.filas = filas; };
const venta = (id, x) => { const o = Object.assign({ id, cliente: 'Cliente ' + id, asesor: 'Vendedor Carlos', fecha: '2026-10-20', hora: '10:00', estado: 'realizado', resultado: 'venta', monto: '', codigo_plan: '', aviso_venta: '' }, x); return AG.map(k => o[k]); };
const nuevo = (agenda, leads) => { const m = crear(personal); hoja(m, 'Hoja 1', [AG].concat(agenda)); hoja(m, 'Leads', [LD].concat(leads)); hoja(m, 'Precios', [['codigo', 'vehiculo', 'cuota', 'sellado'], ['P208', '208', 14500000, 100], ['P2008', '2008', 32750000, 100]]); return m.api.resumenWidget_(null); };

T('facturación: anticipo del plan; sin plan, el monto cargado; decenas de millones enteras', () => {
  const r = nuevo([venta('1', { codigo_plan: 'p208 ', monto: '1450000' }), venta('2', { codigo_plan: 'P2008' }), venta('3', { monto: '1500000' }), venta('4', { codigo_plan: 'NOEXISTE', monto: 2000000 })], []);
  assert.strictEqual(r.resumen.facturacion_mes, 14500000 + 32750000 + 1500000 + 2000000); assert.strictEqual(r.resumen.ventas_mes, 4);
});
T('facturación: no suma canceladas ni ventas de otro mes', () => {
  const r = nuevo([venta('1', { codigo_plan: 'P208' }), venta('2', { codigo_plan: 'P208', estado: 'cancelado' }), venta('3', { codigo_plan: 'P208', fecha: '2026-09-30' })], []);
  assert.strictEqual(r.resumen.facturacion_mes, 14500000); assert.strictEqual(r.resumen.ventas_mes, 1);
});
T('venta reciente: el aviso lleva el mismo monto', () => {
  const r = nuevo([venta('1', { codigo_plan: 'P208', aviso_venta: '2026-10-26T14:00:00-03:00' })], []); assert.strictEqual(r.ventas_recientes[0].monto, 14500000);
});
T('vencidos: los leads propios (sin hora límite) no cuentan', () => {
  const r = nuevo([], [['1', 'Propio', 'Vendedor Carlos', '2026-10-11', '', 'pendiente'], ['2', 'Asignado', 'Vendedor Carlos', '2026-10-12', '09:00', 'pendiente'], ['3', 'A futuro', 'Vendedor Carlos', '2026-10-28', '09:00', 'pendiente'], ['4', 'Contactado', 'Vendedor Carlos', '2026-10-12', '09:00', 'en_seguimiento']]);
  assert.strictEqual(r.resumen.leads_vencidos, 1); assert.strictEqual(r.leads_vencidos[0].cliente, 'Asignado'); assert.strictEqual(r.leads_vencidos[0].vencio, '09:00 12/10');
});
console.log(`\n${ok} bien, ${fail} mal`); process.exit(fail ? 1 : 0);
