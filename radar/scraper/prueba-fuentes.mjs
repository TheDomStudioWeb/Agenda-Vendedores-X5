// Prueba 3: muestra cómo viene un aviso en el micrositio de una agencia y en el listado de usados de Mendoza (no guarda nada).
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const bajar = async (u) => (await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-AR' }, signal: AbortSignal.timeout(30000) })).text();
const limpio = (s) => s.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/\s+/g, ' ').slice(0, 2500);
for (const u of ['https://www.autocosmos.com.ar/giumatiautomotores/autos?c=1', 'https://www.autocosmos.com.ar/chevroletyacopini/autos?c=1', 'https://www.autocosmos.com.ar/auto/usado?pr=312']) {
  const html = await bajar(u);
  const cards = html.split('<article class="card listing-card').slice(1);
  console.log('### ' + u + ' · tarjetas: ' + cards.length);
  console.log('MUESTRA1 ' + limpio(cards[0] || html.slice(0, 2500)));
  const conLogo = cards.find(c => /logo/i.test(c.split('</article>')[0]));
  if (conLogo) console.log('MUESTRA_LOGO ' + limpio(conLogo.split('</article>')[0]));
  const nav = html.match(/<a[^>]+href="[^"]*(c=1|usad)[^"]*"[^>]*>[^<]{0,40}</g) || [];
  console.log('ENLACES ' + nav.slice(0, 12).join(' | '));
}
