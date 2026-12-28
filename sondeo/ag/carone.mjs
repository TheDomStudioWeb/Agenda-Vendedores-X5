// Car One (Buenos Aires: Tortuguitas y San Martín). El catálogo se pide al mismo servicio que usa su página «Comprar → Usados».
export const agencia = { id: 'carone', nombre: 'Car One', ciudad: 'Buenos Aires', web: 'https://carone.com.ar/comprar?carOptions=usados', solo_compra: true };

const API = 'https://carone.com.ar/api/graphql', USADOS = 2, POR_PAGINA = 50;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36';
const CONSULTA = `query GetProductsCard($q: String!, $pageSize: Int!, $currentPage: Int!, $filter: ProductAttributeFilterInput, $sort: ProductAttributeSortInput) {
  products(search: $q, pageSize: $pageSize, currentPage: $currentPage, filter: $filter, sort: $sort) {
    total_count
    items { id name url_key carone_marca_data { label } carone_modelo_data { label } carone_version_description carone_year carone_mileage
      carone_transmission_data { label } price_range { maximum_price { final_price { currency value } } } carone_spyne_images { angle url } color_data { name } }
  }
}`;
const titulo = (s) => String(s || '').toLowerCase().replace(/(^|[\s-])(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/^(Bmw|Byd|Ds|Mg|Ram|Gwm)\b/, m => m.toUpperCase());

export function armar(p) {
  const precio = p.price_range?.maximum_price?.final_price || {};
  return {
    id: 'carone-' + p.id, tipo: 'auto', marca: titulo(p.carone_marca_data?.label), modelo: titulo(p.carone_modelo_data?.label), version: String(p.carone_version_description || '').trim(),
    anio: +p.carone_year || null, km: Number.isFinite(p.carone_mileage) ? p.carone_mileage : null, combustible: '',
    caja: /autom/i.test((p.carone_transmission_data?.label || '').normalize('NFD').replace(/[̀-ͯ]/g, '')) ? 'Automática' : p.carone_transmission_data?.label ? 'Manual' : '',
    color: titulo(p.color_data?.[0]?.name), equipamiento: '',
    precio: precio.value > 0 ? precio.value : null, precio_sin_imp: null, moneda: precio.currency === 'USD' ? 'USD' : 'ARS',
    fotos: (p.carone_spyne_images || []).map(f => f.url).filter(Boolean).slice(0, 6),
    url: 'https://carone.com.ar/comprar/usados/' + p.url_key, sucursal: '', provincia: 'Buenos Aires', oportunidad: false, publicado: null, modificado: null,
  };
}

export async function leer() {
  const autos = new Map();
  for (let n = 1, total = 1; n <= 20 && (n - 1) * POR_PAGINA < total; n++) {
    const r = await fetch(API, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/json', 'Accept-Language': 'es-AR' }, signal: AbortSignal.timeout(45000),
      body: JSON.stringify({ operationName: 'GetProductsCard', query: CONSULTA, variables: { q: '', pageSize: POR_PAGINA, currentPage: n, sort: { created_at: 'DESC' }, filter: { stock_status: { eq: 'IN_STOCK' }, carone_tags_arg: { in: [USADOS] } } } }) });
    if (!r.ok) throw new Error(`HTTP ${r.status} en ${API}`);
    const d = await r.json();
    if (!d.data?.products) throw new Error('Car One: ' + (d.errors?.[0]?.message || 'respuesta sin productos'));
    total = d.data.products.total_count;
    d.data.products.items.forEach(p => autos.set(p.id, armar(p)));
  }
  return [...autos.values()];
}
