import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { cruzar } from './ag/guia.mjs';
await mkdir('sondeo/res', { recursive: true });
const log = [], guia = JSON.parse(await readFile('sondeo/ag/guia-cca.json', 'utf8'));
for (const n of ['yacopini', 'carone', 'olmos']) try {
  const m = await import(`./ag/${n}.mjs`); const l = await m.leer(); const f = (p) => l.filter(p).length;
  log.push(`${n}: ${l.length} autos, sin año ${f(a => !a.anio)}, sin foto ${f(a => !a.fotos.length)}, sin km ${f(a => a.km == null)}, sin precio ${f(a => !a.precio)}, km<100 ${f(a => a.km < 100)}, con guia ${f(a => cruzar(a, guia))}, ids ${new Set(l.map(a => a.id)).size}`);
  log.push(...l.slice(0, 400).map(a => `   ${a.marca}|${a.modelo}|${a.version}|${a.anio}|${a.km}|${a.precio} ${a.moneda}|${a.caja}|${cruzar(a, guia)?.mejor?.version || (cruzar(a, guia) ? 'mediana' : 'SIN GUIA')}`));
  await writeFile(`sondeo/res/${n}.json`, JSON.stringify(l.slice(0, 3), null, 1));
} catch (e) { log.push(`FALLA ${n} ${e.message}`); }
const b = await chromium.launch(); const B = 'https://autos.mercadolibre.com.ar/';
await Promise.all(['peugeot/partner/', 'peugeot/partner/_VEHICLE*YEAR_2020-2022', 'peugeot/partner/_YearRange_2020-2022', 'peugeot/partner/mendoza/_VEHICLE*YEAR_2020-2022', 'volkswagen/gol-trend/capital-federal/'].map(async u => {
  const c = await b.newContext({ locale: 'es-AR' }); const p = await c.newPage();
  try { const r = await p.goto(B + u, { waitUntil: 'domcontentloaded', timeout: 40000 }); await p.waitForTimeout(3000); log.push(`ML ${u} ${r.status()} ${p.url()} | ${await p.title()} | ${(await p.innerText('body')).replace(/\s+/g, ' ').slice(0, 900)}`); } catch (e) { log.push('ML FALLA ' + u + e.message.slice(0, 100)); }
}));
await b.close(); await writeFile('sondeo/res/log.txt', log.join('\n'));
