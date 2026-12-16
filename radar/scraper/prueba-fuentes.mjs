// Prueba: corre los lectores nuevos (GimCar, Autoferia Lorenzo, Franco) sin tocar el stock y muestra un resumen.
import * as gimcar from './agencias/gimcar.mjs';
import * as lorenzo from './agencias/lorenzo.mjs';
import * as franco from './agencias/franco.mjs';
for (const ag of [gimcar, lorenzo, franco]) {
  try {
    const l = await ag.leer([]);
    const sinAnio = l.filter(a => !a.anio).length, sinFoto = l.filter(a => !a.fotos.length).length, sinPrecio = l.filter(a => !a.precio).length;
    console.log(`RESUMEN ${ag.agencia.nombre}: ${l.length} autos · sin año ${sinAnio} · sin fotos ${sinFoto} · sin precio ${sinPrecio}`);
    for (const a of l.slice(0, 4)) console.log('MUESTRA ' + JSON.stringify({ ...a, fotos: a.fotos.length + ' fotos: ' + (a.fotos[0] || '') }));
  } catch (e) { console.log(`RESUMEN ${ag.agencia.nombre}: ERROR ${e.message}`); }
}
