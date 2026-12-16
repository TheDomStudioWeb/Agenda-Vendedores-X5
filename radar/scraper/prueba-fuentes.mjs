// Prueba: baja el HTML de los catálogos de GimCar, Autoferia Lorenzo y Franco para armar sus lectores (no guarda nada en el repo).
import { mkdir, writeFile } from 'node:fs/promises';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const URLS = {
  gimcar_lista: 'https://www.gimcarautomotores.com/tienda-online/',
  gimcar_p2: 'https://www.gimcarautomotores.com/tienda-online/p-k1mdyxmg/1/',
  gimcar_ficha: 'https://www.gimcarautomotores.com/p/toyota-etios-xls/',
  lorenzo_lista: 'https://autoferialorenzo.com/usados',
  lorenzo_ficha: 'https://autoferialorenzo.com/vehiculo/6112/toyota_corolla_2_0_xei_cvt',
  franco_inv: 'https://francoautomotores.com/inventory/',
  franco_ficha: 'https://francoautomotores.com/listing/hyundai-tucson-2011/',
  franco_api: 'https://francoautomotores.com/wp-json/wp/v2/types',
  franco_listings: 'https://francoautomotores.com/wp-json/wp/v2/listings?per_page=3',
  franco_sitemap: 'https://francoautomotores.com/wp-sitemap.xml',
};
await mkdir('muestras', { recursive: true });
for (const [k, u] of Object.entries(URLS)) {
  try {
    const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-AR' }, redirect: 'follow', signal: AbortSignal.timeout(40000) });
    const t = await r.text();
    await writeFile(`muestras/${k}.html`, t);
    console.log(k, r.status, t.length, r.url);
  } catch (e) { console.log(k, 'ERROR', e.message); }
}
