/* =====================================================================
   X5 Cuyo · Hub Comercial — Documentos de Gestoría
   Arma los documentos de una operación (entrega o rescisión) para X5 o
   MotorPlan: Formulario de entrega, Carta de responsabilidad civil,
   Garantía de servicio (usados), Constancia de entrega de documentación
   y Carta de rescisión. Cada documento sale en hoja A4 (vista previa, PDF
   e impresión) y en Word, desde el mismo contenido.
   Uso:  const docs = GDocs.documentos(operacion, ajustes);
         GDocs.hojas(doc)  → HTML de las hojas (una por copia)
         GDocs.word(docx, docs, imagenes) → documento de Word
   Desarrollado por The DOM Studio Web · thedomstudioweb.github.io
   ===================================================================== */
(function (root) {
  'use strict';

  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  /* Datos de cada empresa. Gerencia y Gestoría los corrigen desde Ajustes (quedan en el servidor).
     Lo que figura vacío sale como línea para completar a mano. */
  const EMPRESAS_BASE = {
    x5: {
      nombre: 'X5 Argentina', razon: 'PLAN X5 S.A.', domicilio: 'San Martín 2417', ciudad: 'Mendoza', cp: '', cuit: '',
      leyenda: '', domicilio_legal: '', tel: '', web: 'www.x5argentina.com', color: '#E3182D',
      tel_reclamos: '351 377-2559', mail_reclamos: 'postventa@x5argentina.com',
      producto: '', producto_contrato: '', articulo: '', jurisdiccion: '', plazo_docs: '25'
    },
    motorplan: {
      nombre: 'MotorPlan', razon: 'MOTORPLAN S.A.', domicilio: 'Av. Emilio Olmos 123', ciudad: 'Córdoba', cp: '5000', cuit: '30-71632502-0',
      leyenda: 'Estatutos inscriptos en la Inspección Gral. de Justicia el 21/01/2019, bajo el N° 1482, Libro 93 Tomo de Sociedades por Acciones, N° Correlativo I.G.J. 1931847. IVA Responsable Inscripto, CUIT 30-71632502-0. IIBB Convenio Multilateral 30-71632502-0. Organismo de control de Planes de Ahorro: Inspección General de Justicia (IGJ), Av. Paseo Colón 285, CABA, Tel. 0800-333-3445 opción 1. Planes aprobados por RES. IGJ N° 0000768/19-11-2021.',
      domicilio_legal: 'Av. Córdoba 1584, 7° Piso C, (1055) CABA', tel: '351 4733144', web: 'www.motorplanargentina.com', color: '#F58634',
      tel_reclamos: '351 4733144', mail_reclamos: 'consultas@motorplanargentina.com',
      producto: 'Título de Capitalización y Ahorro', producto_contrato: 'capitalización y ahorro', articulo: 'ARTÍCULO OCTAVO', jurisdiccion: 'Córdoba', plazo_docs: '25'
    }
  };
  const CAMPOS_EMPRESA = Object.keys(EMPRESAS_BASE.motorplan);

  const COBERTURAS = [
    { id: 'motor', txt: 'Motor y/o transmisión (aros, pistones)' },
    { id: 'caja', txt: 'Caja' },
    { id: 'embrague', txt: 'Embrague' }
  ];
  const DOCUMENTACION = [
    { id: 'titulo', txt: 'Título del automotor' },
    { id: 'cedula', txt: 'Cédula de identificación (verde)' },
    { id: 'f08', txt: 'Formulario 08 firmado' },
    { id: 'verificacion', txt: 'Verificación policial' },
    { id: 'vtv', txt: 'VTV / RTO vigente' },
    { id: 'certificado', txt: 'Certificado de fabricación / importación' },
    { id: 'manual', txt: 'Manual del usuario' },
    { id: 'service', txt: 'Libreta de service / garantía de fábrica' },
    { id: 'llave', txt: 'Duplicado de llave' },
    { id: 'patente', txt: 'Chapas patente' }
  ];
  const DOCS = {
    entrega: { titulo: 'Formulario de entrega', copias: 2 },
    rc: { titulo: 'Carta de responsabilidad civil', copias: 1 },
    garantia: { titulo: 'Garantía de servicio', copias: 2 },
    constancia: { titulo: 'Constancia de entrega de documentación', copias: 2 },
    rescision: { titulo: 'Carta de rescisión', copias: 1 }
  };

  /* ── Utilidades ─────────────────────────────────────────────── */
  const txt = (x) => (x == null ? '' : String(x)).replace(/^'/, '').trim();
  const M = (x) => txt(x).toUpperCase();
  // Valor cargado (en negrita y subrayado) o línea en blanco para completar a mano
  const V = (x, largo) => { x = txt(x); return x ? { text: x, fill: true } : { text: '_'.repeat(largo || 14), blank: true }; };
  const T = (text, b) => ({ text, b: !!b });
  function partes(iso) { const p = txt(iso).split('T')[0].split('-'); return p.length === 3 ? { a: p[0], m: +p[1], d: +p[2] } : null; }
  function fechaNum(iso) { const p = partes(iso); return p ? String(p.d).padStart(2, '0') + '/' + String(p.m).padStart(2, '0') + '/' + p.a : ''; }
  function fechaLarga(iso) { const p = partes(iso); return p ? p.d + ' de ' + MESES[p.m - 1] + ' de ' + p.a : ''; }
  function sumarDias(iso, n) { const p = partes(iso); if (!p) return ''; const d = new Date(Date.UTC(p.a, p.m - 1, p.d + (+n || 0))); return d.toISOString().slice(0, 10); }
  const unidadPalabra = (o) => o.unidad_tipo === 'moto' ? 'motovehículo' : 'automotor';
  const vehiculoTxt = (o) => [txt(o.marca), txt(o.modelo)].filter(Boolean).join(' ');
  const listaDe = (v) => Array.isArray(v) ? v : txt(v) ? txt(v).split(/\s*[,;]\s*/) : [];

  function empresa(cfg, id) {
    const base = EMPRESAS_BASE[id] || EMPRESAS_BASE.x5, guardada = (cfg && cfg.empresas && cfg.empresas[id]) || {};
    const e = { id: EMPRESAS_BASE[id] ? id : 'x5' };
    CAMPOS_EMPRESA.forEach(k => { e[k] = guardada[k] != null && String(guardada[k]).trim() !== '' ? String(guardada[k]).trim() : base[k]; });
    if (!/^#[0-9a-f]{6}$/i.test(e.color)) e.color = base.color;
    return e;
  }

  /** Qué documentos corresponden a la operación (los que se ofrecen marcados) */
  function aplicables(o) {
    if (o.tipo === 'rescision') return ['rescision'];
    const ids = ['entrega', 'rc'];
    if (o.condicion === 'usado' && +o.garantia_dias > 0) ids.push('garantia');
    if (listaDe(o.docs).length || txt(o.docs_otros)) ids.push('constancia');
    return ids;
  }

  /** Quiénes firman los documentos elegidos: siempre el titular; el receptor si retira otra persona y va la constancia */
  function firmantes(o, ids) {
    const out = [{ id: 'titular', nombre: M(o.titular), dni: txt(o.dni) }];
    const otro = txt(o.receptor) && M(o.receptor) !== M(o.titular);
    if (otro && (ids || aplicables(o)).indexOf('constancia') >= 0) {
      if ((ids || []).length === 1) out.length = 0;
      out.push({ id: 'receptor', nombre: M(o.receptor), dni: txt(o.receptor_dni) });
    }
    return out;
  }

  /** Nombre del legajo: Titular-Auto-Sucursal */
  function nombreLegajo(o) {
    const limpio = (s) => txt(s).replace(/[\\/:*?"<>|#%&{}$!'@`=+]/g, ' ').replace(/\s+/g, ' ').trim();
    const auto = o.tipo === 'rescision' ? 'Rescisión' + (txt(o.contrato) ? ' ' + txt(o.contrato) : '') : vehiculoTxt(o);
    return [limpio(M(o.titular)) || 'Sin titular', limpio(auto.toUpperCase()) || 'Sin unidad', limpio(o.sucursal) || 'Sin sucursal'].join('-');
  }

  /* ── Contenido de cada documento ────────────────────────────── */
  function bloquesEntrega(o, e) {
    const lineas = [['Marca y modelo', V([M(o.marca), M(o.modelo), M(o.color)].filter(Boolean).join(' '), 30)], ['Chasis', V(M(o.chasis), 20)], ['Motor', V(M(o.motor), 20)],
      ['Dominio', txt(o.dominio) ? V(M(o.dominio)) : { text: 'PENDIENTE EN TRÁMITE', fill: true }]];
    if (o.condicion === 'usado') { if (txt(o.anio)) lineas.push(['Año', V(o.anio)]); if (txt(o.km)) lineas.push(['Kilometraje', V(txt(o.km) + ' km')]); }
    return [
      { t: 'remitoCab', remito: txt(o.remito), fecha: fechaNum(o.fecha), hora: txt(o.hora) },
      { t: 'filas', filas: [
        [{ l: 'Cliente', v: V(M(o.titular), 30), w: 1, grande: true }],
        [{ l: 'Domicilio', v: V(txt(o.domicilio), 30), w: 1 }],
        [{ l: 'DNI', v: V(o.dni), w: 1 }, { l: 'Teléfono', v: txt(o.telefono) ? V(o.telefono) : { text: '—' }, w: 1 }, { l: 'IVA', v: V(o.iva || 'Consumidor final'), w: 1 }]
      ] },
      { t: 'cap', text: 'Remitimos a usted los siguientes productos:' },
      { t: 'unidades', cant: '1', lineas },
      { t: 'p', caja: true, runs: [T('RECIBÍ', true), T(' a mi entera conformidad de '), T(e.razon, true), T(' la unidad detallada más arriba en el estado actual en el que se encuentra, declarando liberada de toda responsabilidad por cualquier vicio o defecto a la firma '), T(e.razon, true),
        T(' y asumiendo a partir de la fecha y hora indicadas la exclusiva responsabilidad civil y penal por cualquier accidente, daño, perjuicio o infracción que pudiera ocasionar el referido ' + unidadPalabra(o) + '.')] },
      { t: 'firmas', firmante: 'titular', items: [{ l: 'Firma' }, { l: 'Aclaración', v: M(o.titular) }, { l: 'DNI', v: txt(o.dni) }] }
    ];
  }

  function bloquesRC(o, e) {
    const p = partes(o.fecha);
    return [
      { t: 'dest', lineas: [e.razon, M(e.domicilio), M(e.ciudad)] },
      { t: 'p', runs: [T('Con referencia a la compra que oportunamente efectuara del ' + unidadPalabra(o) + ' ' + (o.condicion === 'usado' ? 'USADO' : '0 KM') + ', MARCA '), V(M(o.marca), 12), T(', MODELO '), V(M(o.modelo), 14)] },
      { t: 'datos', lineas: [['Motor', V(M(o.motor), 20)], ['Chasis', V(M(o.chasis), 20)], ['Dominio', txt(o.dominio) ? V(M(o.dominio)) : { text: 'En trámite', fill: true }]] },
      { t: 'p', runs: [T('Del cual me fuera entregada la posesión el día '), p ? { text: p.d + ' de ' + MESES[p.m - 1].toUpperCase() + ' DE ' + p.a, fill: true } : V('', 20), T('.')] },
      { t: 'p', runs: [T('Manifiesto en este acto que me hago responsable, tanto civil como penalmente, de todas las consecuencias que me ocasione su uso y tenencia, como así también a terceras personas o cosas, y por caso fortuito.')] },
      { t: 'p', runs: [T('Asimismo, manifiesto y acepto expresamente que me haré cargo de todas aquellas imposiciones, multas y traslados que pudiesen aplicarse en virtud del uso del vehículo mencionado, otorgando a Ud. un plazo de hasta '), V(e.plazo_docs, 4), T(' días para la entrega de toda la documentación relativa al mismo.')] },
      { t: 'p', runs: [T('Para todos los efectos legales, me someto a la jurisdicción de los Tribunales Ordinarios de la Ciudad de '), V(e.jurisdiccion, 14), T(', renunciando a cualquier otro fuero que pudiera corresponder.')] },
      { t: 'p', runs: [T('Sin otro particular, saludo a Ud. muy atentamente.')] },
      { t: 'firmas', firmante: 'titular', items: [{ l: 'Apellido y nombres', v: M(o.titular) }, { l: 'DNI', v: txt(o.dni) }, { l: 'Domicilio', v: txt(o.domicilio) }, { l: 'Firma' }] }
    ];
  }

  function bloquesGarantia(o, e) {
    const cob = listaDe(o.garantia_cubre);
    const items = COBERTURAS.filter(c => cob.indexOf(c.id) >= 0).map(c => c.txt);
    if (txt(o.garantia_otra)) items.push(txt(o.garantia_otra));
    if (!items.length) items.push('______________________');
    const desgastes = 'pastillas de freno, bujías, correas, amortiguadores' + (cob.indexOf('embrague') >= 0 ? '' : ', embrague') + ', etc.';
    const p = partes(o.fecha), dias = +o.garantia_dias || 0, vence = p && dias ? fechaLarga(sumarDias(o.fecha, dias)) : '';
    const veh = [['Marca', V(M(o.marca))], ['Modelo / versión', V(M(o.modelo), 18)], ['Dominio', V(M(o.dominio))]];
    if (txt(o.anio)) veh.push(['Año', V(o.anio)]);
    if (txt(o.km)) veh.push(['Kilometraje', V(txt(o.km) + ' km')]);
    return [
      { t: 'titulo', text: 'Garantía de servicio', sub: 'Vehículo usado' },
      { t: 'p', runs: [T('En la ciudad de '), V(M(o.sucursal || e.ciudad)), T(', a los '), V(p ? p.d : ''), T(' días del mes de '), V(p ? MESES[p.m - 1].toUpperCase() : ''), T(' del año '), V(p ? p.a : ''), T(', '), T(e.razon, true),
        T(' extiende la presente '), T('Garantía de Servicio', true), T(' respecto del vehículo usado entregado al comprador, cuyos datos se detallan a continuación:')] },
      { t: 'h', text: '1. Identificación del vehículo' },
      { t: 'grilla', celdas: veh },
      { t: 'h', text: '2. Estado del vehículo' },
      { t: 'p', runs: [T('Se deja constancia de que el vehículo ha sido revisado de acuerdo con los controles habituales y se entrega en condiciones de funcionamiento.')] },
      { t: 'p', runs: [T('El comprador manifiesta haberlo inspeccionado y acepta el estado general del mismo conforme a su antigüedad y kilometraje.')] },
      { t: 'h', text: '3. Alcance de la garantía' },
      { t: 'p', runs: [T('La presente garantía cubre exclusivamente fallas mecánicas no preexistentes ni visibles al momento de la entrega, que afecten el normal funcionamiento de:')] },
      { t: 'lista', marca: 'ok', items },
      { t: 'p', runs: [T('Quedan expresamente excluidos:', true)] },
      { t: 'lista', marca: 'no', items: ['Desgastes propios del uso (' + desgastes + ').', 'Componentes eléctricos y electrónicos no esenciales.',
        'Problemas derivados de uso indebido, falta de mantenimiento, intervención de terceros o sobrecalentamiento por negligencia.', 'La garantía no aplica si un tercero repara o desarma el vehículo.'] },
      { t: 'h', text: '4. Plazo de garantía' },
      { t: 'p', runs: [T('La garantía tendrá una vigencia de '), dias ? { text: dias + ' días', fill: true } : { text: '______ días', blank: true }, T(' contados a partir de la entrega efectiva del vehículo, sin excepción'),
        vence ? T(' (vence el ') : T(''), vence ? { text: vence, fill: true } : T(''), vence ? T(')') : T(''), T('.')] },
      { t: 'h', text: '5. Reclamos' },
      { t: 'p', runs: [T('En caso de falla cubierta por esta garantía, el comprador deberá comunicarlo dentro de las 24/48 horas de ocurrido el defecto al teléfono '), V(e.tel_reclamos), T(' o al correo electrónico '), V(e.mail_reclamos), T('.')] },
      { t: 'p', runs: [T('No se reintegrarán gastos realizados por el comprador sin previa autorización.')] },
      { t: 'h', text: '6. Limitaciones' },
      { t: 'p', runs: [T('La presente garantía no implica devolución del dinero ni reemplazo del vehículo, salvo acuerdo expreso de ambas partes.')] },
      { t: 'p', runs: [T('Las reparaciones se limitarán exclusivamente a los sistemas o piezas afectadas por la falla cubierta.')] },
      { t: 'h', text: '7. Conformidad' },
      { t: 'p', runs: [T('El comprador firma en señal de conformidad, recibiendo un duplicado de la presente.')] },
      { t: 'firmas', firmante: 'titular', dos: true, items: [{ l: 'Firma del comprador' }, { l: 'DNI', v: txt(o.dni) }, { l: 'Aclaración', v: M(o.titular) }, { l: 'Fecha', v: fechaNum(o.fecha) }] }
    ];
  }

  function bloquesConstancia(o, e) {
    const p = partes(o.fecha), marcados = listaDe(o.docs);
    const items = DOCUMENTACION.filter(d => marcados.indexOf(d.id) >= 0).map(d => d.txt);
    listaDe(o.docs_otros).forEach(x => items.push(x));
    if (!items.length) items.push('______________________', '______________________');
    const otro = txt(o.receptor) && M(o.receptor) !== M(o.titular);
    const receptor = otro ? o.receptor : o.titular, rdni = otro ? o.receptor_dni : o.dni;
    const runs = [T('En '), V(o.sucursal || e.ciudad), T(', a los '), V(p ? p.d : ''), T(' días del mes de '), V(p ? MESES[p.m - 1] : ''), T(' de '), V(p ? p.a : ''), T(', '), V(M(receptor), 24), T(', DNI '), V(rdni)];
    if (otro) runs.push(T(', en representación de '), V(M(o.titular)), T(', DNI '), V(o.dni));
    runs.push(T(', declara recibir de '), T(e.razon, true), T(' la siguiente documentación correspondiente a la unidad '), V([M(o.marca), M(o.modelo)].filter(Boolean).join(' '), 20),
      T(', dominio '), txt(o.dominio) ? V(M(o.dominio)) : { text: 'en trámite', fill: true }, T(', chasis '), V(M(o.chasis), 16), T(':'));
    return [
      { t: 'titulo', text: 'Constancia de entrega', sub: 'Documentación de la unidad' },
      { t: 'p', runs },
      { t: 'lista', marca: 'ok', items },
      txt(o.docs_nota) ? { t: 'p', runs: [T('Observaciones: ', true), T(txt(o.docs_nota))] } : null,
      { t: 'p', runs: [T('Se deja constancia de que la documentación detallada se recibe a entera conformidad.')] },
      { t: 'firmas', firmante: otro ? 'receptor' : 'titular', dos: true, items: [{ l: 'Firma del receptor' }, { l: 'DNI', v: txt(rdni) }, { l: 'Aclaración', v: M(receptor) }, { l: 'Fecha', v: fechaNum(o.fecha) }] }
    ].filter(Boolean);
  }

  function bloquesRescision(o, e) {
    const p = partes(o.fecha);
    const valor = txt(o.valor_nominal) ? '$' + txt(o.valor_nominal).replace(/^\$\s*/, '') : '';
    return [
      { t: 'fechaCarta', text: (txt(o.sucursal) || e.ciudad) + ', ' + (p ? p.d + ' de ' + MESES[p.m - 1] + ' del año ' + p.a : '____ de __________ del año ______') + '.' },
      { t: 'p', runs: [T('Por la presente, quien suscribe: '), V(o.titular, 24), T(', DNI '), V(o.dni), T(', titular del '), V(e.producto, 22), txt(o.contrato) ? T(' N.º ') : T(''), txt(o.contrato) ? V(o.contrato) : T(''),
        T(' por un valor nominal de '), valor ? { text: valor, fill: true, b: true } : V('', 12), T(' suscripto con '), T(e.razon, true), T(', CUIT '), V(e.cuit, 14),
        T(', renuncia al título suscripto y solicita el reintegro del valor del rescate según lo dispuesto en el '), V(e.articulo, 14), T(' de las CONDICIONES GENERALES del contrato de '), V(e.producto_contrato, 16), T(' oportunamente celebrado.')] },
      { t: 'p', runs: [T('Queda debidamente notificado.')] },
      { t: 'firmas', firmante: 'titular', items: [{ l: 'Firma' }, { l: 'Aclaración', v: M(o.titular) }, { l: 'DNI', v: txt(o.dni) }] }
    ];
  }

  const ARMADO = { entrega: bloquesEntrega, rc: bloquesRC, garantia: bloquesGarantia, constancia: bloquesConstancia, rescision: bloquesRescision };

  /** Documentos de la operación. ids: los elegidos (por defecto, los que corresponden). copias: { id: 1|2 } */
  function documentos(o, cfg, ids, copias) {
    const e = empresa(cfg, o.empresa);
    return (ids || aplicables(o)).filter(id => ARMADO[id]).map(id => ({
      id, titulo: DOCS[id].titulo, copias: (copias && copias[id]) || DOCS[id].copias, empresa: e, carta: id === 'rc' || id === 'rescision',
      membreteLegal: id === 'rescision', bloques: ARMADO[id](o, e)
    }));
  }

  /* ── Hojas A4 (HTML) ─────────────────────────────────────────── */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function runsHTML(rs) {
    return rs.filter(r => r && r.text).map(r => r.blank ? '<span class="gd-blank">' + esc(r.text) + '</span>' : r.fill ? '<span class="gd-fill">' + esc(r.text) + '</span>' : r.b ? '<b>' + esc(r.text) + '</b>' : esc(r.text)).join('');
  }
  const valHTML = (v) => v && v.blank ? '' : esc(v ? v.text : '');

  function membreteHTML(doc, base, copia) {
    const e = doc.empresa, logo = base + (e.id === 'motorplan' ? 'brand/motorplan-logo.png' : 'brand/x5-logo-rojo.png');
    const tag = copia ? '<span class="gd-tag">' + esc(copia) + '</span>' : '';
    if (doc.id === 'entrega') return '';
    let der;
    if (doc.membreteLegal && e.leyenda) der = '<div class="gd-ley">' + esc(e.leyenda) + '</div>';
    else der = '<div class="gd-emp"><b>' + esc(e.razon) + '</b>' + esc([e.domicilio, [e.cp, e.ciudad].filter(Boolean).join(' - ')].filter(Boolean).join(' · ')) + (e.cuit ? '<br>CUIT ' + esc(e.cuit) : '') + '</div>';
    const linea = doc.membreteLegal && (e.domicilio_legal || e.tel || e.web)
      ? '<div class="gd-legal"><b>Domicilio:</b> ' + esc(e.domicilio_legal || e.domicilio) + (e.tel ? ' · <b>Tel.:</b> ' + esc(e.tel) : '') + (e.web ? ' · <b>Web:</b> ' + esc(e.web) : '') + '</div>' : '';
    return '<header class="gd-mem gd-' + e.id + '"><img class="gd-logo" src="' + logo + '" alt="' + esc(e.nombre) + '"><div class="gd-mem-r">' + tag + der + '</div></header>' + linea;
  }

  function bloqueHTML(b, doc, base, copia, firmas) {
    const e = doc.empresa;
    switch (b.t) {
      case 'remitoCab': {
        const logo = base + (e.id === 'motorplan' ? 'brand/motorplan-logo.png' : 'brand/x5-logo-rojo.png');
        return '<div class="gd-nofac">Documento no válido como factura</div><div class="gd-rcab gd-' + e.id + '"><div class="gd-rcab-l"><img class="gd-logo" src="' + logo + '" alt="' + esc(e.nombre) + '"><div class="gd-emp"><b>' + esc(e.razon) + '</b>' + esc(e.domicilio) + '<br>' + esc([e.cp, e.ciudad].filter(Boolean).join(' - ')) + (e.cuit ? '<br>CUIT ' + esc(e.cuit) : '') + '</div></div>' +
          '<div class="gd-x">X</div><div class="gd-rcab-r">' + (copia ? '<span class="gd-tag">' + esc(copia) + '</span>' : '') + '<div class="gd-rt">FORMULARIO DE ENTREGA</div><div><small>REMITO N.º</small><b>' + (esc(b.remito) || '&nbsp;') + '</b></div><div><small>FECHA</small><b>' + esc(b.fecha) + '</b></div><div><small>HORA</small><b>' + (esc(b.hora) || '&nbsp;') + '</b></div></div></div>';
      }
      case 'filas': return '<div class="gd-filas">' + b.filas.map(f => '<div class="gd-fila">' + f.map(c => '<div style="flex:' + (c.w || 1) + '"><small>' + esc(c.l) + '</small><b' + (c.grande ? ' class="g"' : '') + '>' + valHTML(c.v) + '</b></div>').join('') + '</div>').join('') + '</div>';
      case 'cap': return '<div class="gd-cap">' + esc(b.text) + '</div>';
      case 'unidades': return '<div class="gd-unid"><div class="gd-unid-h"><span>Unidades</span><span>Detalle</span></div><div class="gd-unid-b"><div class="c">' + esc(b.cant) + '</div><div>' + b.lineas.map(l => '<div class="ln"><small>' + esc(l[0]) + ':</small> <b>' + valHTML(l[1]) + '</b></div>').join('') + '</div></div></div>';
      case 'dest': return '<div class="gd-dest">' + b.lineas.map(l => '<div>' + esc(l) + '</div>').join('') + '</div>';
      case 'datos': return '<div class="gd-datos">' + b.lineas.map(l => '<div><span>' + esc(l[0]) + ':</span> ' + runsHTML([l[1]]) + '</div>').join('') + '</div>';
      case 'fechaCarta': return '<p class="gd-fechac">' + esc(b.text) + '</p>';
      case 'titulo': return '<div class="gd-tit"><b>' + esc(b.text) + '</b>' + (b.sub ? '<span>' + esc(b.sub) + '</span>' : '') + '</div>';
      case 'h': return '<h3 class="gd-h">' + esc(b.text) + '</h3>';
      case 'p': return '<p class="gd-p' + (b.caja ? ' gd-caja' : '') + '">' + runsHTML(b.runs) + '</p>';
      case 'lista': return '<ul class="gd-lst ' + b.marca + '">' + b.items.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul>';
      case 'grilla': return '<div class="gd-grilla" style="grid-template-columns:' + b.celdas.map((c, i) => i === 1 ? '1.6fr' : '1fr').join(' ') + '">' + b.celdas.map(c => '<div><small>' + esc(c[0]) + '</small><b>' + valHTML(c[1]) + '</b></div>').join('') + '</div>';
      case 'firmas': {
        const img = firmas && firmas[b.firmante || 'titular'];
        return '<div class="gd-firmas' + (b.dos ? ' dos' : '') + '">' + b.items.map(f => {
          const esFirma = /^Firma/.test(f.l);
          const dentro = esFirma && img ? '<img class="gd-firma-img" src="' + img + '" alt="Firma"><i class="gd-fcap">Firmado en pantalla el ' + esc(firmas.cuando || '') + (firmas.ante ? ' · ante ' + esc(firmas.ante) : '') + '</i>' : esc(f.v || '');
          return '<div class="gd-fl' + (esFirma ? ' big' : '') + '"><span>' + esc(f.l.toUpperCase()) + '</span><b>' + dentro + '</b></div>';
        }).join('') + '</div>';
      }
      default: return '';
    }
  }

  function pieHTML(doc, base) {
    const e = doc.empresa;
    if (e.id === 'x5') return '<footer class="gd-pie"><img src="' + base + 'brand/x5-marcas.png" alt="Plan X5 · Selección · X5 · Credix · MotorPlan"><span>' + esc(String(e.web).toUpperCase()) + '</span></footer>';
    return '<footer class="gd-pie"><span>' + esc([e.web, e.tel ? 'Tel. ' + e.tel : ''].filter(Boolean).join(' · ').toUpperCase()) + '</span></footer>';
  }

  /** HTML de todas las hojas del documento (una por copia). base: ruta a la raíz del Hub */
  /* firmas (opcional): { titular: dataURL, receptor: dataURL, cuando: 'dd/mm/aaaa hh:mm', ante: 'usuario' } */
  function hojas(doc, base, firmas) {
    base = base || '';
    const etiquetas = doc.copias > 1 ? ['ORIGINAL', 'DUPLICADO'] : [''];
    return etiquetas.map(et => '<article class="gd-hoja gd-' + doc.id + '" style="--emp:' + doc.empresa.color + '">' + membreteHTML(doc, base, et) +
      '<div class="gd-cuerpo' + (doc.carta ? ' carta' : '') + '">' + doc.bloques.map(b => bloqueHTML(b, doc, base, et, firmas)).join('') + '</div>' + pieHTML(doc, base) + '</article>').join('');
  }

  /* ── Word (docx) ─────────────────────────────────────────────── */
  function word(D, docs, img) {
    const GRAF = '1B1B1D', GRIS = '5A5C60', FONT = 'Arial', W = 11906 - 2 * 1000;
    const none = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const sinBordes = { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none };
    const linea = { style: D.BorderStyle.SINGLE, size: 4, color: 'B9BCC0' };
    const conBordes = { top: linea, bottom: linea, left: linea, right: linea, insideHorizontal: linea, insideVertical: linea };
    const runs = (rs, size) => rs.filter(r => r && r.text).map(r => new D.TextRun({ text: r.text, bold: !!(r.b || r.fill), font: FONT, size: size || 20, color: r.blank ? '8A8C90' : GRAF }));
    const par = (children, o) => new D.Paragraph(Object.assign({ children }, o || {}));
    const tr = (text, o) => new D.TextRun(Object.assign({ text: String(text == null ? '' : text), font: FONT, size: 20, color: GRAF }, o || {}));
    const celda = (children, w, o) => new D.TableCell(Object.assign({ width: { size: w, type: D.WidthType.DXA }, children, margins: { top: 50, bottom: 50, left: 100, right: 100 } }, o || {}));
    const tabla = (filas, cols, bordes) => new D.Table({ width: { size: W, type: D.WidthType.DXA }, columnWidths: cols, borders: bordes || sinBordes, rows: filas });
    const logoRun = (e, alto) => {
      const b = e.id === 'motorplan' ? img.motorplan : img.x5; if (!b) return [];
      const r = e.id === 'motorplan' ? 881 / 257 : 608 / 636; return [new D.ImageRun({ type: 'png', data: b, transformation: { width: Math.round(alto * r), height: alto } })];
    };
    const etiquetaVal = (l, v, size) => [par([tr(String(l).toUpperCase(), { size: 13, bold: true, color: GRIS })]), par(v && !v.blank ? runs([v], size || 20) : [tr(' ')])];

    function membrete(doc, copia) {
      const e = doc.empresa, out = [], cw = [3600, W - 3600];
      let der;
      if (doc.membreteLegal && e.leyenda) der = [par([tr(e.leyenda, { size: 12, color: GRIS })], { alignment: D.AlignmentType.JUSTIFIED })];
      else der = [par([tr(e.razon, { bold: true, size: 16 })], { alignment: D.AlignmentType.RIGHT }),
        par([tr([e.domicilio, [e.cp, e.ciudad].filter(Boolean).join(' - ')].filter(Boolean).join(' · '), { size: 15, color: GRIS })], { alignment: D.AlignmentType.RIGHT }),
        e.cuit ? par([tr('CUIT ' + e.cuit, { size: 15, color: GRIS })], { alignment: D.AlignmentType.RIGHT }) : par([])];
      if (copia) der.unshift(par([tr(' ' + copia + ' ', { size: 14, bold: true, color: 'FFFFFF', shading: { type: D.ShadingType.CLEAR, fill: e.color.slice(1), color: 'auto' } })], { alignment: D.AlignmentType.RIGHT }));
      out.push(tabla([new D.TableRow({ children: [celda([par(logoRun(e, e.id === 'motorplan' ? 40 : 56))], cw[0], { borders: sinBordes }), celda(der, cw[1], { borders: sinBordes, verticalAlign: D.VerticalAlign.CENTER })] })], cw));
      out.push(par([], { spacing: { after: 120 }, border: { bottom: { style: D.BorderStyle.SINGLE, size: 12, color: e.color.slice(1), space: 1 } } }));
      if (doc.membreteLegal && (e.domicilio_legal || e.tel || e.web)) out.push(par([tr('Domicilio: ', { bold: true, size: 15 }), tr((e.domicilio_legal || e.domicilio) + (e.tel ? ' · Tel.: ' + e.tel : '') + (e.web ? ' · Web: ' + e.web : ''), { size: 15 })], { spacing: { after: 200 } }));
      return out;
    }

    function bloque(b, doc, copia) {
      const e = doc.empresa, col = e.color.slice(1);
      switch (b.t) {
        case 'remitoCab': {
          const cw = [4300, 1100, W - 5400];
          const izq = [par(logoRun(e, e.id === 'motorplan' ? 34 : 50)), par([tr(e.razon, { bold: true, size: 16 })]), par([tr(e.domicilio, { size: 15 })]), par([tr([e.cp, e.ciudad].filter(Boolean).join(' - '), { size: 15 })]), e.cuit ? par([tr('CUIT ' + e.cuit, { size: 15 })]) : par([])];
          const der = [copia ? par([tr(' ' + copia + ' ', { size: 14, bold: true, color: 'FFFFFF', shading: { type: D.ShadingType.CLEAR, fill: col, color: 'auto' } })], { alignment: D.AlignmentType.RIGHT }) : par([]),
            par([tr('FORMULARIO DE ENTREGA', { bold: true, size: 18, color: col })]), par([tr('Remito N.º  ', { size: 15, color: GRIS }), tr(b.remito || '__________', { bold: true })]),
            par([tr('Fecha  ', { size: 15, color: GRIS }), tr(b.fecha || '___/___/______', { bold: true, size: 24 })]), par([tr('Hora  ', { size: 15, color: GRIS }), tr(b.hora || '______', { bold: true })])];
          return [par([tr('DOCUMENTO NO VÁLIDO COMO FACTURA', { size: 14, bold: true, color: GRIS })], { alignment: D.AlignmentType.CENTER, spacing: { after: 60 } }),
            tabla([new D.TableRow({ children: [celda(izq, cw[0]), celda([par([tr('X', { bold: true, size: 64 })], { alignment: D.AlignmentType.CENTER })], cw[1], { verticalAlign: D.VerticalAlign.CENTER }), celda(der, cw[2])] })], cw, conBordes)];
        }
        case 'filas': return b.filas.map(f => { const tot = f.reduce((s, c) => s + (c.w || 1), 0); let usado = 0; const cw = f.map((c, i) => { const w = i === f.length - 1 ? W - usado : Math.floor(W * (c.w || 1) / tot); usado += w; return w; });
          return tabla([new D.TableRow({ children: f.map((c, i) => celda(etiquetaVal(c.l, c.v, c.grande ? 24 : 20), cw[i])) })], cw, conBordes); });
        case 'cap': return [par([tr(b.text, { bold: true, size: 20 })], { spacing: { before: 200, after: 80 } })];
        case 'unidades': { const cw = [1300, W - 1300];
          return [tabla([new D.TableRow({ children: [celda([par([tr('UNIDADES', { size: 13, bold: true, color: GRIS })])], cw[0], { shading: { type: D.ShadingType.CLEAR, fill: 'F1F1F2', color: 'auto' } }), celda([par([tr('DETALLE', { size: 13, bold: true, color: GRIS })])], cw[1], { shading: { type: D.ShadingType.CLEAR, fill: 'F1F1F2', color: 'auto' } })] }),
            new D.TableRow({ children: [celda([par([tr(b.cant, { bold: true, size: 24 })], { alignment: D.AlignmentType.CENTER })], cw[0]), celda(b.lineas.map(l => par([tr(l[0] + ': ', { color: GRIS })].concat(runs([l[1]])), { spacing: { after: 40 } })), cw[1])] })], cw, conBordes)]; }
        case 'dest': return b.lineas.map((l, i) => par([tr(l, { bold: i === 0 })], { spacing: { after: 20 } })).concat([par([], { spacing: { after: 160 } })]);
        case 'datos': return b.lineas.map(l => par([tr(l[0] + ': ', { color: GRIS })].concat(runs([l[1]])), { spacing: { after: 30 } })).concat([par([], { spacing: { after: 100 } })]);
        case 'fechaCarta': return [par([tr(b.text, { bold: true })], { alignment: D.AlignmentType.RIGHT, spacing: { before: 200, after: 400 } })];
        case 'titulo': return [par([tr(String(b.text).toUpperCase(), { bold: true, size: 34 })], { spacing: { after: 0 } }), b.sub ? par([tr(String(b.sub).toUpperCase(), { bold: true, size: 17, color: col })], { spacing: { after: 160 } }) : par([])];
        case 'h': return [par([tr(String(b.text).toUpperCase(), { bold: true, size: 18, color: col })], { keepNext: true, spacing: { before: 140, after: 60 } })];
        case 'p': return [par(runs(b.runs), Object.assign({ alignment: D.AlignmentType.JUSTIFIED, spacing: { after: doc.carta ? 160 : 80, line: doc.carta ? 300 : 264, before: b.caja ? 160 : 0 } },
          b.caja ? { border: { top: linea, bottom: linea, left: linea, right: linea } } : {}))];
        case 'lista': return b.items.map(it => par([tr(b.marca === 'ok' ? '✓  ' : '–  ', { bold: true, color: b.marca === 'ok' ? col : GRIS })].concat(runs([{ text: it, b: b.marca === 'ok' }])), { indent: { left: 400, hanging: 260 }, spacing: { after: 30 } }));
        case 'grilla': { const n = b.celdas.length, cw = b.celdas.map((_, i) => i < n - 1 ? Math.floor(W / n) : W - Math.floor(W / n) * (n - 1));
          return [tabla([new D.TableRow({ children: b.celdas.map((c, i) => celda(etiquetaVal(c[0], c[1], 21), cw[i])) })], cw, conBordes)]; }
        case 'firmas': {
          const lineaF = (f) => par([tr(f.l.toUpperCase() + '  ', { size: 15, bold: true, color: GRIS }), tr(f.v || '', { bold: true, underline: { type: D.UnderlineType.SINGLE, color: '8A8C90' } }), tr('\t', { underline: { type: D.UnderlineType.SINGLE, color: '8A8C90' } })],
            { spacing: { before: /^Firma/.test(f.l) ? 420 : 220 }, tabStops: [{ type: D.TabStopType.LEFT, position: b.dos ? Math.round(W / 2) - 300 : Math.round(W * 0.6) }] });
          if (!b.dos) return [par([], { spacing: { before: 200 } })].concat(b.items.map(lineaF));
          const cw = [Math.round(W / 2), W - Math.round(W / 2)];
          const izq = b.items.filter((_, i) => i % 2 === 0).map(lineaF), der = b.items.filter((_, i) => i % 2 === 1).map(lineaF);
          return [par([], { spacing: { before: 120 } }), tabla([new D.TableRow({ children: [celda(izq, cw[0], { borders: sinBordes }), celda(der, cw[1], { borders: sinBordes })] })], cw)];
        }
        default: return [];
      }
    }

    function pie(e) {
      const hijos = [];
      if (e.id === 'x5' && img.marcas) hijos.push(par([new D.ImageRun({ type: 'png', data: img.marcas, transformation: { width: 380, height: Math.round(380 * img.marcasAlto / img.marcasAncho) || 32 } })], { alignment: D.AlignmentType.CENTER }));
      hijos.push(par([tr(e.id === 'x5' ? String(e.web).toLowerCase() : [e.web, e.tel ? 'Tel. ' + e.tel : ''].filter(Boolean).join(' · '), { size: 15, bold: true, color: e.color.slice(1) })], { alignment: D.AlignmentType.CENTER, spacing: { before: 60 } }));
      return new D.Footer({ children: hijos });
    }

    const secciones = [];
    docs.forEach(doc => {
      const etiquetas = doc.copias > 1 ? ['ORIGINAL', 'DUPLICADO'] : [''];
      etiquetas.forEach(et => {
        let hijos = doc.id === 'entrega' ? [] : membrete(doc, et);
        doc.bloques.forEach(b => { hijos = hijos.concat(bloque(b, doc, et)); });
        secciones.push({ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 800, bottom: 1100, left: 1000, right: 1000, footer: 400 } } }, footers: { default: pie(doc.empresa) }, children: hijos });
      });
    });
    return new D.Document({ creator: 'X5 Cuyo · Hub Comercial', title: 'Gestoría', styles: { default: { document: { run: { font: FONT, size: 20, color: GRAF } } } }, sections: secciones });
  }

  const GDocs = { firmantes, EMPRESAS_BASE, CAMPOS_EMPRESA, COBERTURAS, DOCUMENTACION, DOCS, empresa, aplicables, documentos, hojas, word, nombreLegajo, fechaNum, fechaLarga, sumarDias, vehiculoTxt };
  if (typeof module !== 'undefined' && module.exports) module.exports = GDocs; else root.GDocs = GDocs;
})(typeof window !== 'undefined' ? window : this);
