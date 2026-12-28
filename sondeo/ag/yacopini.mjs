// Territorio Yacopini (Mendoza). La página de usados carga su stock desde un servicio propio que devuelve todos los autos juntos.
export const agencia = { id: 'yacopini', nombre: 'Yacopini Usados', ciudad: 'Mendoza', web: 'https://www.yacopini.com.ar/usados/', solo_compra: true };

const STOCK = 'https://sistema.yacopini.com.ar/intranet/webservice/v2/used/vehicle';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36';
const titulo = (s) => String(s || '').toLowerCase().replace(/(^|[\s-])(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Bmw|Byd|Ds|Mg|Ram|Cvt|At|Mt|Tsi|Cd|Xle|Xei|Gli|Lt|Ltz)\b/g, m => m.toUpperCase());

export function armar(v) {
  // name = modelo + versión («208 feline tiptronic 1.6l»); a veces el modelo viene repetido («taos taos comfortline»)
  const nombre = String(v.name || '').trim(), version = String(v.version || '').trim();
  const modelo = (version && nombre.endsWith(version) ? nombre.slice(0, -version.length).trim() : '') || nombre.split(' ')[0] || '';
  const resto = version.toLowerCase().startsWith(modelo.toLowerCase() + ' ') ? version.slice(modelo.length).trim() : version;
  return {
    id: 'yacopini-' + v.id, tipo: 'auto', marca: titulo(v.brand), modelo: titulo(modelo), version: titulo(resto),
    anio: parseInt(v.year, 10) || null, km: Number.isFinite(+v.km) ? +v.km : null, combustible: titulo(v.engine),
    caja: /\b(at\d?|\dat|aut|cvt\w*|tiptronic|dsg|dct)\b/i.test(nombre) ? 'Automática' : '', color: titulo(v.color), equipamiento: '',
    precio: +v.price > 0 ? +v.price : null, precio_sin_imp: null, moneda: /d[oó]lar|usd/i.test(v.currency || '') ? 'USD' : 'ARS',
    fotos: (v.images || []).filter(u => /\.(jpe?g|png|webp)$/i.test(u)),   // la última suele venir sin archivo
    url: 'https://www.yacopini.com.ar/usados/usado/' + v.id, sucursal: titulo(v.location), provincia: 'Mendoza',
    oportunidad: false, publicado: null, modificado: null,
  };
}

export async function leer() {
  const r = await fetch(STOCK, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-AR' }, signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} en ${STOCK}`);
  return (await r.json()).data.map(armar);
}
