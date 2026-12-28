// Radar de usados X5 — arma el stock del día de todas las agencias.
// Reglas de seguridad: si una agencia falla o trae muy pocos autos, se conserva su stock anterior.
import { readFile, writeFile } from 'node:fs/promises';
import * as maipu from './agencias/maipu.mjs';
import * as autocity from './agencias/autocity.mjs';
import * as gimcar from './agencias/gimcar.mjs';
import * as lorenzo from './agencias/lorenzo.mjs';
import * as yacopini from './agencias/yacopini.mjs';
import * as carone from './agencias/carone.mjs';
import * as olmos from './agencias/olmos.mjs';
import { cruzar, marcaPorModelo } from './guia.mjs';

const AGENCIAS = [maipu, autocity, gimcar, lorenzo, yacopini, carone, olmos];   // sumar acá las próximas
const MINIMO_RELATIVO = 0.5;              // si trae menos de la mitad que ayer, se considera rota
// Agencias «solo compra»: se leen para la pestaña Compra (negociadores) y van a compra.json, nunca a la vista de clientes
const COMPRA = 'radar/data/compra.json';
const STOCK = 'radar/data/stock.json', NOVEDADES = 'radar/data/novedades.json', GUIA = 'radar/data/guia-cca.json';

const leerJSON = async (f, def) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return def; } };
const ahora = new Date().toISOString();
const anterior = await leerJSON(STOCK, { autos: [], agencias: [] });
const novedades = await leerJSON(NOVEDADES, { eventos: [] });
const guia = await leerJSON(GUIA, null);
const anteriorCompra = await leerJSON(COMPRA, { autos: [], agencias: [] });
const previoPorId = new Map([...anterior.autos, ...anteriorCompra.autos].map(a => [a.id, a]));
const idsCompra = new Set(AGENCIAS.filter(ag => ag.agencia.solo_compra).map(ag => ag.agencia.id));
const autosCompra = [], estadosCompra = [];

const autos = [], estados = [], eventos = [], revisar = [];
let fallas = 0;
for (const ag of AGENCIAS) {
  const compra = !!ag.agencia.solo_compra;
  const base = compra ? anteriorCompra : anterior;
  const destino = compra ? autosCompra : autos, est = compra ? estadosCompra : estados, evs = compra ? [] : eventos;
  const previos = base.autos.filter(a => a.agencia === ag.agencia.id);
  let lista, error = null;
  try {
    lista = await ag.leer(previos);
    const incompletos = lista.filter(a => !a.modelo || !a.anio || !a.fotos.length).length;
    if (!lista.length) error = 'no se encontró ningún auto';
    else if (previos.length >= 10 && lista.length < previos.length * MINIMO_RELATIVO) error = `trajo ${lista.length} autos y ayer había ${previos.length}`;
    else if (incompletos > lista.length * 0.3) error = `${incompletos} de ${lista.length} autos sin modelo, año o fotos (¿cambió el sitio?)`;
  } catch (e) { error = e.message; }

  if (error) {
    fallas++;
    destino.push(...previos.filter(a => a.anio && a.fotos.length));
    est.push({ ...ag.agencia, estado: 'error', detalle: error, autos: previos.length, revisado: ahora, actualizado: base.agencias.find(x => x.id === ag.agencia.id)?.actualizado || null });
    console.error(`✗ ${ag.agencia.nombre}: ${error}. Se conserva el stock anterior (${previos.length}).`);
    continue;
  }
  // Publicaciones a medio cargar (sin año o sin fotos): no se muestran hasta que la agencia las complete
  if (!compra) for (const a of lista.filter(a => !a.anio || !a.fotos.length))
    revisar.push({ id: a.id, auto: `${a.marca} ${a.modelo}`, url: a.url, texto: 'publicación incompleta (sin año o sin fotos)' });
  lista = lista.filter(a => a.anio && a.fotos.length);
  const ids = new Set();
  for (const a of lista) {
    ids.add(a.id);
    const prev = previoPorId.get(a.id);
    a.agencia = ag.agencia.id;
    if (!a.marca && guia) a.marca = marcaPorModelo(a, guia);
    if (!compra && a._texto && (!a.marca || !a.version)) revisar.push({ id: a.id, auto: `${a.marca} ${a.modelo} ${a.anio}`, url: a.url, texto: a._texto });
    delete a._texto;
    a.alta = prev?.alta || (base.autos.length ? ahora : a.publicado);
    if (guia) a.guia = cruzar(a, guia);
    if (!prev && base.autos.length) evs.push({ fecha: ahora, tipo: 'nuevo', id: a.id, auto: `${a.marca} ${a.modelo} ${a.anio}`, precio: a.precio, moneda: a.moneda });
    if (prev && prev.precio != null && prev.precio !== a.precio) evs.push({ fecha: ahora, tipo: 'precio', id: a.id, auto: `${a.marca} ${a.modelo} ${a.anio}`, antes: prev.precio, precio: a.precio, moneda: a.moneda });
    destino.push(a);
  }
  for (const p of previos) if (!ids.has(p.id)) {
    const dias = Math.round((Date.parse(ahora) - Date.parse(p.alta)) / 864e5);
    evs.push({ fecha: ahora, tipo: 'baja', id: p.id, auto: `${p.marca} ${p.modelo} ${p.anio}`, precio: p.precio, moneda: p.moneda, dias });
  }
  est.push({ ...ag.agencia, estado: 'ok', autos: lista.length, revisado: ahora, actualizado: ahora });
  console.log(`✓ ${ag.agencia.nombre}: ${lista.length} autos`);
}

const limite = Date.now() - 90 * 864e5;
// Las agencias de solo compra no generan novedades en la vista de clientes (se limpian las que se hayan colado antes)
novedades.eventos = [...eventos, ...novedades.eventos].filter(e => Date.parse(e.fecha) > limite && !idsCompra.has(String(e.id).split('-')[0]));
// Las tapas de patentes y carteles (cajas que calcula cubrir.py) se conservan aunque cubrir.py no corra
// después, como en la actualización de la guía CCA: se toman de su caché (cubrir.json) para las fotos que siguen.
const cacheTapas = await leerJSON('radar/data/cubrir.json', {});
const fotosAhora = new Set(autos.flatMap(a => a.fotos || []));
const cubrir = {};
for (const [u, v] of Object.entries(cacheTapas)) if (u !== '_v' && v && v.c && v.c.length && fotosAhora.has(u)) cubrir[u] = v.c;
for (const [u, c] of Object.entries(anterior.cubrir || {})) if (!cubrir[u] && fotosAhora.has(u)) cubrir[u] = c;
await writeFile(STOCK, JSON.stringify({ actualizado: ahora, guia: guia && { fuente: guia.fuente, mes: guia.mes }, agencias: estados, autos, cubrir }, null, 1));
await writeFile(COMPRA, JSON.stringify({ actualizado: ahora, guia: guia && { fuente: guia.fuente, mes: guia.mes }, agencias: estadosCompra, autos: autosCompra }, null, 1));
await writeFile('radar/data/revisar.json', JSON.stringify({ actualizado: ahora, autos: revisar }, null, 1));
await writeFile(NOVEDADES, JSON.stringify(novedades, null, 1));
console.log(`Eventos nuevos: ${eventos.length}`);
if (fallas) process.exit(1);
