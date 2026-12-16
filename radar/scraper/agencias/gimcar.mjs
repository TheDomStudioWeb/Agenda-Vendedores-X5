// GimCar Automotores (Mendoza). Tienda online en Webnode: las tarjetas traen nombre, marca, precio y fotos;
// año, kilometraje y versión salen de la ficha de cada auto (se abre solo para los autos nuevos).
export const agencia = { id: 'gimcar', nombre: 'GimCar Automotores', ciudad: 'Mendoza', web: 'https://www.gimcarautomotores.com/tienda-online/', solo_compra: true };

const BASE = 'https://www.gimcarautomotores.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36';
const MOTOS = /^(ZANELLA|MOTOMEL|GILERA|CORVEN|KELLER|BAJAJ|YAMAHA|KTM|BENELLI|KAWASAKI|ROYAL ENFIELD|BETA|MONDIAL|GUERRERO|ROUSER|VOGE|CF ?MOTO)$/i;
const MAX_FICHAS = 150;
const bajar = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-AR' }, signal: AbortSignal.timeout(45000) }); if (!r.ok) throw new Error(`HTTP ${r.status} en ${u}`); return r.text(); };
const ent = (s) => String(s || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;|&#39;/g, "'").replace(/&nbsp;/g, ' ');
const titulo = (s) => String(s || '').toLowerCase().replace(/(^|[\s-])(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Bmw|Byd|Ds|Gnc|Mg|Ram|Vw|Xls|Xli|Xei|Gli|Sel|Se|Lt|Ltz|Gt|Gti|Tsi|Cvt|At|Mt|4x4|4x2|Ac|Hp|Srv|Srx|Sr|Dx|Gl|Glx|Gx)\b/g, m => m.toUpperCase());

export function tarjetas(html) {
  const out = [];
  for (const m of html.matchAll(/data-wnd_product_item_data="([^"]+)"/g)) {
    try { out.push(JSON.parse(ent(m[1]))); } catch { /* tarjeta rara: se saltea */ }
  }
  return out;
}

export function ficha(html) {
  const txt = ent(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, '\n'));
  const dato = (k) => { const m = txt.match(new RegExp(k + '\\s*:\\s*([^\\n]*)', 'i')); return m ? m[1].trim() : ''; };
  const fotos = [...new Set([...html.matchAll(/class="prd-gal-link[^"]*"[^>]*href="([^"]+)"/g)].map(m => ent(m[1])))];
  return {
    anio: parseInt((dato('A[ÑN]O').match(/(19|20)\d\d/) || [])[0], 10) || null,
    km: parseInt(dato('KILOMETRAJE').replace(/\D/g, ''), 10),
    modelo: dato('MODELO'), version: dato('VERSI[OÓ]N'), combustible: dato('COMBUSTIBLE'), caja: dato('TRANSMISI[OÓ]N'), motor: dato('MOTOR'),
    fotos,
  };
}

export async function leer(previos = []) {
  const crudas = [], vistos = new Set();
  let html = await bajar(`${BASE}/tienda-online/`);
  for (let n = 1; n <= 40; n++) {
    const nuevas = tarjetas(html).filter(t => t.detail_url && !vistos.has(t.detail_url));
    if (!nuevas.length) break;
    nuevas.forEach(t => { vistos.add(t.detail_url); crudas.push(t); });
    const sig = html.match(/href="(\/tienda-online\/p-[a-z0-9]+\/)\d+\/"/);
    if (!sig) break;
    try { html = await bajar(`${BASE}${sig[1]}${n}/`); } catch { break; }
  }
  const anteriores = new Map(previos.map(a => [a.id, a]));
  const autos = [];
  let abiertas = 0;
  for (const t of crudas) {
    const marcaCat = String(t.category || '').trim();
    if (MOTOS.test(marcaCat)) continue;               // el Radar trabaja autos y camionetas
    const id = 'gimcar-' + t.id;
    const nombre = String(t.name || '').trim();
    const marca = titulo(marcaCat || nombre.split(' ')[0]);
    const precio = parseFloat(t.price) > 0 ? Math.round(parseFloat(t.price)) : null;
    const a = {
      id, tipo: 'auto', marca, modelo: '', version: '', anio: null, km: null, combustible: '', caja: '', color: '', equipamiento: '',
      precio, precio_sin_imp: null, moneda: 'ARS',
      fotos: (t.image || []).filter(u => !/\/450\//.test(u)).slice(0, 1),
      url: BASE + t.detail_url, sucursal: 'Mendoza', provincia: 'Mendoza', oportunidad: false, publicado: null, modificado: null,
    };
    // Modelo y versión a partir del nombre de la tarjeta ("TOYOTA ETIOS XLS"), por si la ficha no los trae
    const resto = nombre.toUpperCase().startsWith(marcaCat.toUpperCase() + ' ') ? nombre.slice(marcaCat.length).trim() : nombre;
    a.modelo = titulo(resto.split(' ')[0] || ''); a.version = titulo(resto.split(' ').slice(1).join(' '));
    const prev = anteriores.get(id);
    if (prev && prev.anio && prev.fotos?.length) {
      Object.assign(a, { modelo: prev.modelo || a.modelo, version: prev.version || a.version, anio: prev.anio, km: prev.km, combustible: prev.combustible, caja: prev.caja, fotos: prev.fotos });
    } else if (abiertas < MAX_FICHAS) {
      abiertas++;
      try {
        const f = ficha(await bajar(a.url));
        if (f.modelo) { const m = f.modelo.toUpperCase().startsWith(marcaCat.toUpperCase() + ' ') ? f.modelo.slice(marcaCat.length).trim() : f.modelo; a.modelo = titulo(m); }
        if (f.version) a.version = titulo(f.version);
        a.anio = f.anio; a.km = Number.isFinite(f.km) ? f.km : null;
        a.combustible = titulo(f.combustible); a.caja = /autom/i.test(f.caja) ? 'Automática' : f.caja ? 'Manual' : '';
        if (f.fotos.length) a.fotos = f.fotos;
      } catch { /* queda con lo de la tarjeta; sin año no se publica hasta la próxima lectura */ }
    }
    autos.push(a);
  }
  console.log(`  GimCar: ${autos.length} autos, ${abiertas} fichas abiertas`);
  return autos;
}
