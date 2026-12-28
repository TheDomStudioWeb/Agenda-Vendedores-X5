import { writeFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36';
await mkdir('sondeo/res', { recursive: true });
const log = [];
const simples = {
  'deautos-partner.html': 'https://deautos.com/autos-usados/peugeot-partner',
  'deautos-gol.html': 'https://deautos.com/autos-usados/volkswagen-gol',
  'deautos-goltrend.html': 'https://deautos.com/autos-usados/volkswagen-gol-trend',
  'deautos-mendoza.html': 'https://deautos.com/autos-usados/mendoza',
  'deautos-ficha.html': 'https://deautos.com/auto/peugeot-partner-2021-santa-rosa-987b9f',
  'deautos-busq.md': 'https://deautos.com/.well-known/search?q=Peugeot+Partner',
  'deautos-robots.txt': 'https://deautos.com/robots.txt',
  'deautos-sitemap.xml': 'https://deautos.com/sitemap.xml',
  'deautos-terminos.html': 'https://deautos.com/terminos',
  'olmos.html': 'https://olmosautomotores.github.io/',
  'autocosmos.html': 'https://www.autocosmos.com.ar/auto/usado/peugeot/partner',
  'carone-robots.txt': 'https://www.carone.com.ar/robots.txt',
  'yacopini-robots.txt': 'https://www.yacopini.com.ar/robots.txt',
};
await Promise.all(Object.entries(simples).map(async ([f, u]) => {
  try { const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-AR' }, signal: AbortSignal.timeout(40000) });
    const t = await r.text(); log.push(`${r.status} ${t.length} ${u} -> ${r.url}`); await writeFile('sondeo/res/' + f, t.slice(0, 3e6));
  } catch (e) { log.push(`FALLA ${u} ${e.message} ${e.cause?.code || ''}`); }
}));
const b = await chromium.launch();
for (const [n, u] of [['yacopini', 'https://www.yacopini.com.ar/usados/'], ['yacopini2', 'https://territorioyacopini.com.ar/usados/usados-sin-rodar'], ['carone', 'https://www.carone.com.ar/'], ['carone-usados', 'https://www.carone.com.ar/usados']]) {
  const c = await b.newContext({ userAgent: UA, locale: 'es-AR' }); const p = await c.newPage(); let k = 0;
  p.on('response', async r => { try { if (/json/.test(r.headers()['content-type'] || '') && !/google|facebook/.test(r.url())) { const t = await r.text(); log.push(`  xhr ${r.request().method()} ${r.status()} ${t.length} ${r.url()} ${(r.request().postData() || '').slice(0, 600)}`); await writeFile(`sondeo/res/${n}-xhr${k++}.json`, t.slice(0, 1e6)); } } catch {} });
  try { const r = await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 45000 }); await p.waitForTimeout(9000);
    log.push(`${r.status()} nav ${u} -> ${p.url()}`); await writeFile(`sondeo/res/${n}.html`, await p.content());
    await writeFile(`sondeo/res/${n}-links.txt`, [...new Set(await p.$$eval('a', a => a.map(x => x.href)))].join('\n')); await p.screenshot({ path: `sondeo/res/${n}.png` });
  } catch (e) { log.push(`FALLA nav ${u} ${e.message.slice(0, 200)}`); }
  await c.close();
}
await b.close(); await writeFile('sondeo/res/log.txt', log.join('\n')); console.log(log.join('\n'));
