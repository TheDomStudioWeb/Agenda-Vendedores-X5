/* =====================================================================
   Hubbie · Intenciones
   Qué quiere hacer el vendedor y con qué datos. Reglas de frases, sin IA.
   Cada función acepta varias formas de decir lo mismo y en cualquier orden.
   ===================================================================== */
(function (root) {
  'use strict';
  const H = root.Hablar || (typeof require !== 'undefined' ? require('./hablar.js') : null);
  const N = H.norm;

  /** Saca la palabra de activación y muletillas del principio. */
  function limpiar(t) {
    let s = ' ' + N(t) + ' ';
    s = s.replace(/^\s*(ok |oye |hey |ey |hola )?(hubbie|hubby|hobby|hobbie|hobi|jobi|obi|jabi|javi|habi|japi|hubi|jaby|abi)\b[ ,]*/, ' ');
    s = s.replace(/^\s*((bueno|che|mira|escucha|eh|este|a ver|dale|perfecto|genial|joya|ahora|y ahora|bien|ok|okey|listo)[ ,]+)+(?=\S)/, ' ');
    return corregir(s.replace(/\s+/g, ' ').trim());
  }
  /** Lo que el reconocedor suele escribir mal: «lid», «liz», «link», «list» son «lead». */
  const OIDO_MAL = [
    [/\b(lid|liz|lis|lio|lin|lind|lim|list|link|links|lit|leed|lif|lead s|li|lee)\b(?=\s+(nuevo|nueva|de|para|que|a|y|$)|$)/g, 'lead'],
    [/\b(un|el|otro|este|nuevo|cargar|cargame|carga|anota|anotame|agrega|agregame|tengo|hay|mis|los)\s+(lid|liz|lis|lio|lin|lind|lim|list|link|lit|leed|lif|lee)\b/g, '$1 lead'],
    [/\b(lid|liz|lio|lin|lind|lim|link|libro|lindo|liga|lider)\b(?=\s+(de|a|del)\s+[a-z])/g, 'lead'],
    [/\b(holdings|hollings|lidiando|lids)\b/g, 'leads'],
    [/\b(bora|borar|vorrar|borre|borá|borrala|borralo)\b/g, 'borra'],
    [/\b(lids|lists|links|lies|lis)\b/g, 'leads'],
    [/\bcargando\b/g, 'cargame'],
    [/\bentre vista(s?)\b/g, 'entrevista$1'], [/\bentrevistass\b/g, 'entrevistas'],
    [/\b(hobby|hobbie|hobi)\b/g, '']
  ];
  function corregir(s) {
    let t = ' ' + s + ' ';
    OIDO_MAL.forEach(([re, v]) => { t = t.replace(re, v); });
    return t.replace(/\s+/g, ' ').trim();
  }
  const tiene = (s, re) => re.test(s);

  /* ── Reglas de intención (el orden importa: de lo más específico a lo general) ── */
  const R = [
    ['como', /^(como|de que manera|que tengo que decir para|que (te )?digo para) (puedo|hago|se|hacemos|tengo que|le hago|cargo|paso|agendo|busco|armo)\b/],
    ['reprog_vencidos', /^(?!.*\bentrevistas?\b)(?:.*?)\b(cambi|pas|mov|reprogram|posterg|corr)[a-z]* .*\b(vencid[oa]s|todos los leads|todos mis leads)\b|\b(vencid[oa]s)\b.*\b(para|al) (el |dia )?(lunes|martes|miercoles|jueves|viernes|sabado|manana|pasado)/],
    ['borrar', /\b(borra(r|lo|la|me|le)?|borres|elimina(r|lo|la|me)?|elimines|sacame|quitame)\b/],
    ['lead_nota', /\b(no pertenece|no corresponde (al|a ese|a esa)|(numero|telefono|celular|cel) (equivocado|incorrecto|erroneo|inexistente|mal|dado de baja|apagado|no existe)|no existe (el|ese) (numero|telefono)|no existe$|fuera de servicio|sin servicio|dado de baja|da (apagado|buzon|ocupado)|(sale|salta|atiende) (el )?buzon|buzon de voz)\b|^(anota(le|me)?|agrega(le)?|pone(le)?|carga(le)?|suma(le)?) (una |la |esta |de )?(nota|observacion|observaciones|comentario)\b|^(anotale|agregale|ponele) que\b|^(nota|observacion)\b/],
    ['ver_cliente', /^(que|cual|cuando|como|donde|a que hora) (quiere|busca|le interesa|necesita|es el telefono de|es el numero de|es el cel de|lo llamo a|la llamo a|tengo que llamar a|tiene|quedo|esta|anda)\b(?!.*\b(radar|guia|agencia|agencias|plan|meta)\b)|\b(busca(me|r)?|encontra(me)?|mostra(me)?|decime|dame|abri(me)?|ver|que (datos|info) (hay|tenes|tengo))\b.*\b(lead|cliente|clienta|contacto|prospecto|datos|ficha|telefono|numero|entrevista)\b(?!.*\b(radar|guia|agencia|agencias)\b)|\b(datos|ficha|telefono|numero|info) de [a-z]+|^(la |una )?entrevista (de|con) [a-z]+( [a-z]+)?( (de|del|que tuvo|que tiene) [a-z]+( [a-z]+)?)?$|^(abri|abrime|abrir|abrile|abreme) (a |al )?(el lead de |el lead |la ficha de |el cliente |la entrevista de |la entrevista con )?(?!(el|la|los|las|mis|un|una|hub|crm|agenda|leads|radar|guia|armador|contratos|padrinos|asistencia)\b)[a-z]+( [a-z]+){0,2}( por favor)?$|\b(cual (fue|es) el resultado|que resultado|como (le )?(fue|salio)|que paso con)\b/],
    ['cancelar', /^(cancela(lo)?|deja(lo)?( nomas)?|nada|olvidalo|olvidate|no importa|para|basta|chau|salir|anula(lo)?)$/],
    ['ayuda', /\b(que (podes|sabes|puedo) (hacer|decir|pedir)|ayuda|ayudame|comandos|que (te )?puedo pedir|como (se usa|funciona|te hablo))\b/],
    ['repetir', /^(repeti(lo|me)?|como|que dijiste|otra vez|no (te )?escuche|perdon)$/],

    // Entrevistas: resultado
    ['ent_venta', /\b(venta (con|de|a)|vendi|le vendi|cerre (con|a|la venta)|firmo( el contrato)?|cerramos|cerro|vendimos|salio la venta|se suscribio|suscribio|compro el plan|se hizo la venta|cargar? (la )?venta|hubo venta)\b/],
    ['ent_novino', /\b(no (vino|llego|se presento|aparecio|vinieron)|me (cancelo|planto|dejo plantado)|cancelo la entrevista|suspendio|suspendimos|se cayo la entrevista|cancela(r)? la entrevista)\b/],

    // Leads y entrevistas
    // Preguntas por la agenda: «¿qué entrevistas tengo mañana?», «¿cuántas citas hay el viernes?»
    ['ent_vencidas', /\bentrevistas?\b.*\b(vencid[oa]s?|atrasad[oa]s?|sin cerrar|sin resultado|sin resolver|abiertas|colgadas)\b|\b(vencid[oa]s?|atrasad[oa]s?|sin cerrar)\b.*\bentrevistas?\b/],
    ['ent_hoy', /^(?!.*\b(nueva|nuevo|converti|convertir|pasalo|pasala)\b)(pasame|traeme|dame|buscame|listame|mostrame)\b.*\bentrevistas\b/],
    ['ent_hoy', /^(?!.*\b(nueva|nuevo|una entrevista|pacte|pactamos|agenda(me)?|carga(me)?|anota(me)?|converti)\b)(que|cual|cuales|cuantas|cuantos|hay|habia|hubo|tengo|tenes|tuve|tuvo|a quien|a quienes|con quien|con quienes|mostrame|decime|leeme|dime)\b.*\b(entrevista|entrevistas|citas|visitas|reuniones)\b(?!.*\b(con|para) [a-z]+ [a-z]+\b.*\b(a las|a la)\b)/],
    ['dia', /^(?!.*\b(lead|leads|vencid[oa]s?|llamar|llamo)\b)(que|a quien|a quienes|como)\b.*\b(tengo|hay|viene)\b.*\b(hoy|manana|pasado manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b\s*$/],
    ['ent_desde_lead', /\b(converti|convertir|convertilo|convertila|pasa(lo|la|r|le|me)? (a )?(una )?entrevista|pasa(lo|la|r|me)? (a |al )?[a-z]+( [a-z]+)? a (una )?entrevista|(hacele|armale|agendale|ponele|dale) (una )?entrevista|hace(le)? (una )?entrevista|el lead (de|a) .* (en|a) (una )?entrevista)\b/],
    ['ent_donde', /\b(donde es (la entrevista|lo de)|como llego|la direccion de|llevame (a|con)|navega(r)? (a|hasta)|mapa (de|para))\b/],
    ['ent_realizada', /^(?!.*\b(seguimiento|venta|vendi|vendimos|cerro|descart\w*|no vino|no le (interesa|intereso)|pensar|pensando)\b).*\b(realizad[oa]s?|hecha|se hizo|ya la (hice|hicimos|tuve)|la hicimos|ya fue)\b/],
    ['seguimiento', /\b(seguimiento|lo (esta )?pensando|la (esta )?pensando|lo piensa|lo va a pensar|quedo en pensar|lo tiene que (hablar|consultar|pensar|charlar)|lo (consulta|habla|charla) con)\b/],
    ['descartar', /\b(descarta(lo|la|r)?|(como|a|en) descartad[oa]s?|ya compro|compro en otro lado|no le (interesa|intereso|gusto|convencio)|no quiere (saber )?nada|perdido|fuera|baja(lo)?|no califica)\b/],
    ['lead_noatiende', /\b(no (atiende|atendio|contesta|contesto|me contesta|me contesto|responde|respondio|me atiende|me atendio)|no lo (pude|puedo) (ubicar|contactar)|no la (pude|puedo) (ubicar|contactar)|apagado|buzon|sin respuesta)\b/],
    ['ent_nueva', /\b((hay|tengo|agenda(me)?|anota(me)?|carga(me)?|pacte|pactamos|arregle|coordine|quedamos en) (una )?(nueva )?entrevista|nueva entrevista|entrevista nueva|entrevista (con|para|a)|(viene|vienen|pasa|pasan) (a la agencia|por la agencia|manana|hoy|el|pasado)|(voy|vamos) a (su )?(casa|domicilio)|videollamada con|virtual con)\b/],
    ['armador', /\b((que|cual|cuanto) plan|plan (le|para|que)|(armar|armamos|armemos|arma|armale|hacer|hacemos|hagamos) (un |el )?plan|capital de .*cuota|cuota.* capital de|que (le )?(podemos|puedo) (armar|ofrecer))\b/],
    ['precio', /\b(precio|precios|cuanto (vale|cuesta|sale|esta)|valor de|que vale)\b(?!.*\b(guia|cca|toma)\b)/],
    ['lead_nuevo', /\b((necesito|quiero|quisiera|vamos a|voy a|hay que|tengo que|podes|podemos|me) (cargar|anotar|agregar|registrar|sumar|guardar|cargarme|anotarme) (un |una |el |este |otro )?(nuevo |nueva )?(lead|leads|cliente|clienta|prospecto|contacto|interesado|interesada|dato)|(cargame|anotame|carga|anota) (un |una )?(dato|lead)|(hay|tengo|entro|entraron|llego|me paso|me pasaron) (un |una )?(nuevo |nueva )?(lead|leads|cliente|prospecto|consulta|contacto|interesado|interesada)|(lead|cliente|prospecto|contacto|consulta) (nuevo|nueva)|nuevo (lead|cliente|prospecto|contacto)|nueva consulta|(anota|anotame|carga|cargame|agrega|agregame|registra|registrame|sumame|suma|guarda|guardame) (un |una |este |el )?(lead|cliente|prospecto|contacto|consulta|interesado|interesada))\b/],

    // Estados de lead
    ['esperando', /\b(esperando (el )?horario|espero (el )?horario|me pasa (el )?horario|me va a pasar (el )?horario)\b/],
    ['contactado', /\b(ya (lo |la )?(llame|contacte|hable)|lo contacte|la contacte|hable con|contactado|contactada)\b/],
    ['reprogramar', /\b(reprograma(lo|la|r)?|(cambi|pas|mov)[a-z]* (la )?(fecha|dia|hora)( de (vencimiento|contacto|llamado))?|vencimiento|cambia(le|r)? (la )?(fecha|hora|dia)|(lo|la|los) llamo (el|manana|pasado|hoy|a la|a las|despues|en|la semana)|pasa(me|lo|la) (el lead (de|a) )?.* para (el|manana|pasado|la semana)|move(lo|la)? para|posterga(lo|la|r)?)\b/],

    // Consultas
    ['vencidos', /\b(vencido|vencidos|vencida|vencidas|atrasado|atrasados|me falta llamar|me faltan llamar|a quien me falta|quien me falta|tengo colgados)\b/],
    ['leads_hoy', /\b((leads|lead|llamados|llamadas) (de|para|que tengo)? ?hoy|a quien(es)? (tengo que )?llam(o|ar) hoy|que leads tengo|mis leads)\b/],
    ['ent_proxima', /\b(proxima entrevista|cual es la proxima|que sigue|que me sigue|siguiente entrevista|a que hora es la proxima)\b/],
    ['ent_hoy', /\b(entrevistas (de|para)? ?(hoy|manana)|que entrevistas tengo|tengo entrevistas|cuantas entrevistas)\b/],
    ['dia', /\b(que tengo (hoy|para hoy|manana|para manana)|como viene (el dia|hoy)|resumen del dia|mi dia|que hay (para )?hoy|agenda (de|del) (hoy|dia))\b/],
    ['meta', /\b(meta|como voy|cuantas ventas|cuanto vendi|cuantas llevo|como vengo|objetivo del mes)\b/],
    ['dias', /\b(dias habiles|cuantos dias (quedan|faltan|me quedan)|cuando cierra el mes|cierre de mes)\b/],

    // Herramientas
    ['armador', /\b(arm(a|e|o)mos (un )?plan|arma(me|le)? (un )?plan|armar (un )?plan|plan para|que (le )?puedo ofrecer|calcula(me|le)? (un |el )?plan|cuanto (le )?da (el plan|con)|calificar? (a|un)|en que plan (entra|va))\b/],
    ['guia', /\b(guia|cca|planilla|cuanto (da|vale|toma|se toma|tomamos|le tomamos) (en la guia|por|el|la|un|una)|valor de toma|cuanto toman)\b/],
    ['radar', /^(?!.*\b(plan|cuota|cuotas|armar|armale|armame|arma|anticipo|capital|contrato|meta)\b).*(\b(autos?|usados?|vehiculos?|unidades|camionetas?|utilitarios?|listado|opciones|algo)\b.*\b[a-z0-9]+ ?(millon|millones|palos|lucas)\b|\b(hasta|entre|desde|alrededor de|mas de|menos de)\b.*\b(millon|millones|palos)\b)|\b(mas barato|mas economico|mas barata|mas economica|radar|stock|en (las )?agencias|que hay (de|en)|busca(me|r)? (un|una|el|la)? ?(auto|camioneta|usado|moto)?|tenes (un|una|algun|alguna)|cuanto (esta|sale|cuesta|valen?) (un|una|el|la))\b/],
    ['contratos', /\b(contrato|contratos|sellado|rendir|rendicion)\b/],
    ['padrinos', /\b(padrino|padrinos|cumple|cumpleanos|cumplen|saludo|saludos|referidos)\b/],
    ['entrada', /\b(llegue|ya llegue|estoy en la agencia|marca(r|me)? (la |mi )?entrada|marca(r|me)? (el |mi )?ingreso|ficha(r|me)?( la entrada)?|entre a trabajar)\b/],
    ['salida', /\b(me voy|me retiro|marca(r|me)? (la |mi )?salida|marca(r|me)? (el |mi )?egreso|termine (el dia|por hoy)|me fui)\b/],
    ['objeciones', /\b(practi(c|qu)(a|ar|emos|o)|entrena(me|r|miento)?|sparring|objecion|objeciones|dame (una|otra)( dificil| facil)?|como (le )?respondo|que le digo (si|cuando)|que contesto)\b/],

    ['lead_nuevo', /\b(un|nuevo|otro|cargar|cargamos|carguemos|anotemos|queremos|haremos|hagamos|agreguemos) lead\b|\blead nuevo\b/],
    ['cargar_algo', /\b(cargar|anotar|agregar|registrar|cargame|anotame|guardar) (algo|un dato|datos|una cosa|algun dato)\b|\b(quiero|necesito) que (haya|halla|aya) (algo|algun dato|un dato)\b/],
    // Acciones sobre el último cliente nombrado
    ['llamar', /^(llama(lo|la|le)?|llamar(lo|la)?|llama a|llamale a|marca(le)? a|discar?)\b/],
    ['whatsapp', /\b(whatsapp|wasap|guasap|wsp|escribi(le|rle)|manda(le)? (un )?mensaje)\b/],
    ['abrir_hub', /\b(abri|abrime|abrir|mostrame|mostra) (el )?(hub|crm|la agenda|los leads|el radar|el armador|los contratos|los padrinos)\b/],
  ];

  function detectar(texto) {
    const s = limpiar(texto);
    if (!s) return { intent: 'vacio', s };
    const SI = '(si|sii|dale|confirma(lo|do)?|confirmo|listo|de una|ok|okey|oka|correcto|perfecto|exacto|eso|asi es|claro|joya|bien|va|vamos|guarda(lo)?|carga(lo)?|hacelo|adelante|gracias|nomas|por favor)';
    if (new RegExp('^' + SI + '( ' + SI + ')*$').test(s)) return { intent: 'si', s };
    if (/^(no|nop|nope|negativo|para no|no no)$/.test(s)) return { intent: 'no', s };
    for (const [intent, re] of R) if (tiene(s, re)) return { intent, s };
    return { intent: 'desconocido', s };
  }

  /* ── Datos de cada frase ─────────────────────────────────────── */

  // Palabras que nunca son parte de un nombre
  const RELLENO = new Set(('hay un una el la los las lo le de del a al en con por para y que es se llama llamado llamada nombre cliente clienta lead leads nuevo nueva prospecto contacto ' +
    'consulta interesado interesada tengo anota anotame carga cargame agrega agregame registra registrame suma sumame guarda guardame entro entraron llego me paso pasaron ' +
    'telefono tel celu celular numero cel whatsapp su sus mi tiene esta ' +
    'hubo habia cual fue resultado salio paso tuvo abri abrime abrir abrile abreme favor ficha como ' +
    'pases pasas pase cambie cambia cambiale cambies estado realizada realizado hecha necesito quiero podes ' +
    'entrevista nueva agenda agendame pacte pactamos arregle coordine quedamos viene vienen pasa pasan hace hacele converti convertir pasalo pasala ' +
    'hora dia fecha agencia domicilio casa virtual videollamada llamada oficina salon ' +
    'quiere busca buscando interesa interesado le gustaria necesita pregunta pregunto consulto ' +
    'origen vino viene desde marketplace meta facebook instagram web pagina referido referida recomendado recomendada redes publicidad anuncio ' +
    'bueno este eh che dale ok hola hubbie hubby jabi javi habi japi ' +
    'si no ya tambien otro otra mas ' +
    'cambiar cambiemos cambia cambiale cambio fecha vencimiento vencimientos vence proximo siguiente mover movemos pasemos reprogramar reprogramemos ' +
    'llamar llamarlo llamarla llamo llama ver buscar busca buscame datos info informacion mostrame ' +
    'borra borres borrar borralo borrala elimina elimines eliminar eliminalo eliminala sacame quitame pasalo pasala pasa pasar ' +
    'necesito quiero quisiera cargar anotar agregar registrar sumar guardar dato datos voy vamos hay podes podemos favor porfa ahora rapido algo').split(' '));

  /** Marcadores después de los cuales viene el interés (vehículo). */
  const RE_INTERES = /\b(quiere|quiere un|quiere una|busca|esta buscando|anda buscando|le interesa|interesad[oa] en|consulta por|consulto por|pregunta por|pregunto por|pregunt[oa] por|por (un|una|el|la)|necesita|va por|para (un|una))\b/;
  const RE_ORIGEN = [
    [/\b(marketplace|market place|mis redes|mi (facebook|instagram|face|insta)|redes del asesor|mis publicaciones|mi publicacion)\b/, 'Redes Asesor'],
    [/\b(meta|publicidad|anuncio|campana|meta ads|facebook ads|ads)\b/, 'Meta Ads'],
    [/\b(web|pagina|sitio|la web de x5|formulario)\b/, 'Web X5'],
    [/\b(referid[oa]|recomendad[oa]|padrino|madrina|lo mando|la mando|me lo paso un cliente)\b/, 'Referido'],
    [/\b(salon|espontane[oa]|se acerco|vino a la agencia|entro a la agencia|paso por la agencia|caminando|de la calle)\b/, 'Salón / Espontáneo'],
    [/\b(facebook|instagram|face|insta|redes|tiktok)\b/, 'Redes Asesor'],
  ];
  function origen(s) {
    for (const [re, v] of RE_ORIGEN) if (re.test(' ' + s + ' ')) return v;
    return null;
  }
  const RE_ORIGEN_QUITAR = /\b(vino |viene |llego |entro )?(de|por|desde|del) (el |la |mi |mis |una |un )?(marketplace|market place|meta|facebook|instagram|face|insta|redes|tiktok|web|pagina|publicidad|anuncio|referido|referida|recomendado|recomendada|padrino|salon)( (de )?(facebook|instagram|x5|meta))?\b/g;

  /** Lugar de la entrevista. */
  function lugar(s) {
    if (/\b(domicilio|su casa|la casa|a casa|en casa|voy a su|vamos a su|a lo de)\b/.test(s)) return 'Domicilio';
    if (/\b(virtual|videollamada|video llamada|zoom|meet|por video|online|en linea)\b/.test(s)) return 'Virtual';
    if (/\b(agencia|oficina|salon|viene|vienen|aca|sucursal)\b/.test(s)) return 'Agencia';
    return null;
  }

  /** Vehículo de interés: lo que sigue a «quiere», «busca», etc. hasta un corte. */
  function interes(s) {
    const m = s.match(new RegExp(RE_INTERES.source + '\\s+(.*)$'));
    if (!m) return null;
    let t = m[m.length - 1];
    t = t.split(/\b((lo|la|le) tengo que llamar|tengo que llamar(lo|la)?|hay que llamar(lo|la)?|llamar(lo|la)|la llamo|lo llamo|el telefono|su telefono|telefono|tel|celu|celular|numero|lo llamo|la llamo|llamalo|llamala|vino de|viene de|llego de|de marketplace|de meta|por meta|de la web|referid[oa]|origen|a las|a la manana|a la tarde|manana|hoy|pasado|el (lunes|martes|miercoles|jueves|viernes|sabado|domingo)|en la agencia|a domicilio|virtual|y lo|y la|asignalo|asignala|para (valeria|nicholle|mauro|daniel))\b/)[0];
    t = t.replace(/^(un|una|el|la|algo|como)\s+/, '').replace(/\s+(y|con|de|que|por)$/, '').trim();
    return t ? vehiculoBonito(t) : null;
  }
  // «moto ciento cincuenta» → «moto 150», «cronos» → «Cronos»
  // Modelos que el reconocedor escribe mal
  const MODELOS_MAL = [[/\b(quid|kuid|cuid|kwi|qwid|quit|kid)\b/g, 'kwid'], [/\b(reina|crono)\b(?= (renault|kwid|usado|0|nuevo|$))/g, 'kwid'], [/\b(cronos|crono s)\b/g, 'cronos'], [/\b(corza|corssa|cosa)\b(?= (chevrolet|classic|\d|dos|19|20|en|usado|$))/g, 'corsa'], [/\b(eco sport|ecosport)\b/g, 'ecosport'], [/\b(onix|onyx|o nix)\b/g, 'onix'], [/\b(gol tren|goltren|gol trent)\b/g, 'gol trend'], [/\b(jilux|hylux|hilux)\b/g, 'hilux'], [/\b(sandero|san dero)\b/g, 'sandero']];
  function vehiculoBonito(t) {
    MODELOS_MAL.forEach(([re, v]) => { t = t.replace(re, v); });
    const f = H.fichas(t);
    const partes = f.map(x => x.tipo === 'num' ? String(Math.round(x.valor)) : x.p);
    const marcas = /^(fiat|ford|chevrolet|chevy|renault|peugeot|citroen|toyota|volkswagen|vw|nissan|jeep|ram|honda|hyundai|kia|suzuki|mitsubishi|motomel|zanella|gilera|corven|yamaha|bajaj|kawasaki|keller|mondial|cronos|argo|mobi|toro|strada|fiorino|gol|polo|virtus|amarok|vento|saveiro|onix|tracker|cruze|s10|ka|ranger|ecosport|focus|territory|maverick|kwid|sandero|logan|duster|stepway|kangoo|kwid|alaskan|208|2008|3008|partner|c3|c4|berlingo|corolla|etios|yaris|hilux|sw4|hiace|versa|kicks|frontier|march|sentra|tiida|renegade|compass|wave|biz|tornado|blitz|smash|ybr|fz|rouser|pulsar)$/;
    return partes.map(p => marcas.test(p) || p.length > 3 ? p[0].toUpperCase() + p.slice(1) : p).join(' ').replace(/\b0 ?(km|kilometros?)\b/i, '0 km').replace(/\bCero (Km|Kilometros?)\b/i, '0 km');
  }

  /** Nombre del cliente: lo que queda al sacar todo lo demás. */
  function nombre(s, sacar) {
    let t = ' ' + s + ' ';
    (sacar || []).forEach(x => { if (x) t = t.replace(x, ' '); });
    // corta en el interés
    t = t.split(RE_INTERES)[0];
    const w = t.split(' ').filter(x => x && !RELLENO.has(x) && !/^\d+$/.test(x) && !H.fichas(x).some(f => f.tipo === 'num'));
    return w.length ? H.titulo(w.slice(0, 4).join(' ')) : null;
  }

  /** Lead nuevo: {cliente, telefono, interes, origen, fecha, hora}. */
  function lead(texto, ahora) {
    const s = limpiar(texto);
    const out = {};
    const tel = H.telefono(s);
    const c = H.cuando(s, ahora);
    const w = s.split(' ');
    const quitar = [...c.quitar];
    if (tel) { out.telefono = tel.tel; quitar.push([tel.ini, tel.fin]); }
    if (c.fecha) out.fecha = c.fecha;
    if (c.hora) out.hora = c.hora;
    let resto = H.sinRangos(s, quitar);
    const o = origen(resto); if (o) out.origen = o;
    resto = (' ' + resto + ' ').replace(RE_ORIGEN_QUITAR, ' ').replace(/\s+/g, ' ').trim();
    let i = interes(resto);
    // «un Cronos para Juan Pérez»: el vehículo primero y el nombre después de «para»
    const vp = !i && resto.match(/\b(?:un|una) ([a-z0-9 ]+?) para ([a-z]+(?: [a-z]+){0,2})\b/);
    if (vp) { i = vehiculoBonito(vp[1]); resto = resto.replace(vp[0], ' ' + vp[2] + ' '); }
    if (i) out.interes = i;
    const n = nombre(resto); if (n) out.cliente = n;
    // ¿Se lo asigna a otro? «asignáselo a Valeria»
    const asig = s.match(/\b(asigna(lo|la|selo|sela|le)?|pasa(selo|sela)|para) (a )?([a-z]+)$/);
    if (asig && !/^(manana|hoy|pasado|lunes|martes|miercoles|jueves|viernes|sabado|domingo|la|el|las|despues|luego|ahora)$/.test(asig[asig.length - 1])) out.asignar = H.titulo(asig[asig.length - 1]);
    void w;
    return out;
  }

  /** Entrevista: {cliente, fecha, hora, lugar, domicilio, vehiculo}. */
  function entrevista(texto, ahora) {
    const s = limpiar(texto);
    const out = {};
    const c = H.cuando(s, ahora);
    if (c.fecha) out.fecha = c.fecha;
    if (c.hora) out.hora = c.hora;
    const l = lugar(H.sinRangos(s, c.quitar)); if (l) out.lugar = l;
    let resto = H.sinRangos(s, c.quitar);
    // Domicilio dicho: «en su casa de calle Belgrano 123» / «en Godoy Cruz»
    const dom = resto.match(/\b(?:domicilio|casa|direccion)(?: en| de| es)? ((?:calle |barrio |b |av |avenida )?[a-z0-9 ]{3,})$/);
    if (dom && out.lugar === 'Domicilio') { out.domicilio = H.titulo(dom[1].replace(/\b(con|para|a las?|el|la)\b.*$/, '').trim()); resto = resto.replace(dom[0], ' '); }
    const i = interes(resto); if (i) out.vehiculo = i;
    const n = nombre(resto.replace(/\b(lead|el lead de|la entrevista con|entrevista con|de|con)\b/g, ' ')); if (n) out.cliente = n;
    return out;
  }

  /** A quién se refiere: «Juan Pérez no atendió» → «juan perez». */
  function referencia(texto) {
    const s = limpiar(texto);
    const c = H.cuando(s);
    let r = H.sinRangos(s, c.quitar);
    r = r.replace(/\b(no (atiende|atendio|contesta|contesto|me contesta|me contesto|responde|respondio|me atiende|me atendio|vino|llego|se presento|aparecio)|me (cancelo|planto|dejo plantado)|pasa(lo|la|me)?|marca(lo|la|me)?|como descartad[oa]|descartad[oa]|move(lo|la)?|reprograma(lo|la)?|descarta(lo|la)?|ya compro.*$|compro en otro lado.*$|no le interesa.*$|seguimiento.*$|lo (esta )?pensando.*$|lo piensa.*$|esperando.*$|lo llamo|la llamo|los llamo|llamalo|llamala|llama a|whatsapp|wasap|mensaje|mandale|escribile|venta con|venta de|vendi a|le vendi a|cerre con|firmo|contrato.*$|plan.*$|entrevista|convertir|converti|en entrevista|a entrevista|el lead de|lead de|el lead|lead|la de|lo de|el de|la|el|lo|a|de|con|en|para|que|y|se|me|le|ya|hable|contacte|llame|donde es|como llego|la direccion de|llevame|navegar|mapa)\b/g, ' ');
    const w = r.split(' ').filter(x => x && !RELLENO.has(x) && x.length > 1);
    return w.length ? w.slice(0, 4).join(' ') : null;
  }

  /** Motivo o nota que se dice después de «seguimiento», «descartá», etc. */
  function nota(texto) {
    const s = limpiar(texto);
    const m = s.match(/\b(porque|que|ya que|dice que|dijo que|quiere|va a|esta|necesita|tiene que|espera|ya compro|compro|no le interesa)\b(.*)$/);
    if (!m) return '';
    const t = (m[1] + m[2]).trim();
    return t.length > 3 ? t[0].toUpperCase() + t.slice(1) : '';
  }

  /** Datos para el Armador de Plan. */
  function plan(texto) {
    const s = limpiar(texto);
    const out = {};
    const f = H.fichas(s);
    // tipo de vehículo
    if (/\b(moto|motos|motito|ciclomotor|scooter|110|125|150|200|cc)\b/.test(s)) out.tipo = 'moto';
    else if (/\b(0 ?km|cero kilometro|0km|nuevo|nueva)\b/.test(s)) out.tipo = 'auto', out.cero = true;
    else if (/\b(usado|usada|auto|camioneta|vehiculo|coche|utilitario|pickup)\b/.test(s)) out.tipo = 'auto';
    // urgencia
    if (/\b(ya|urgente|cuanto antes|lo antes posible|este mes|ahora|enseguida|rapido|para ayer)\b/.test(s)) out.urg = 'ya';
    else if (/\b(sin apuro|no tiene apuro|tranquilo|mas adelante|el ano que viene|ahorrar)\b/.test(s)) out.urg = 'tiempo';
    const meses = s.match(/\ben (\S+) (meses|mes)\b/); if (meses) { const n = H.numero(meses[1]); if (n != null) out.urg = n <= 2 ? 'ya' : n <= 6 ? 'medio' : 'tiempo'; }
    // montos: cada uno con la palabra que lo precede
    const w = s.split(' ');
    f.forEach((x, k) => {
      if (x.tipo !== 'num') return;
      const antes = w.slice(Math.max(0, x.ini - 5), x.ini).join(' ');
      const despues = w.slice(x.fin + 1, x.fin + 5).join(' ');
      const v = x.valor;
      if (v < 1000 && !x.mult) return; // años, cilindradas o cantidad de meses
      if (/\b(por mes|mensual|de cuota|por cuota|mensuales|al mes|cada mes)\b/.test(despues) || /\b(cuotas?|pagar|paga|puede pagar|pagaria|anticipos?|mensual(es)?)\b/.test(antes)) out.cuota = v;
      else if (/\b(usado|auto|entrega|toma|su auto|un auto que vale|moto que vale|vale)\b/.test(antes) || /\b(en (el|su) (usado|auto)|de usado|en usado)\b/.test(despues)) out.usado = v;
      else if (/\b(capital|ahorro|ahorros|efectivo|contado|tiene|junto|cash|plata)\b/.test(antes) || /\b(en efectivo|ahorrados|de capital|en mano)\b/.test(despues)) out.efectivo = (out.efectivo || 0) + v;
      else if (out.cuota == null && v <= 1500000) out.cuota = v;
      else out.efectivo = (out.efectivo || 0) + v;
    });
    if (/\b(sin capital|no tiene (plata|capital|nada)|nada de capital|cero capital)\b/.test(s)) { out.efectivo = out.efectivo || 0; out.sinCapital = true; }
    const n = s.match(/\bplan para (?!(?:un|una|el|la|alguien|moto|auto|usado|0)\b)([a-z]+(?: [a-z]+)?)/);
    if (n) { const nom = nombre(n[1]); if (nom) out.cliente = nom; }
    return out;
  }

  /** Vehículo para Radar y Guía: {texto, anio}. */
  function vehiculo(texto) {
    const s = limpiar(texto);
    let t = s.replace(/\b(busca(me|r)?|buscame|en el radar|radar|en (las )?agencias|stock|cuanto (esta|sale|cuesta|vale|valen|da|toma|tomamos|le tomamos|se toma)|en la guia|guia|cca|planilla|por|para (el )?cliente|tenes|hay|algun|alguna|que hay de|valor de toma|de toma|un|una|el|la|los|las|de|del|en|precio|precios|me|nos|x5|cual|cuales|cuanto|cuantos|que|es|son|mas|menos|viejo|vieja|viejos|antiguo|antigua|nuevo|barato|barata|economico|caro|tenes|tienes|teneis|tenemos|tiene|ano|anos|modelo|modelos|sale|salen|cuesta|esta|estan|hay|cual es|el de|dame|decime|mostrame|lista|todos|todas|y)\b/g, ' ').replace(/\s+/g, ' ').trim();
    let anio = null;
    const f = H.fichas(t);
    f.forEach(x => { if (x.tipo === 'num' && x.valor >= 1990 && x.valor <= 2035) anio = Math.round(x.valor); });
    const m = t.match(/\b(19[89]\d|20[0-3]\d)\b/); if (m) anio = +m[1];
    // quita el año dicho en palabras
    const sinAnio = f.filter(x => !(x.tipo === 'num' && x.valor >= 1990 && x.valor <= 2035)).map(x => x.tipo === 'num' ? String(Math.round(x.valor)) : x.p).join(' ');
    return { texto: sinAnio.trim(), anio };
  }

  const api = { limpiar, detectar, lead, entrevista, referencia, nota, plan, vehiculo, origen, lugar, interes, nombre };
  root.Intenciones = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
