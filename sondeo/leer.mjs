import { writeFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36';
await mkdir('sondeo/res', { recursive: true });
const log = [];
for (const m of ['toyota-hilux', 'ford-ka', 'citroen-c4-cactus', 'mercedes-benz-sprinter', 'chevrolet-corsa-classic', 'volkswagen-inventado', 'fiat-cronos/mendoza', 'peugeot-208', 'renault-duster-oroch'])
  { const r = await fetch('https://deautos.com/autos-usados/' + m, { headers: { 'User-Agent': UA } }); const t = await r.text(); log.push(`${r.status} ${m} ${r.url} cards=${(t.match(/class="card card-link"/g) || []).length} ${(t.match(/<title>.*?<\/title>/) || [])[0]}`); if (/208|cactus|cronos/.test(m)) await writeFile(`sondeo/res/deautos-${m.replace('/', '_')}.html`, t); }
const b = await chromium.launch();
await Promise.all([['yaco-ficha', 'https://www.yacopini.com.ar/usados/usado/3536'], ['yaco-lista', 'https://www.yacopini.com.ar/usados/'], ['carone-lista', 'https://carone.com.ar/comprar?carOptions=usados'], ['carone-lista2', 'https://carone.com.ar/comprar?carOptions=used']].map(async ([n, u]) => {
  const c = await b.newContext({ userAgent: UA, locale: 'es-AR' }); const p = await c.newPage(); let k = 0;
  p.on('response', async r => { try { const ct = r.headers()['content-type'] || ''; if (/xhr|fetch/.test(r.request().resourceType()) && !/google|facebook|youtube|botmaker|clarity|hotjar/.test(r.url())) { const t = await r.text(); const id = `${n}-${k++}`; log.push(`${id} ${r.request().method()} ${r.status()} ${ct} ${t.length} ${r.url()}`); await writeFile(`sondeo/res/${id}.txt`, r.url() + '\n' + (r.request().postData() || '') + '\n' + t.slice(0, 1e6)); } } catch {} });
  try { await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 45000 }); await p.waitForTimeout(9000); await writeFile(`sondeo/res/${n}.html`, await p.content()); await writeFile(`sondeo/res/${n}.innertext.txt`, await p.innerText('body')); } catch (e) { log.push(`FALLA ${n} ${e.message.slice(0, 200)}`); }
}));
await b.close(); await writeFile('sondeo/res/log.txt', log.join('\n'));
