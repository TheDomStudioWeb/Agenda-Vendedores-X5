// Prueba de acceso a fuentes nuevas del Radar desde los servidores de GitHub (no guarda nada).
// Para cada dirección: lectura simple y con navegador real. Muestra código, título y cuántos avisos parece tener.
import { chromium } from 'playwright';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const DR = 'https://www.deruedas.com.ar';
const FUENTES = [
  ['DeRuedas búsqueda interna', `${DR}/busCraw.asp?weNeed=divBusqueda&pag=1&mostrarRegistros=90&marca=Volkswagen&modelo=Volkswagen%3AGol%20Trend&provincia=1&segmento=0`, { Referer: `${DR}/precio/Autos/Usados/Volkswagen/Volkswagen:Gol-Trend/Mendoza`, 'X-Requested-With': 'XMLHttpRequest' }],
  ['DeRuedas página pública', `${DR}/precio/Autos/Usados/Volkswagen/Volkswagen:Gol-Trend/Mendoza`],
  ['DeRuedas agencia 231 (¿Motul?)', `${DR}/bus.asp?codUsr=231`],
  ['DeRuedas agencia 19717 (¿Motul?)', `${DR}/bus.asp?codUsr=19717`],
  ['DeRuedas agencia 29536 (¿GimCar?)', `${DR}/bus.asp?codUsr=29536`],
  ['DeRuedas agencia 14671 (¿Briones?)', `${DR}/bus.asp?codUsr=14671`],
  ['DeRuedas agencia 111 (¿Giumati?)', `${DR}/bus.asp?codUsr=111`],
  ['DeRuedas agencia 227328 (¿Giumati?)', `${DR}/bus.asp?codUsr=227328`],
  ['Autocosmos Yacopini', 'https://www.autocosmos.com.ar/chevroletyacopini/autos?c=1'],
  ['Autocosmos Giumati', 'https://www.autocosmos.com.ar/giumatiautomotores/autos'],
  ['Kavak usados', 'https://www.kavak.com/ar/usados'],
  ['Kavak San Martín (Mendoza)', 'https://www.kavak.com/ar/usados/kavak-san-martin'],
  ['Toyota Usados', 'https://www.toyotausados.com.ar/'],
];
const pistas = (html) => ({
  titulo: (html.match(/<title[^>]*>([^<]*)</i) || [])[1]?.trim().slice(0, 80) || '',
  deruedas: html.split('<div id="car_').length - 1,
  autocosmos: html.split('listing-card').length - 1,
  schemaCar: (html.match(/schema\.org\/(Car|Vehicle)/g) || []).length,
  nextData: html.includes('__NEXT_DATA__'),
  bloqueo: /cf-chl|captcha|Attention Required|Access denied|Just a moment/i.test(html.slice(0, 20000)),
  largo: html.length,
});
const filas = [];
const navegador = await chromium.launch();
const ctx = await navegador.newContext({ userAgent: UA, locale: 'es-AR' });
for (const [nombre, url, extra] of FUENTES) {
  const fila = { nombre, url };
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-AR,es;q=0.9', Accept: 'text/html,*/*', ...(extra || {}) }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
    const t = await r.text();
    fila.simple = { codigo: r.status, ...pistas(t) };
  } catch (e) { fila.simple = { error: String(e.message || e).slice(0, 80) }; }
  if (!extra) {
    const pg = await ctx.newPage();
    try {
      const r = await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await pg.waitForTimeout(4000);
      const t = await pg.content();
      fila.navegador = { codigo: r ? r.status() : null, ...pistas(t), url_final: pg.url().slice(0, 100) };
    } catch (e) { fila.navegador = { error: String(e.message || e).slice(0, 80) }; }
    await pg.close();
  }
  filas.push(fila);
  console.log(JSON.stringify(fila));
}
await navegador.close();
