/**
 * X5 Cuyo · Radar de Usados — Buscador de compra
 * Busca un modelo en sitios públicos de compraventa (DeRuedas, Autocosmos y DeAutos) y devuelve los autos encontrados.
 *
 * Instalación (una sola vez):
 *  1. script.google.com → Nuevo proyecto → pegar este archivo completo.
 *  2. Implementar → Nueva implementación → Tipo: Aplicación web.
 *     Ejecutar como: Yo · Quién tiene acceso: Cualquier persona → Implementar → Autorizar.
 *  3. Copiar la URL que termina en /exec y pegarla en el Radar (pestaña Compra → Conectar buscador).
 *
 * Uso: .../exec?marca=Volkswagen&modelo=Gol Trend&provincia=Mendoza&desde=2014&hasta=2016
 *
 * v2 (16/12/2026): DeRuedas empezó a rechazar con HTTP 403 su búsqueda interna desde los servidores de Google.
 *   Ahora se pide como lo pide su propia página (Referer y X-Requested-With) y, si igual la rechaza,
 *   se lee la página pública de resultados (/precio/Autos/Usados/...). Para ver qué responde DeRuedas,
 *   elegí la función probarDeRuedas arriba y tocá Ejecutar: el registro muestra el código de cada intento.
 *
 * v3 (28/12/2026): si un sitio está caído (Autocosmos dejó de responder: «DNS error»), se informa como
 *   «sitio caído» y la búsqueda sigue con los demás. Antes cortaba todo y el Radar mostraba «Failed to fetch».
 *   Se suma DeAutos.com, que reúne avisos de MercadoLibre, Autocosmos, Kavak y particulares.
 */

var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
var DR_PROV = { 'mendoza': 1, 'buenos aires': 2, 'cordoba': 6, 'san juan': 17, 'san luis': 18 };
var AC_PROV = {
  'buenos aires': 301, 'catamarca': 302, 'chaco': 303, 'chubut': 304, 'cordoba': 305, 'corrientes': 306, 'entre rios': 307,
  'formosa': 308, 'jujuy': 309, 'la pampa': 310, 'la rioja': 311, 'mendoza': 312, 'misiones': 313, 'neuquen': 314,
  'rio negro': 315, 'salta': 316, 'san juan': 317, 'san luis': 318, 'santa cruz': 319, 'santa fe': 320,
  'santiago del estero': 321, 'tierra del fuego': 322, 'tucuman': 323, 'caba': 324, 'amba': 374
};

function doGet(e) {
  var p = (e && e.parameter) || {};
  var q = {
    marca: limpiarNombre_(p.marca), modelo: limpiarNombre_(p.modelo),
    provincia: sinTildes_(String(p.provincia || '').toLowerCase().trim()),
    desde: parseInt(p.desde, 10) || 0, hasta: parseInt(p.hasta, 10) || 0
  };
  if (!q.marca || !q.modelo) return json_({ ok: false, error: 'Falta marca o modelo' });
  var clave = 'b3:' + [q.marca, q.modelo, q.provincia, q.desde, q.hasta].join('|').toLowerCase();
  var cache = CacheService.getScriptCache();
  var guardado = cache.get(clave);
  if (guardado && !p.fresco) return ContentService.createTextOutput(guardado).setMimeType(ContentService.MimeType.JSON);
  var r;
  // Un error sin atrapar devuelve una página HTML que el navegador bloquea («Failed to fetch»): siempre se contesta en JSON
  try { r = buscar_(q, descargar_); } catch (err) { return json_({ ok: false, error: String((err && err.message) || err) }); }
  var txt = JSON.stringify(r);
  // Con un sitio caído se guarda solo 2 minutos, para volver a probar pronto
  var caido = r.fuentes.some(function (f) { return f.errores.indexOf('sitio caído') >= 0; });
  if (txt.length < 95000) cache.put(clave, txt, caido ? 120 : 1800);
  return ContentService.createTextOutput(txt).setMimeType(ContentService.MimeType.JSON);
}

/** Descarga varias URLs en paralelo. Devuelve [{codigo, texto}] en el mismo orden (codigo 0 = el sitio no respondió). */
function descargar_(urls) {
  var pedidos = urls.map(function (u) {
    var o = typeof u === 'string' ? { url: u } : u, h = { 'User-Agent': UA, 'Accept-Language': 'es-AR,es;q=0.9', 'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8' };
    Object.keys(o.headers || {}).forEach(function (k) { h[k] = o.headers[k]; });
    return { url: o.url, muteHttpExceptions: true, followRedirects: true, headers: h };
  });
  var leer = function (res) { return { codigo: res.getResponseCode(), texto: res.getContentText() }; };
  try { return UrlFetchApp.fetchAll(pedidos).map(leer); } catch (err) {
    // fetchAll falla entero si un solo sitio está caído: se piden de a uno y cada sitio caído se prueba una sola vez
    var caidos = {};
    return pedidos.map(function (p) {
      var sitio = p.url.split('/')[2];
      if (caidos[sitio]) return { codigo: 0, texto: '' };
      try { return leer(UrlFetchApp.fetchAll([p])[0]); } catch (e) { caidos[sitio] = true; return { codigo: 0, texto: '' }; }
    });
  }
}

/** Arma las URLs, descarga, lee y filtra. `bajar` permite probar el buscador fuera de Apps Script. */
function buscar_(q, bajar) {
  var fuentes = [];
  var dr = urlsDeRuedas_(q), ac = urlsAutocosmos_(q), da = urlsDeAutos_(q);
  var res = bajar(dr.concat(ac, da));
  var autos = [];
  var r1 = leerFuente_('deruedas', 'DeRuedas', dr, res.slice(0, dr.length), parsearDeRuedas_);
  // Si DeRuedas rechazó su búsqueda interna, se prueba con su página pública de resultados
  if (dr.length && !r1.autos.length && r1.fuente.errores.length) {
    var pub = urlsDeRuedasPublica_(q), rp = leerFuente_('deruedas', 'DeRuedas', pub, bajar(pub), parsearDeRuedas_);
    if (rp.autos.length) r1 = rp;
    else r1.fuente.errores = r1.fuente.errores.concat(rp.fuente.errores.map(function (e) { return 'pública ' + e; }));
  }
  var r2 = leerFuente_('autocosmos', 'Autocosmos', ac, res.slice(dr.length, dr.length + ac.length), parsearAutocosmos_);
  // En DeAutos, un 404 quiere decir que no hay avisos de ese modelo: no es una falla
  var resDa = res.slice(dr.length + ac.length).map(function (r) { return r.codigo === 404 ? { codigo: 200, texto: '' } : r; });
  var r3 = leerFuente_('deautos', 'DeAutos', da, resDa, function (t) { return parsearDeAutos_(t, q); });
  // DeAutos repite avisos de Autocosmos: si Autocosmos respondió, se usan los suyos
  if (r2.autos.length) r3.autos = r3.autos.filter(function (a) { return a.vendedor !== 'Autocosmos'; });
  [r1, r2, r3].forEach(function (r) { fuentes.push(r.fuente); autos = autos.concat(r.autos); });

  var mod = normalizar_(q.modelo), vistos = {};
  autos = autos.filter(function (a) {
    if (vistos[a.id]) return false; vistos[a.id] = true;
    var m = normalizar_(a.modelo);
    if (!(m === mod || m.indexOf(mod + ' ') === 0)) return false;
    if (q.desde && a.anio && a.anio < q.desde) return false;
    if (q.hasta && a.anio && a.anio > q.hasta) return false;
    if (q.provincia && a.provincia && normalizar_(a.provincia).indexOf(normalizar_(q.provincia)) < 0 &&
        !(q.provincia === 'buenos aires' && /buenos aires|caba|amba/i.test(sinTildes_(a.provincia)))) return false;
    return true;
  });
  return { ok: true, consulta: q, fuentes: fuentes, autos: autos, generado: new Date().toISOString() };
}

function leerFuente_(id, nombre, urls, respuestas, parser) {
  var autos = [], errores = [];
  respuestas.forEach(function (r, i) {
    if (!r.codigo) { errores.push('sitio caído'); return; }
    if (r.codigo !== 200) { errores.push('HTTP ' + r.codigo); return; }
    if (/cf-chl|captcha|Attention Required|Access denied/i.test(String(r.texto).slice(0, 5000))) { errores.push('bloqueo anti-robots'); return; }
    try { autos = autos.concat(parser(r.texto)); } catch (err) { errores.push(String(err)); }
  });
  return { fuente: { id: id, nombre: nombre, encontrados: autos.length, errores: errores, consultas: urls.length }, autos: autos };
}

/* ── DeRuedas ── Cuyo y Córdoba. Autos (segmento 0) y camionetas (segmento 1) van separados. */
function urlsDeRuedas_(q) {
  var prov = DR_PROV[q.provincia];
  if (q.provincia && !prov) return []; // DeRuedas no cubre esa provincia
  var base = 'https://www.deruedas.com.ar/busCraw.asp?weNeed=divBusqueda&pag=1&mostrarRegistros=90' +
    '&marca=' + encodeURIComponent(q.marca) + '&modelo=' + encodeURIComponent(q.marca + ':' + q.modelo) +
    (prov ? '&provincia=' + prov : '') + (q.desde ? '&anio_1=' + q.desde : '') + (q.hasta ? '&anio_2=' + q.hasta : '');
  var ref = urlsDeRuedasPublica_(q)[0].url;
  var h = { 'Referer': ref, 'X-Requested-With': 'XMLHttpRequest' };
  return [{ url: base + '&segmento=0', headers: h }, { url: base + '&segmento=1', headers: h }];
}
/** Página pública de resultados, la que ve cualquier persona: /precio/Autos/Usados/Marca/Marca:Modelo/Provincia */
function urlsDeRuedasPublica_(q) {
  var g = function (t) { return encodeURIComponent(String(t).trim().replace(/\s+/g, '-')).replace(/%3A/gi, ':'); };
  var prov = q.provincia ? '/' + g(q.provincia.replace(/(^|\s)\S/g, function (c) { return c.toUpperCase(); })) : '/Argentina';
  var tramo = '/Usados/' + g(q.marca) + '/' + g(q.marca + ':' + q.modelo) + prov;
  // Los años se filtran después, en buscar_, así la dirección queda igual a la que arma el sitio
  return ['Autos', 'Camionetas'].map(function (tipo) {
    return { url: 'https://www.deruedas.com.ar/precio/' + tipo + tramo, headers: { 'Referer': 'https://www.deruedas.com.ar/' } };
  });
}

/** Diagnóstico: elegí esta función en el editor y tocá Ejecutar. Muestra qué responde DeRuedas a cada intento. */
function probarDeRuedas() {
  var q = { marca: 'Volkswagen', modelo: 'Gol Trend', provincia: 'mendoza', desde: 0, hasta: 0 };
  var urls = urlsDeRuedas_(q).concat(urlsDeRuedasPublica_(q));
  descargar_(urls).forEach(function (r, i) {
    var n = 0; try { n = parsearDeRuedas_(r.texto).length; } catch (e) {}
    Logger.log((i < 2 ? 'Búsqueda interna ' : 'Página pública ') + (i % 2 ? 'camionetas' : 'autos') + ': HTTP ' + r.codigo + ' · ' + n + ' avisos · ' + (urls[i].url || urls[i]));
  });
}

function parsearDeRuedas_(html) {
  var out = [], partes = html.split('<div id="car_');
  for (var i = 1; i < partes.length; i++) {
    var b = partes[i];
    if (b.indexOf('schema.org/Car') < 0) continue;
    var id = b.match(/^(\d+)/);
    var prop = function (n) { var m = b.match(new RegExp('itemprop="' + n + '" content="([^"]*)"')); return m ? texto_(m[1]) : ''; };
    var url = b.match(/itemprop="url" href="([^"]+)"/);
    var foto = b.match(/itemprop="image"[^>]*src="([^"]+)"/);
    var version = b.match(/versionLink"[^>]*>([^<]*)</);
    var lugar = b.match(/Km<br>\s*([^<]+?)\s*</) || b.match(/<span class="texto"[^>]*>\s*(?:\d+\s*Km<br>)?\s*([A-ZÁÉÍÓÚ][^<|]+,[^<]+?)\s*</);
    var lp = lugar ? texto_(lugar[1]).split(',') : [];
    var km = parseInt(prop('mileageFromOdometer').replace(/\D/g, ''), 10);
    out.push({
      fuente: 'deruedas', id: 'dr-' + (id ? id[1] : i), marca: prop('brand'), modelo: prop('model'),
      version: version ? texto_(version[1]) : '', anio: parseInt(prop('vehicleModelDate'), 10) || null,
      km: isFinite(km) ? km : null, combustible: prop('fuelType'),
      precio: parseFloat(prop('price')) || null, moneda: prop('priceCurrency') || 'ARS',
      provincia: (lp[0] || '').trim(), localidad: (lp[1] || '').trim(),
      foto: foto ? foto[1] : '', url: url ? 'https://www.deruedas.com.ar' + url[1] : '',
      vendedor: /LOGO CLIENTE[\s\S]{0,400}<img/.test(b) ? 'Agencia' : ''
    });
  }
  return out;
}

/* ── Autocosmos ── todo el país, hasta 3 páginas. */
function urlsAutocosmos_(q) {
  var prov = AC_PROV[q.provincia];
  var base = 'https://www.autocosmos.com.ar/auto/usado/' + slug_(q.marca) + '/' + slug_(q.modelo) + '?';
  var params = [];
  if (prov) params.push('pr=' + prov);
  if (q.desde && q.desde === q.hasta) params.push('a=' + q.desde);
  var urls = [];
  for (var p = 1; p <= 3; p++) urls.push(base + params.concat(p > 1 ? ['pidx=' + p] : []).join('&'));
  return urls;
}

function parsearAutocosmos_(html) {
  var out = [], partes = html.split('<article class="card listing-card');
  for (var i = 1; i < partes.length; i++) {
    var b = partes[i].split('</article>')[0];
    var cls = function (c) { var m = b.match(new RegExp('class="listing-card__' + c + '[^"]*"[^>]*>([^<]*)<')); return m ? texto_(m[1]) : ''; };
    var url = b.match(/itemprop="url" href="([^"]+)"/);
    var foto = b.match(/<img itemprop="image" content="([^"]+)"/);
    var precio = b.match(/itemprop="price" content="([\d.]+)"/);
    var moneda = b.match(/itemprop="priceCurrency" content="([A-Z]+)"/);
    var km = b.match(/content="KMT (\d+)"/);
    var logo = b.match(/listing-card__logoimg[\s\S]*?alt="Logo ([^"]+)"/);
    out.push({
      fuente: 'autocosmos', id: 'ac-' + (url ? url[1].split('/').pop() : i),
      marca: cls('brand'), modelo: cls('model'), version: cls('version'),
      anio: parseInt(cls('year'), 10) || null, km: km ? parseInt(km[1], 10) : null, combustible: '',
      precio: precio ? parseFloat(precio[1]) : null, moneda: moneda ? moneda[1] : 'ARS',
      provincia: cls('province'), localidad: cls('city').replace(/\s*\|\s*$/, ''),
      foto: foto ? foto[1] : '', url: url ? 'https://www.autocosmos.com.ar' + url[1] : '',
      vendedor: logo ? texto_(logo[1]) : ''
    });
  }
  return out;
}

/* ── DeAutos ── reúne avisos de MercadoLibre, Autocosmos, Kavak y particulares. Una página por modelo, con todos los avisos. */
var DA_MARCA = { 'mini cooper': 'mini', 'ds automobiles': 'ds' };
function urlsDeAutos_(q) {
  var marca = slug_(DA_MARCA[normalizar_(q.marca)] || q.marca);
  return ['https://deautos.com/autos-usados/' + marca + '-' + slug_(q.modelo)];
}

function parsearDeAutos_(html, q) {
  var out = [], partes = html.split('<a class="card card-link" href="');
  for (var i = 1; i < partes.length; i++) {
    var b = partes[i].split('</a>')[0];
    var cls = function (c) { var m = b.match(new RegExp('class="' + c + '"[^>]*>([\\s\\S]*?)</(?:div|h3|span>\\s*</div|span)>')); return m ? texto_(m[1].replace(/<[^>]+>/g, '')) : ''; };
    var ruta = b.split('"')[0], t = cls('card-title').match(/^((?:19|20)\d\d)\s+(.+)$/);
    if (!t) continue;
    var marca = [q.marca, DA_MARCA[normalizar_(q.marca)] || q.marca].filter(function (m) { return normalizar_(t[2]).indexOf(normalizar_(m) + ' ') === 0; })[0];
    if (!marca) continue;
    var precio = cls('card-price'), valor = parseInt(precio.replace(/\D/g, ''), 10);
    var km = cls('card-km'), foto = b.match(/<img[^>]*src="([^"]+)"/);
    var lugar = cls('dealer-loc').replace(/^·\s*/, '').split(','), prov = texto_(lugar[lugar.length - 1]);
    out.push({
      fuente: 'deautos', id: 'da-' + ruta.split('/').pop(), marca: q.marca, modelo: t[2].slice(marca.length).trim(), version: cls('card-version'),
      anio: parseInt(t[1], 10), km: /\d/.test(km) ? parseInt(km.replace(/\D/g, ''), 10) : null, combustible: '',
      precio: valor || null, moneda: /USD|U\$S|US\$/i.test(precio) ? 'USD' : 'ARS',
      provincia: prov === 'Gran Buenos Aires' ? 'Buenos Aires' : prov, localidad: lugar.length > 1 ? texto_(lugar[0]) : '',
      foto: foto ? foto[1] : '', url: 'https://deautos.com' + ruta, vendedor: cls('dealer-name')
    });
  }
  return out;
}

/* ── Utilidades ── */
function texto_(s) {
  return String(s || '').replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCharCode(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); })
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}
function sinTildes_(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function normalizar_(s) { return sinTildes_(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function slug_(s) { return normalizar_(s).replace(/ /g, '-'); }
function limpiarNombre_(s) {
  return String(s || '').replace(/\s*pick\s*-?\s*up\s*$/i, '').trim()
    .toLowerCase().replace(/(^|[\s-])([a-záéíóúñ])/g, function (m, a, b) { return a + b.toUpperCase(); });
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
