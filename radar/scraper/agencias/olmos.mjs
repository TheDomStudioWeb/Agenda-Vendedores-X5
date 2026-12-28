// Olmos Automotores (Mendoza). Página propia con una tarjeta por auto; los vendidos no llevan precio y se saltean.
export const agencia = { id: 'olmos', nombre: 'Olmos Automotores', ciudad: 'Mendoza', web: 'https://olmosautomotores.github.io/', solo_compra: true };

const BASE = 'https://olmosautomotores.github.io/';
const txt = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const MARCAS_DOBLES = /^(alfa romeo|land rover|mercedes benz|great wall)\b/i;

export function tarjetas(html) {
  const autos = [];
  for (const m of html.matchAll(/<a class="card"[^>]*href="(a\/([^"\/]+)\/)"([^>]*)>([\s\S]*?)<\/a>/g)) {
    const [, href, slug, attrs, b] = m;
    const h3 = txt((b.match(/<h3>([\s\S]*?)<\/h3>/) || [])[1]);
    const precio = (b.match(/class="price">([\s\S]*?)<\/span>/) || [])[1] || '';
    const valor = parseInt(txt(precio).replace(/\D/g, ''), 10);
    if (!h3 || !(valor > 0)) continue;
    const marca = (h3.match(MARCAS_DOBLES) || [h3.split(' ')[0]])[0];
    const specs = [...((b.match(/class="specs">([\s\S]*?)<\/div>/) || [])[1] || '').matchAll(/<span>([\s\S]*?)<\/span>/g)].map(x => txt(x[1]));
    const foto = (b.match(/<img src="([^"]+)"/) || [])[1];
    autos.push({
      id: 'olmos-' + slug, tipo: 'auto', marca, modelo: h3.slice(marca.length).trim(), version: txt((b.match(/class="ver">([\s\S]*?)<\/div>/) || [])[1]),
      anio: parseInt((attrs.match(/data-anio="(\d+)"/) || [])[1], 10) || null, km: parseInt((attrs.match(/data-km="(\d+)"/) || [])[1] ?? '', 10),
      combustible: specs[3] || '', caja: /autom/i.test(specs[2] || '') ? 'Automática' : specs[2] ? 'Manual' : '', color: '', equipamiento: '',
      precio: valor, precio_sin_imp: null, moneda: /U\$S|USD|US\$/i.test(precio) ? 'USD' : 'ARS',
      fotos: foto ? [new URL(foto, BASE).href] : [], url: BASE + href, sucursal: 'Mendoza', provincia: 'Mendoza', oportunidad: false, publicado: null, modificado: null,
    });
    const a = autos[autos.length - 1]; if (!Number.isFinite(a.km)) a.km = null;
  }
  return autos;
}

export async function leer() {
  const r = await fetch(BASE, { signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} en ${BASE}`);
  return tarjetas(await r.text());
}
