// Autoferia Lorenzo (Guaymallén y San Rafael, Mendoza; San Luis). Sistema UltraIT: cada tarjeta trae los datos
// en formato schema.org (marca, modelo, versión, año, precio) y el kilometraje en el texto. Las páginas se piden por POST.
export const agencia = { id: 'lorenzo', nombre: 'Autoferia Lorenzo', ciudad: 'Mendoza', web: 'https://autoferialorenzo.com/usados', solo_compra: true };

const BASE = 'https://autoferialorenzo.com/usados';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36';
const MAX_FICHAS = 150;
const SUC = { 'guaymall': ['Guaymallén', 'Mendoza'], 'san rafael': ['San Rafael', 'Mendoza'], 'san luis': ['San Luis', 'San Luis'] };
const ent = (s) => String(s || '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
const titulo = (s) => String(s || '').toLowerCase().replace(/(^|[\s-])(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Bmw|Byd|Ds|Gnc|Mg|Ram|Vw|Xls|Xli|Xei|Gli|Sel|Se|Lt|Ltz|Gt|Gti|Tsi|Thp|Cvt|At|Mt|4x4|4x2|Hp|Srv|Srx|Sr|Dx|Gl|Glx|Gx|Ii|Iii|L\d+|\d+p)\b/g, m => m.toUpperCase());
const pedir = async (pagina) => {
  const r = await fetch(BASE, { method: pagina > 1 ? 'POST' : 'GET', headers: { 'User-Agent': UA, 'Accept-Language': 'es-AR', ...(pagina > 1 ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
    body: pagina > 1 ? new URLSearchParams({ page: String(pagina), orderBy: '0' }) : undefined, signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} en la página ${pagina}`);
  return r.text();
};

export function tarjetas(html) {
  const out = [];
  const partes = html.split('<article class="vehiculo-card"').slice(1);
  for (const p of partes) {
    const meta = (k) => ent((p.match(new RegExp(`itemprop="${k}" content="([^"]*)"`)) || [])[1] || '').trim();
    const url = meta('url');
    const despues = p.split('</article>')[1] || '';
    const foto = (despues.match(/<img[^>]*src="([^"]+)"/) || [])[1] || '';
    const kmAnio = despues.match(/<p>\s*([\d.]+)\s*\|\s*((?:19|20)\d\d)/);
    const lugar = ent((despues.match(/bi-geo-alt"><\/i>\s*([^<]+)</) || [])[1] || '').trim();
    out.push({ url, marca: meta('brand'), modelo: meta('model'), version: meta('vehicleConfiguration'), anio: parseInt(meta('vehicleModelDate'), 10) || (kmAnio ? +kmAnio[2] : null),
      precio: parseFloat(meta('price')) || null, moneda: /u\$s|usd/i.test(meta('priceCurrency')) ? 'USD' : 'ARS', km: kmAnio ? parseInt(kmAnio[1].replace(/\./g, ''), 10) : null, foto, lugar });
  }
  return out;
}

export async function leer(previos = []) {
  const crudas = [], vistos = new Set();
  for (let n = 1; n <= 30; n++) {
    const nuevas = tarjetas(await pedir(n)).filter(t => t.url && !vistos.has(t.url));
    if (!nuevas.length) break;
    nuevas.forEach(t => { vistos.add(t.url); crudas.push(t); });
  }
  const anteriores = new Map(previos.map(a => [a.id, a]));
  const autos = [];
  let abiertas = 0;
  for (const t of crudas) {
    const id = 'lorenzo-' + ((t.url.match(/\/vehiculo\/(\d+)/) || [])[1] || t.url);
    const suc = Object.keys(SUC).find(k => t.lugar.toLowerCase().includes(k));
    const a = {
      id, tipo: 'auto', marca: titulo(t.marca), modelo: titulo(t.modelo), version: titulo(t.version), anio: t.anio, km: t.km,
      combustible: '', caja: /\b(at|cvt|aut|tiptronic|dsg)\b/i.test(t.version) ? 'Automática' : '', color: '', equipamiento: '',
      precio: t.precio, precio_sin_imp: null, moneda: t.moneda,
      // «NUEVOS INGRESOS» es un cartel genérico de la agencia, no una foto del auto: sin fotos reales no se publica
      fotos: t.foto && !/NUEVOS INGRESOS/i.test(t.foto) ? [encodeURI(t.foto.replace('/products/th-', '/products/'))] : [],
      url: t.url, sucursal: suc ? SUC[suc][0] : (t.lugar || 'Mendoza'), provincia: suc ? SUC[suc][1] : 'Mendoza',
      oportunidad: false, publicado: null, modificado: null,
    };
    const prev = anteriores.get(id);
    if (prev && prev.fotos?.length > 1) { a.fotos = prev.fotos; a.color = prev.color || ''; a.combustible = prev.combustible || ''; }
    else if (abiertas < MAX_FICHAS) {
      abiertas++;
      try {
        const r = await fetch(t.url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-AR' }, signal: AbortSignal.timeout(45000) });
        const h = await r.text();
        const fotos = [...new Set([...h.matchAll(/(?:src|href|data-src)="(https:\/\/cdn\.asofix\.com\/[^"]+\/products\/(?!th-)[^"]+)"/g)].map(m => encodeURI(ent(m[1]))))];
        const reales = fotos.filter(u => !/NUEVOS%20INGRESOS/i.test(u));
        if (reales.length) a.fotos = reales;
        const txt = ent(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, '\n')).split('\n').map(x => x.trim()).filter(Boolean);
        const dato = (k) => { const i = txt.findIndex(x => x.toLowerCase() === k); return i >= 0 ? txt[i + 1] : ''; };
        a.combustible = titulo(dato('combustible:')); a.color = titulo(dato('color:'));
      } catch { /* queda con la foto de la tarjeta */ }
    }
    autos.push(a);
  }
  console.log(`  Autoferia Lorenzo: ${autos.length} autos, ${abiertas} fichas abiertas`);
  return autos;
}
