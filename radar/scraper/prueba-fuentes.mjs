// Prueba 2: qué agencias de Mendoza publican usados en Autocosmos y con qué micrositio (no guarda nada).
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const bajar = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-AR' }, signal: AbortSignal.timeout(30000) }); return { codigo: r.status, html: await r.text() }; };
const agencias = new Map();
for (let p = 1; p <= 40; p++) {
  const { codigo, html } = await bajar(`https://www.autocosmos.com.ar/auto/usado?pr=312${p > 1 ? '&pidx=' + p : ''}`);
  const cards = html.split('<article class="card listing-card').slice(1);
  if (codigo !== 200 || !cards.length) { console.log('fin en página', p, codigo); break; }
  for (const c of cards) {
    const b = c.split('</article>')[0];
    const logo = b.match(/listing-card__logoimg[\s\S]*?alt="Logo ([^"]+)"/);
    const sitio = b.match(/href="\/([a-z0-9-]+)\/(?:autos|usado|nuevo)[^"]*"/) || b.match(/href="https:\/\/www\.autocosmos\.com\.ar\/([a-z0-9-]+)\/(?:autos|usado)/);
    const ciudad = (b.match(/listing-card__city[^>]*>([^<]*)</) || [])[1] || '';
    const k = logo ? logo[1].trim() : '(particular)';
    const a = agencias.get(k) || { n: 0, sitio: '', ciudades: new Set() };
    a.n++; if (sitio && !a.sitio) a.sitio = sitio[1]; if (ciudad) a.ciudades.add(ciudad.trim());
    agencias.set(k, a);
  }
}
const lista = [...agencias.entries()].sort((x, y) => y[1].n - x[1].n);
for (const [k, a] of lista) console.log(JSON.stringify({ agencia: k, avisos: a.n, micrositio: a.sitio, ciudades: [...a.ciudades].slice(0, 3) }));
for (const s of ['automotoresmotultiburcio', 'chevroletyacopini', 'giumatiautomotores']) {
  for (const q of ['autos?c=1', 'usado', 'autos']) {
    try { const { codigo, html } = await bajar(`https://www.autocosmos.com.ar/${s}/${q}`); console.log(JSON.stringify({ micrositio: s, ruta: q, codigo, autos: html.split('<article class="card listing-card').length - 1, usados: (html.match(/listing-card__year/g) || []).length })); } catch (e) { console.log(s, q, 'error', e.message); }
  }
}
