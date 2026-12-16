// Franco Automotores (Mendoza). WordPress con el tema Motors: la lista de autos sale del mapa del sitio
// (wp-sitemap-posts-listings) y cada ficha trae título, precio, tabla de datos y galería.
export const agencia = { id: 'franco', nombre: 'Franco Automotores', ciudad: 'Mendoza', web: 'https://francoautomotores.com/inventory/', solo_compra: true };

const BASE = 'https://francoautomotores.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36';
// Con reintento: el servidor de la agencia a veces corta la conexión
const bajar = async (u, intentos = 3) => {
  for (let i = 1; ; i++) {
    try { const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-AR', Accept: 'text/html,application/xml,*/*' }, signal: AbortSignal.timeout(45000) }); if (!r.ok) throw new Error(`HTTP ${r.status} en ${u}`); return await r.text(); }
    catch (e) { if (i >= intentos) throw new Error(`${e.message}${e.cause ? ' (' + (e.cause.code || e.cause.message) + ')' : ''}`); await new Promise(r => setTimeout(r, 3000 * i)); }
  }
};
const ent = (s) => String(s || '').replace(/&#8211;/g, '-').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/\s+/g, ' ').trim();
const titulo = (s) => String(s || '').replace(/(^|[\s-])(\S)/g, (m, a, b) => a + b.toUpperCase());

export function ficha(html, url) {
  const nombre = ent((html.match(/<h1[^>]*stm_listing_title[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '');
  const tabla = {};
  for (const m of html.matchAll(/<td class="t-label">([^<]*)<\/td><td class="t-value[^"]*">([^<]*)<\/td>/g)) tabla[ent(m[1]).toLowerCase()] = ent(m[2]);
  const precioTxt = ent((html.match(/single-regular-price[^>]*>\s*<span[^>]*>([^<]*)</) || [])[1] || '');
  const valor = parseInt(precioTxt.replace(/\D/g, ''), 10) || null;
  const fotos = [...new Set([...html.matchAll(/<a href="([^"]+)" class="stm_fancybox" rel="stm-car-gallery"/g)].map(m => m[1]))];
  const anio = parseInt(tabla['año'], 10) || parseInt((nombre.match(/\b(19|20)\d\d\b/) || [])[0], 10) || null;
  const palabras = nombre.replace(/\b(19|20)\d\d\b/, '').trim().split(/\s+/);
  return {
    id: 'franco-' + url.replace(/\/+$/, '').split('/').pop(), tipo: 'auto',
    marca: titulo(palabras[0] || ''), modelo: titulo(palabras[1] || ''), version: palabras.slice(2).join(' '),
    anio, km: null, combustible: tabla['combustible'] || '', caja: /autom/i.test(tabla['transmisión'] || '') ? 'Automática' : tabla['transmisión'] ? 'Manual' : '',
    color: tabla['color exterior'] || '', equipamiento: '',
    // El sitio publica en dólares sin aclararlo: un valor chico (menos de un millón) es en dólares
    precio: valor, precio_sin_imp: null, moneda: valor && valor < 1000000 ? 'USD' : 'ARS',
    fotos, url, sucursal: 'Mendoza', provincia: 'Mendoza', oportunidad: false, publicado: null, modificado: null,
  };
}

export async function leer() {
  const mapa = await bajar(`${BASE}/wp-sitemap-posts-listings-1.xml`);
  const urls = [...new Set([...mapa.matchAll(/<loc>([^<]+\/listing\/[^<]+)<\/loc>/g)].map(m => m[1]))];
  const autos = [];
  for (const u of urls.slice(0, 300)) {
    try { autos.push(ficha(await bajar(u), u)); } catch { /* ficha caída: se saltea */ }
    await new Promise(r => setTimeout(r, 400));
  }
  console.log(`  Franco: ${autos.length} autos de ${urls.length} fichas`);
  return autos;
}
