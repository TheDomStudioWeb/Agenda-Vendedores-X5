// Pruebas de la tarjeta digital del vendedor (node apps-script/test/tarjeta.test.js)
const assert = require('assert'), { crear } = require('./mock');
const personal = [['Gerente Uno', 'Gerente Comercial', 'Activo', '', 'x', ''], ['Jefe Ana', 'Jefe de Ventas', 'Activo', 'Gerente Uno', 'x', ''],
  ['José Pérez', 'Asesor', 'Activo', 'Jefe Ana', 'x', ''], ['Ex Vendedor', 'Asesor', 'Inactivo', 'Jefe Ana', 'x', ''], ['Marta Limpieza', 'Personal', 'Activo', 'Gerente Uno', 'x', '']];
const GER = { nombre: 'Gerente Uno', rol: 'Gerente Comercial' }, V1 = { nombre: 'José Pérez', rol: 'Asesor' }, JEF = { nombre: 'Jefe Ana', rol: 'Jefe de Ventas' };
let ok = 0, fail = 0;
const T = (n, f) => { try { f(); ok++; console.log('  ✓ ' + n); } catch (e) { fail++; console.log('  ✗ ' + n + '\n    ' + (e.stack || e).split('\n').slice(0, 6).join('\n    ')); } };
const m0 = () => { const m = crear(personal); const P = m.libro.Personal.filas; P[0].push('telefono'); ["'261 111-1111", '', "'2614222222", "'2613333333", "'2615555555"].forEach((t, i) => P[i + 1].push(t)); m.llamar = (u, b) => m.post(Object.assign({ token: m.post({ action: 'login', nombre: u.nombre, clave: 'x' }).token }, b)); return m; };
const FOTO = 'data:image/jpeg;base64,' + 'A'.repeat(400);

T('enlace por nombre sin tildes: devuelve nombre y celular, nunca rol ni clave', () => {
  const m = m0(); const r = m.post({ action: 'tarjeta', v: 'jose-perez' });
  assert(r.ok && r.activo); assert.strictEqual(r.vendedor.nombre, 'José Pérez'); assert.strictEqual(r.vendedor.tel, '2614222222');
  const t = JSON.stringify(r); assert(!/Asesor|clave|telegram|"x"/.test(t));
});
T('vendedor inactivo: muestra a su jefe (y si el jefe no tiene celular, gerencia)', () => {
  const m = m0(); m.libro.Personal.filas[2][6] = "'2612222222"; const r = m.post({ action: 'tarjeta', v: 'ex-vendedor' });
  assert(r.ok && !r.activo && r.existia); assert.strictEqual(r.reemplazo.nombre, 'Jefe Ana');
});
T('enlace inexistente o rol sin tarjeta: muestra gerencia', () => {
  const m = m0(); let r = m.post({ action: 'tarjeta', v: 'nadie-nunca' }); assert(!r.activo && !r.existia); assert.strictEqual(r.reemplazo.nombre, 'Gerente Uno');
  r = m.post({ action: 'tarjeta', v: 'marta-limpieza' }); assert(!r.activo); assert.strictEqual(r.reemplazo.nombre, 'Gerente Uno');
});
T('foto: cada uno la suya, gerencia la de cualquiera; formato y tamaño controlados', () => {
  const m = m0();
  assert(m.llamar(V1, { action: 'tarjeta_foto', foto: FOTO }).ok);
  assert.strictEqual(m.llamar(V1, { action: 'tarjeta_foto', nombre: 'Jefe Ana', foto: FOTO }).error, 'sin_permiso');
  assert(m.llamar(GER, { action: 'tarjeta_foto', nombre: 'Jefe Ana', foto: FOTO }).ok);
  assert.strictEqual(m.llamar(V1, { action: 'tarjeta_foto', foto: 'data:image/png;base64,AAAA' }).error, 'formato');
  assert.strictEqual(m.llamar(V1, { action: 'tarjeta_foto', foto: 'data:image/jpeg;base64,' + 'A'.repeat(50000) }).error, 'muy_grande');
  assert.strictEqual(m.post({ action: 'tarjeta', v: 'jose-perez' }).vendedor.foto, FOTO);
});
T('contadores de visitas y toques, y gerencia ve a todos para imprimir los QR', () => {
  const m = m0(); m.post({ action: 'tarjeta_toque', v: 'jose-perez', que: 'visita' }); m.post({ action: 'tarjeta_toque', v: 'jose-perez', que: 'visita' }); m.post({ action: 'tarjeta_toque', v: 'jose-perez', que: 'whatsapp' });
  m.post({ action: 'tarjeta_toque', v: 'jose-perez', que: 'borrar' });
  const g = m.llamar(GER, { action: 'tarjeta_mia' }); assert(g.gerencia);
  const j = g.todos.find(x => x.slug === 'jose-perez'); assert.strictEqual(j.visitas, 2); assert.strictEqual(j.whatsapp, 1);
  assert(!g.todos.some(x => x.nombre === 'Marta Limpieza' || x.nombre === 'Ex Vendedor'));
  const v = m.llamar(V1, { action: 'tarjeta_mia' }); assert(!v.todos && v.yo.slug === 'jose-perez');
  assert(!m.llamar(JEF, { action: 'tarjeta_mia' }).todos);
});
T('lo del folleto se cuenta aparte', () => {
  const m = m0(); m.post({ action: 'tarjeta_toque', v: 'jose-perez', que: 'visita', o: 'folleto' }); m.post({ action: 'tarjeta_toque', v: 'jose-perez', que: 'whatsapp', o: 'folleto' }); m.post({ action: 'tarjeta_toque', v: 'jose-perez', que: 'visita' });
  const j = m.llamar(GER, { action: 'tarjeta_mia' }).todos.find(x => x.slug === 'jose-perez');
  assert.strictEqual(j.visitas, 1); assert.strictEqual(j.visitas_folleto, 1); assert.strictEqual(j.whatsapp_folleto, 1); assert.strictEqual(j.whatsapp, 0);
});
console.log(`\n${ok} bien, ${fail} con error`); process.exit(fail ? 1 : 0);
