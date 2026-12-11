/* =====================================================================
   Hubbie · Motor de conversación
   Recibe lo que dijo el vendedor, pregunta lo que falta de a un dato,
   repite lo entendido y guarda en el Hub solo después de un «sí».
   Devuelve {decir, tarjeta?, accion?}: lo que se dice en voz alta, lo que
   se muestra en pantalla y, si corresponde, una acción (llamar, WhatsApp,
   mapa, abrir el Hub).
   ===================================================================== */
(function (root) {
  'use strict';
  const H = root.Hablar, I = root.Intenciones, A = root.Armador;
  const Hub = () => root.Hub;

  let pend = null;        // tarea en curso: {tipo, datos, esperando, ...}
  let ultimo = null;      // último cliente nombrado: {tabla:'leads'|'agenda', item}
  let ultimaRespuesta = null;
  let practica = null;    // práctica de objeciones en curso
  let ultimaLista = null; // última lista que se mostró (p. ej. «vencidos»)
  let tras = null;        // «¿Cómo te fue?» después de una llamada o de una entrevista: {obj, tipo, t}

  const hoyISO = () => H.iso(new Date());
  // Id como el del Hub (milisegundos), sin repetir aunque se carguen dos cosas en el mismo instante
  let ultId = 0;
  const nuevoId = () => { ultId = Math.max(Date.now(), ultId + 1); return String(ultId); };
  const ahoraHM = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const yo = () => (Hub().usuario() || {}).nombre || '';
  const primerNombre = (n) => String(n || '').split(' ')[0];
  const ok = (decir, extra) => Object.assign({ decir }, extra || {});
  const fechaHora = (f, h) => [H.fechaEnVoz(f), H.horaEnVoz(h)].filter(Boolean).join(' ');

  /* ── Búsquedas en el CRM ──────────────────────────────────────── */
  let otroVend = null;   // supervisión: «las entrevistas de Mauro» mira solo las de ese vendedor (vale para un pedido)
  const deMiEquipo = (n) => otroVend ? String(n) === String(otroVend) : (Hub().supervisa() || String(n) === String(yo()));
  const misLeads = (db) => db.leads.filter(l => deMiEquipo(l.asignado_a));
  const misEntrevistas = (db) => db.agenda.filter(a => deMiEquipo(a.asesor));
  const ABIERTOS = ['pendiente', 'esperando_horario', 'entrevista_pactada', 'en_seguimiento'];
  function limiteLead(l) {
    const f = String(l.fecha_asignacion || '').replace(/^'/, '').slice(0, 10);
    const h = String(l.hora_limite || '').replace(/^'/, '').slice(0, 5) || '23:59';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return null;
    return new Date(f + 'T' + (/^\d{1,2}:\d{2}$/.test(h) ? h.padStart(5, '0') : '23:59') + ':00');
  }
  const vencido = (l) => l.estado === 'pendiente' && limiteLead(l) && limiteLead(l) < new Date();
  const diaDe = (v) => String(v || '').replace(/^'/, '').slice(0, 10);
  const horaDe = (v) => String(v || '').replace(/^'/, '').slice(0, 5);
  const entrevistaDeLead = (db, l) => db.agenda.find(a => String(a.lead_id || '') === String(l.id) && a.estado !== 'cancelado' && !['seguimiento', 'descartado'].includes(a.resultado));

  /** Busca por nombre. Devuelve los mejores candidatos (vacío si nadie se parece). */
  function buscar(ref, lista) {
    if (!ref) return [];
    const r = lista.map(x => ({ x, s: H.parecido(ref, x.cliente) })).filter(o => o.s >= .7);
    if (!r.length) return [];
    const max = Math.max(...r.map(o => o.s));
    return r.filter(o => o.s >= max - .15).sort((a, b) => b.s - a.s || String(b.x.id).localeCompare(String(a.x.id))).map(o => o.x);
  }
  // Para elegir entre homónimos: «el primero», «el del Cronos», «el dos»
  function elegir(texto, opciones, describir) {
    const s = H.norm(texto);
    const ord = [['primer', 'primero', 'uno', '1'], ['segundo', 'dos', '2'], ['tercer', 'tercero', 'tres', '3'], ['cuarto', 'cuatro', '4']];
    for (let i = 0; i < ord.length && i < opciones.length; i++) if (ord[i].some(w => new RegExp('\\b' + w + '\\b').test(s))) return opciones[i];
    let mejor = null, ms = 0;
    const ref = I.referencia(texto);
    opciones.forEach(o => { const sc = Math.max(H.parecido(s, describir(o)), ref && o.item ? H.parecido(ref, o.item.cliente) : 0); if (sc > ms) { ms = sc; mejor = o; } });
    return ms >= .7 ? mejor : null;
  }

  /* ── Lead nuevo ───────────────────────────────────────────────── */
  const PREG_LEAD = {
    cliente: () => '¿Cómo se llama el cliente?',
    telefono: (d) => `¿Cuál es el teléfono de ${primerNombre(d.cliente) || 'el cliente'}?`,
    interes: (d) => `¿Qué le interesa a ${primerNombre(d.cliente) || 'el cliente'}? Un modelo, un usado, una moto…`,
    origen: () => '¿De dónde vino? Meta, la web, un referido, tus redes o el salón.',
    cuando: () => '¿Cuándo lo llamás? Si no me decís, queda para hoy.'
  };
  function faltaLead(d) {
    for (const k of ['cliente', 'telefono', 'interes', 'origen']) if (!d[k]) return k;
    if (!d._cuandoPreguntado && !d.fecha && !d.hora) return 'cuando';
    return null;
  }
  async function resumenLead(d) {
    const db = await Hub().datos();
    const dup = db.leads.find(l => H.normTel(l.telefono) === d.telefono && ABIERTOS.includes(l.estado));
    const ORIGEN_VOZ = { 'Redes Asesor': 'tus redes', 'Meta Ads': 'Meta', 'Web X5': 'la web', 'Referido': 'un referido', 'Salón / Espontáneo': 'el salón' };
    let t = `Cargo a ${d.cliente}, ${H.telEnVoz(d.telefono)}, ${d.interes}, de ${ORIGEN_VOZ[d.origen] || d.origen}`;
    t += d.fecha || d.hora ? `, para llamar ${fechaHora(d.fecha || hoyISO(), d.hora)}` : ', para hoy';
    if (d.asignado && d.asignado !== yo()) t += `, asignado a ${d.asignado}`;
    t += '.';
    if (dup) t = `Ojo: ya hay un lead con ese teléfono, ${dup.cliente}, de ${dup.asignado_a}. ` + t;
    return t + ' ¿Confirmo?';
  }
  async function guardarLead(d) {
    const item = {
      id: nuevoId(), cliente: d.cliente, telefono: d.telefono, interes: d.interes, origen: d.origen,
      asignado_a: d.asignado || yo(), fecha_asignacion: d.fecha || hoyISO(), hora_limite: d.hora || '',
      estado: d.estado || 'pendiente', resultado: '', hora_contacto: d.estado === 'esperando_horario' ? 0 : '', notas: d.notas || ''
    };
    if (d.calif) Object.assign(item, d.calif, { recordatorios: 0 });
    const r = await Hub().guardar('add', 'leads', item);
    ultimo = { tabla: 'leads', item };
    return resultadoGuardado(r, `Listo, cargué a ${primerNombre(item.cliente)}.`);
  }
  function resultadoGuardado(r, texto) {
    if (r && r.pendiente) return ok(texto.replace(/\.$/, '') + ', sin señal por ahora: lo mando al Hub apenas vuelva la conexión.');
    if (r && r.ok === false) return ok(r.error === 'sin_permiso' ? 'El Hub no me deja guardar eso con tu usuario.' : 'El Hub no aceptó el cambio. Probalo desde el Hub.');
    return ok(texto);
  }

  /* ── Entrevista ───────────────────────────────────────────────── */
  const PREG_ENT = {
    cliente: () => '¿Con quién es la entrevista?',
    fecha: (d) => `¿Qué día es la entrevista con ${primerNombre(d.cliente)}?`,
    hora: () => '¿A qué hora?',
    lugar: () => '¿Dónde? En la agencia, a domicilio o virtual.',
    vehiculo: (d) => `¿Qué vehículo le interesa a ${primerNombre(d.cliente)}?`,
    domicilio: () => '¿Cuál es la dirección?',
    auto_usado: (d) => `¿Con qué vehículo vas? ${d._flota.length ? d._flota.join(', ') + ', o tu' : 'Tu'} vehículo particular.`
  };
  function faltaEnt(d) {
    for (const k of ['cliente', 'fecha', 'hora', 'lugar', 'vehiculo']) if (!d[k]) return k;
    if (d.lugar === 'Domicilio' && !d.domicilio) return 'domicilio';
    if (d.lugar === 'Domicilio' && !d.auto_usado) return 'auto_usado';
    return null;
  }
  function resumenEnt(d) {
    let t = `Agendo entrevista con ${d.cliente}, ${fechaHora(d.fecha, d.hora)}, ${d.lugar === 'Agencia' ? 'en la agencia' : d.lugar === 'Virtual' ? 'virtual' : 'a domicilio en ' + d.domicilio}, por ${d.vehiculo}`;
    if (d.lead_id) t += ', desde su lead';
    return t + '. ¿Confirmo?';
  }
  async function guardarEnt(d) {
    const db = await Hub().datos();
    const item = {
      id: nuevoId(), cliente: d.cliente, vehiculo: d.vehiculo, asesor: yo(), fecha: d.fecha, hora: d.hora,
      estado: 'pendiente', resultado: '', notas: d.notas || '', lugar: d.lugar,
      auto_usado: d.lugar === 'Domicilio' ? d.auto_usado : '', nro_contrato: '', monto: '', lead_id: d.lead_id || '',
      domicilio: d.lugar === 'Domicilio' ? d.domicilio : '', lat: '', lng: ''
    };
    const r = await Hub().guardar('add', 'agenda', item);
    if (d.lead_id) {
      const lead = db.leads.find(l => String(l.id) === String(d.lead_id));
      if (lead && lead.estado !== 'entrevista_pactada') await cambiarLead(lead, { estado: 'entrevista_pactada' });
    }
    ultimo = { tabla: 'agenda', item };
    return resultadoGuardado(r, `Listo, entrevista agendada con ${primerNombre(item.cliente)} ${fechaHora(item.fecha, item.hora)}.`);
  }

  /** Cambia campos de un lead. Al salir de «pendiente», marca el contacto igual que el Hub. */
  async function cambiarLead(lead, campos) {
    const c = Object.assign({ id: lead.id }, campos);
    if (campos.estado && (lead.hora_contacto === '' || lead.hora_contacto == null)) {
      const t0 = parseInt(lead.id, 10);
      if (!isNaN(t0) && t0 > 1e12) { const min = Math.round((Date.now() - t0) / 60000); c.hora_contacto = (min >= 0 && min < 43200) ? min : ''; }
    }
    const lleno = Object.assign({}, lead, c);
    return Hub().guardar('update', 'leads', lleno);
  }
  async function cambiarEnt(ent, campos) {
    const lleno = Object.assign({}, ent, campos);
    const r = await Hub().guardar('update', 'agenda', lleno);
    // Igual que el Hub: el lead acompaña a su entrevista
    if (ent.lead_id) {
      const db = await Hub().datos();
      const lead = db.leads.find(l => String(l.id) === String(ent.lead_id));
      if (lead) {
        const nuevo = (lleno.estado === 'cancelado' || lleno.resultado === 'seguimiento') ? 'en_seguimiento' : lleno.resultado === 'descartado' ? 'descartado' : 'entrevista_pactada';
        if (lead.estado !== nuevo) await cambiarLead(lead, { estado: nuevo });
      }
    }
    return r;
  }
  const sumarNota = (antes, nueva) => [String(antes || '').trim(), nueva].filter(Boolean).join(' · ');
  const sello = () => { const d = new Date(); return `${d.getDate()}/${d.getMonth() + 1} ${ahoraHM()}`; };

  /* ── Resolver a quién se refiere ─────────────────────────────── */
  async function resolverCliente(texto, preferir) {
    const db = await Hub().datos();
    const ref = I.referencia(texto);
    if (!ref) return ultimo ? { unico: ultimo } : { nadie: true };
    const ents = buscar(ref, misEntrevistas(db).filter(a => a.estado === 'pendiente' || (a.estado === 'realizado' && !a.resultado)));
    const leads = buscar(ref, misLeads(db).filter(l => ABIERTOS.includes(l.estado)));
    const todos = preferir === 'agenda' ? [...ents.map(item => ({ tabla: 'agenda', item })), ...leads.map(item => ({ tabla: 'leads', item }))]
      : preferir === 'leads' ? [...leads.map(item => ({ tabla: 'leads', item })), ...ents.map(item => ({ tabla: 'agenda', item }))]
        : [...ents.map(item => ({ tabla: 'agenda', item })), ...leads.map(item => ({ tabla: 'leads', item }))];
    // Si está como entrevista y como lead de esa entrevista, vale la entrevista
    const sinDobles = todos.filter(o => !(o.tabla === 'leads' && todos.some(e => e.tabla === 'agenda' && String(e.item.lead_id) === String(o.item.id))));
    if (!sinDobles.length) return { nadie: true, ref };
    const prim = sinDobles.filter(o => o.tabla === sinDobles[0].tabla);
    if (prim.length === 1) return { unico: prim[0] };
    return { varios: prim.slice(0, 4), ref };
  }
  const describir = (o) => o.tabla === 'leads' ? `${o.item.cliente} ${o.item.interes || ''}` : `${o.item.cliente} ${o.item.vehiculo || ''} ${diaDe(o.item.fecha)}`;
  const decirOpcion = (o, i) => `${['el primero', 'el segundo', 'el tercero', 'el cuarto'][i]}, ${o.item.cliente}${o.tabla === 'leads' ? (o.item.interes ? ' con ' + o.item.interes : '') : ', entrevista ' + H.fechaEnVoz(diaDe(o.item.fecha))}`;

  /* ── Asistencia: la propia, o la de otra persona si es la gerencia ── */
  async function marcarAsistencia(marca, texto) {
    const s = H.norm(texto), hora = H.cuando(texto).hora || '';
    const queMarca = marca === 'entrada' ? 'ingreso' : 'salida';
    // «Marcar salida de Melisa Alanís a las 13:30»
    const nombraOtra = /\b(entrada|ingreso|salida|egreso)\s+(de|a|para)\s+(?!(la|el|las|hoy|manana|ayer|mi|las|trabajo)\b)[a-z]{3,}/.test(s) || /\b(marca(le|r)?|ficha(le|r)?)\s+(a|de)\s+[a-z]{3,}/.test(s);
    if (nombraOtra) {
      const u = Hub().usuario() || {};
      if (u.rol !== 'Gerente Comercial') return ok('La asistencia de otra persona la marca solo la gerencia, desde Asistencia en el Hub.');
      let A; try { A = await Hub().asistencia(); } catch (e) { return ok('No pude abrir Asistencia. Revisá la conexión.'); }
      const v = vendedorEn(texto, { personal: ((A && A.personas) || []).map(nombre => ({ nombre })) });
      if (!v) return ok(`No encontré a esa persona en Asistencia. Decime nombre y apellido, por ejemplo: marcá la ${queMarca} de Melisa Alanís a las 13:30.`);
      const quien = v.p.nombre, n = primerNombre(quien);
      let D; try { D = await Hub().asistencia(quien); } catch (e) { return ok('No pude abrir Asistencia. Revisá la conexión.'); }
      const ab = D && D.abierto;
      if (marca === 'entrada') {
        if (ab) return ok(`${n} ya está adentro desde las ${ab.entrada}.`);
        return ok(`El ingreso de otra persona se carga en Asistencia, junto con la hora de salida. Te la abro.`, { accion: { tipo: 'hub', ruta: 'asistencia.html' } });
      }
      if (!ab) return ok(`${n} no tiene un ingreso abierto. Si se olvidó de marcar, cargalo en Asistencia.`, { accion: { tipo: 'hub', ruta: 'asistencia.html' } });
      const h = hora || ahoraHM();
      if (ab.fecha === hoyISO() && h <= String(ab.entrada)) return ok(`${n} entró a las ${ab.entrada}: la salida tiene que ser después.`);
      return confirmar({ tipo: 'asist_otra', quien, body: { id: ab.id, fecha: ab.fecha, entrada: ab.entrada, salida: h, motivo: 'Salida marcada por voz con Hubbie' } },
        `Marco la salida de ${quien} a las ${h}${ab.fecha !== hoyISO() ? ' del ' + H.fechaEnVoz(ab.fecha) : ''}. Entró a las ${ab.entrada}. ¿Confirmo?`);
    }
    const aviso = hora && Math.abs(minutosDe(hora) - minutosDe(ahoraHM())) > 10 ? ' La marca propia va con la hora actual.' : '';
    return confirmar({ tipo: 'asistencia', marca, texto }, `¿Marco tu ${queMarca} a las ${ahoraHM()}?${aviso}`);
  }
  const minutosDe = (hm) => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + (m || 0); };

  // «Seguimiento, vuelve el lunes con el marido»: lo que viene después del resultado es la observación
  function notaDespues(texto) {
    const t = I.limpiar(texto), m = t.match(/\b(en seguimiento|seguimiento|lo va a pensar|lo esta pensando|descartad[oa]|descartalo|descartala|no le (interesa|intereso)|no le gusto)\b[\s,.;:-]*(.*)$/);
    const resto = m ? m[3].replace(/^(y|porque|que|con la nota|nota)\s+/, '').trim() : '';
    return resto.split(' ').length >= 2 ? resto[0].toUpperCase() + resto.slice(1) : '';
  }

  /* ── Observaciones ────────────────────────────────────────────── */
  const TEL_MAL = /\b(no pertenece|no corresponde|equivocado|incorrecto|erroneo|inexistente|no existe|fuera de servicio|sin servicio|dado de baja|apagado|buzon|ocupado)\b/;
  function textoNota(texto, cliente) {
    let t = I.limpiar(texto)
      .replace(/^(anota(le|me)?|agrega(le)?|pone(le)?|carga(le)?|suma(le)?)( una| la| esta| de)?( nota| observacion| observaciones| comentario)?( que| a| en| al)?\b\s*/, '')
      .replace(/^(nota|observacion)\s*/, '').replace(/^(en|a|al|de) (el lead de |la entrevista de |la ficha de )?/, '').trim();
    // «anotale a Italo que…»: el nombre del cliente no va en la nota
    if (cliente) {
      const pal = H.norm(cliente).split(' ').filter(Boolean);
      for (let k = pal.length; k >= 1; k--) {
        const re = new RegExp('^(a |al |de |en )?' + pal.slice(0, k).join(' ') + '\\b( que)?\\s*');
        if (re.test(t)) { t = t.replace(re, ''); break; }
      }
      t = t.replace(/^que\s+/, '');
    }
    if (TEL_MAL.test(t) && !/^(telefono|numero|celular|el telefono|el numero)/.test(t)) t = 'teléfono: ' + t;
    t = t.replace(/^telefono\b/, 'teléfono').replace(/^numero\b/, 'número');
    return t ? t[0].toUpperCase() + t.slice(1) : '';
  }
  function anotar(o, texto) {
    const it = o.item, n = primerNombre(it.cliente), nt = textoNota(texto, it.cliente);
    if (!nt) { pend = { tipo: 'nota_que', obj: o }; return ok(`¿Qué le anoto a ${n}?`); }
    ultimo = o;
    const extra = o.tabla === 'leads' && TEL_MAL.test(H.norm(nt)) ? ' Si no hay otro número, decime: descartalo.' : '';
    const campos = { notas: sumarNota(it.notas, `${nt} ${sello()}`) };
    return confirmar(o.tabla === 'leads' ? { tipo: 'lead_cambio', lead: it, campos, listo: `Anotado en ${n}.${extra}` } : { tipo: 'ent_cambio', ent: it, campos, listo: `Anotado en la entrevista de ${n}.` },
      `Le anoto a ${it.cliente}: «${nt}». ¿Confirmo?`);
  }

  /* ── Acciones sobre un cliente ya identificado ───────────────── */
  async function accionSobre(tipo, obj, texto) {
    const it = obj.item, n = primerNombre(it.cliente);
    const db = await Hub().datos();
    ultimo = obj;
    if (tipo === 'borrar') {
      const que = obj.tabla === 'leads' ? `el lead de ${it.cliente}` : `la entrevista con ${it.cliente} ${fechaHora(diaDe(it.fecha), horaDe(it.hora))}`;
      if (obj.tabla === 'leads' && entrevistaDeLead(db, it)) return ok(`${n} tiene una entrevista pactada. Borrá primero la entrevista, o cancelala.`);
      return confirmar({ tipo: 'borrar', obj }, `Borro ${que}. Queda una copia en Eliminados del Hub. ¿Confirmo?`);
    }
    if (obj.tabla === 'leads' && tipo === 'ent_realizada') {
      const e = entrevistaDeLead(db, it);
      return e ? accionSobre(tipo, { tabla: 'agenda', item: e }, texto) : ok(`${n} no tiene una entrevista pactada.`);
    }
    if (obj.tabla === 'leads') {
      if (entrevistaDeLead(db, it) && ['lead_noatiende', 'seguimiento', 'descartar', 'esperando', 'reprogramar'].includes(tipo)) {
        const e = entrevistaDeLead(db, it);
        if (tipo === 'seguimiento' || tipo === 'descartar') return accionSobre(tipo, { tabla: 'agenda', item: e }, texto);
        return ok(`${n} tiene una entrevista pactada ${fechaHora(diaDe(e.fecha), horaDe(e.hora))}. Cambiá la entrevista, no el lead.`);
      }
      if (tipo === 'lead_noatiende') {
        // «No atiende, lo llamo el viernes»: se anota y se reprograma de una
        const c = H.cuando(texto.replace(/\bno (me )?(atiende|atendio|contesta|contesto|responde|respondio)( hoy)?\b/g, ''));
        if (c.hora || (c.fecha && c.fecha !== hoyISO())) {
          const f = c.fecha || hoyISO();
          return confirmar({ tipo: 'lead_cambio', lead: it, campos: { notas: sumarNota(it.notas, `No atendió ${sello()}`), fecha_asignacion: f, hora_limite: c.hora || '' }, listo: `Anotado. ${n} queda para ${fechaHora(f, c.hora)}.` }, `Anoto que ${it.cliente} no atendió y lo paso para ${fechaHora(f, c.hora)}. ¿Confirmo?`);
        }
        return confirmar({ tipo: 'lead_cambio', lead: it, campos: { notas: sumarNota(it.notas, `No atendió ${sello()}`) }, listo: `Anotado. Si querés, decime cuándo lo volvés a llamar.` }, `Anoto que ${it.cliente} no atendió. ¿Confirmo?`);
      }
      if (tipo === 'seguimiento') { const nt = I.nota(texto) || notaDespues(texto); return confirmar({ tipo: 'lead_cambio', lead: it, campos: { estado: 'en_seguimiento', notas: nt ? sumarNota(it.notas, nt) : it.notas }, listo: `Listo, ${n} pasó a seguimiento.` }, `Paso a ${it.cliente} a seguimiento${nt ? ', con la nota: ' + nt : ''}. ¿Confirmo?`); }
      if (tipo === 'descartar') { const nt = I.nota(texto) || notaDespues(texto); return confirmar({ tipo: 'lead_cambio', lead: it, campos: { estado: 'descartado', notas: nt ? sumarNota(it.notas, nt) : it.notas }, listo: `Listo, descarté a ${n}.` }, `Descarto a ${it.cliente}${nt ? ', con la nota: ' + nt : ''}. ¿Confirmo?`); }
      if (tipo === 'esperando') return confirmar({ tipo: 'lead_cambio', lead: it, campos: { estado: 'esperando_horario' }, listo: `Listo, ${n} quedó esperando horario.` }, `Paso a ${it.cliente} a esperando horario. ¿Confirmo?`);
      if (tipo === 'reprogramar') {
        const c = H.cuando(texto);
        if (!c.fecha && !c.hora) { pend = { tipo: 'reprog', obj, esperando: 'cuando' }; return ok(`¿Para cuándo paso a ${n}?`); }
        return confirmar({ tipo: 'lead_cambio', lead: it, campos: { fecha_asignacion: c.fecha || hoyISO(), hora_limite: c.hora || '' }, listo: `Listo, ${n} quedó para ${fechaHora(c.fecha || hoyISO(), c.hora)}.` }, `Paso a ${it.cliente} para ${fechaHora(c.fecha || hoyISO(), c.hora)}. ¿Confirmo?`);
      }
      if (tipo === 'contactado') { pend = { tipo: 'como_quedo', obj }; return ok(`¿Cómo quedó ${n}? Seguimiento, entrevista, esperando horario o descartado.`); }
    } else {
      if (tipo === 'ent_novino') return confirmar({ tipo: 'ent_cambio', ent: it, campos: { estado: 'cancelado', notas: sumarNota(it.notas, `No vino ${sello()}`) }, listo: `Listo. Si querés reprogramarla, decime por ejemplo: ${n} viene el lunes a las 10.` }, `Marco que ${it.cliente} no vino y la entrevista queda cancelada. ¿Confirmo?`);
      if (tipo === 'seguimiento') { const nt = I.nota(texto) || notaDespues(texto); return confirmar({ tipo: 'ent_cambio', ent: it, campos: { estado: 'realizado', resultado: 'seguimiento', notas: nt ? sumarNota(it.notas, nt) : it.notas }, listo: `Listo, la entrevista con ${n} quedó en seguimiento.` }, `La entrevista con ${it.cliente} queda realizada, en seguimiento${nt ? ', con la nota: ' + nt : ''}. ¿Confirmo?`); }
      if (tipo === 'descartar') { const nt = I.nota(texto) || notaDespues(texto); return confirmar({ tipo: 'ent_cambio', ent: it, campos: { estado: 'realizado', resultado: 'descartado', notas: nt ? sumarNota(it.notas, nt) : it.notas }, listo: `Listo, descarté a ${n}.` }, `La entrevista con ${it.cliente} queda realizada y descartada${nt ? ', con la nota: ' + nt : ''}. ¿Confirmo?`); }
      if (tipo === 'ent_venta') return ok(`¡Bien ahí! Para cerrar la venta de ${n} hacen falta el número de contrato y el código del plan, y el Hub los controla. Te abro la agenda del Hub para cargarla.`, { accion: { tipo: 'hub', ruta: 'crm.html?tab=agenda' } });
      if (tipo === 'reprogramar') {
        const c = H.cuando(texto);
        if (!c.fecha && !c.hora) { pend = { tipo: 'reprog', obj, esperando: 'cuando' }; return ok(`¿Para cuándo paso la entrevista con ${n}?`); }
        return confirmar({ tipo: 'ent_cambio', ent: it, campos: { fecha: c.fecha || diaDe(it.fecha), hora: c.hora || horaDe(it.hora) }, listo: `Listo, la entrevista con ${n} pasó para ${fechaHora(c.fecha || diaDe(it.fecha), c.hora || horaDe(it.hora))}.` }, `Paso la entrevista con ${it.cliente} para ${fechaHora(c.fecha || diaDe(it.fecha), c.hora || horaDe(it.hora))}. ¿Confirmo?`);
      }
      if (tipo === 'ent_realizada') {
        if (it.estado !== 'pendiente') return ok(`La entrevista con ${it.cliente} ya está ${it.estado === 'cancelado' ? 'cancelada' : 'realizada'}${it.resultado ? ', ' + resultadoEnVoz(it) : ''}. Si querés cambiar el resultado, decime por ejemplo: ${n} en seguimiento.`);
        pend = { tipo: 'como_quedo_ent', obj };
        return ok(`Paso la entrevista con ${it.cliente}, ${fechaHora(diaDe(it.fecha), horaDe(it.hora))}, a realizada. ¿Cómo quedó: venta, seguimiento o descartado? Podés sumar una observación.`, { tarjeta: { titulo: 'Entrevista', filas: [filaEnt(it)] } });
      }
      if (tipo === 'lead_noatiende') return ok(`${n} tiene una entrevista. Si no vino, decime: ${n} no vino.`);
      if (tipo === 'esperando' || tipo === 'contactado') return ok(`${n} ya tiene entrevista pactada ${fechaHora(diaDe(it.fecha), horaDe(it.hora))}.`);
    }
    return ok('No entendí qué hacer con ese cliente.');
  }
  function confirmar(tarea, texto) { pend = Object.assign({ esperando: 'confirmar' }, tarea); return ok(texto); }

  /* ── Consultas ─────────────────────────────────────────────────── */
  async function consultar(tipo, texto) {
    const db = await Hub().datos();
    const hoy = hoyISO();
    if (tipo === 'vencidos') {
      const v = misLeads(db).filter(vencido).sort((a, b) => limiteLead(a) - limiteLead(b));
      if (!v.length) return ok('No tenés leads vencidos. ¡Al día!');
      ultimaLista = 'vencidos';
      const nombres = v.slice(0, 3).map(l => l.cliente).join(', ');
      return ok(`Tenés ${v.length} ${v.length === 1 ? 'lead vencido' : 'leads vencidos'}: ${nombres}${v.length > 3 ? ' y ' + (v.length - 3) + ' más' : ''}.`,
        { tarjeta: { titulo: 'Leads vencidos', filas: v.map(l => filaLead(l)) } });
    }
    if (tipo === 'leads_hoy') {
      const L = misLeads(db).filter(l => ['pendiente', 'esperando_horario'].includes(l.estado) && diaDe(l.fecha_asignacion) <= hoy);
      if (!L.length) return ok('No tenés leads para llamar hoy.');
      return ok(`Hoy tenés ${L.length} ${L.length === 1 ? 'lead' : 'leads'} para llamar${L.filter(vencido).length ? ', ' + L.filter(vencido).length + ' ya vencidos' : ''}. El primero es ${L[0].cliente}.`,
        { tarjeta: { titulo: 'Leads para hoy', filas: L.map(l => filaLead(l)) } });
    }
    if (tipo === 'ent_hoy' || tipo === 'ent_proxima') {
      const dia = H.cuando(texto).fecha || hoy;
      const E = misEntrevistas(db).filter(a => diaDe(a.fecha) === dia && a.estado !== 'cancelado').sort((a, b) => horaDe(a.hora).localeCompare(horaDe(b.hora)));
      if (tipo === 'ent_proxima') {
        const p = misEntrevistas(db).filter(a => a.estado === 'pendiente' && (diaDe(a.fecha) > hoy || (diaDe(a.fecha) === hoy && horaDe(a.hora) >= ahoraHM()))).sort((a, b) => (diaDe(a.fecha) + horaDe(a.hora)).localeCompare(diaDe(b.fecha) + horaDe(b.hora)))[0];
        if (!p) return ok('No tenés entrevistas pendientes por delante.');
        ultimo = { tabla: 'agenda', item: p };
        return ok(`La próxima es con ${p.cliente}, ${fechaHora(diaDe(p.fecha), horaDe(p.hora))}, ${lugarEnVoz(p)}${p.vehiculo ? ', por ' + p.vehiculo : ''}.`, { tarjeta: { titulo: 'Próxima entrevista', filas: [filaEnt(p)] } });
      }
      const fv = H.fechaEnVoz(dia), quien = fv[0].toUpperCase() + fv.slice(1), paso = dia < hoy;
      if (!E.length) return ok(`${quien} no ${paso ? 'tuviste' : 'tenés'} entrevistas.`);
      if (paso) return ok(`${quien} tuviste ${E.length} ${E.length === 1 ? 'entrevista' : 'entrevistas'}: ${E.slice(0, 4).map(a => `${a.cliente} (${resultadoEnVoz(a)})`).join(', ')}${E.length > 4 ? ' y ' + (E.length - 4) + ' más' : ''}.`,
        { tarjeta: { titulo: `Entrevistas · ${fv}`, filas: E.map(filaEnt) } });
      return ok(`${quien} tenés ${E.length} ${E.length === 1 ? 'entrevista' : 'entrevistas'}: ${E.slice(0, 4).map(a => `${a.cliente} ${H.horaEnVoz(horaDe(a.hora))}`).join(', ')}${E.length > 4 ? ' y ' + (E.length - 4) + ' más' : ''}.`,
        { tarjeta: { titulo: `Entrevistas · ${fv}`, filas: E.map(filaEnt) } });
    }
    if (tipo === 'ent_vencidas') {
      // Entrevistas que ya pasaron y siguen «Pendiente»: falta cargar qué pasó
      const dia = H.cuando(texto).fecha, ya = hoy + ' ' + ahoraHM();
      const E = misEntrevistas(db).filter(a => a.estado === 'pendiente' && (diaDe(a.fecha) + ' ' + horaDe(a.hora)) < ya && (!dia || diaDe(a.fecha) === dia))
        .sort((a, b) => (diaDe(a.fecha) + horaDe(a.hora)).localeCompare(diaDe(b.fecha) + horaDe(b.hora)));
      const cuando = dia ? ' de ' + H.fechaEnVoz(dia).replace(/^el /, '') : '';
      if (!E.length) return ok(`No tenés entrevistas sin cerrar${cuando}. ¡Al día!`);
      ultimaLista = 'ent_vencidas';
      if (E.length === 1) ultimo = { tabla: 'agenda', item: E[0] };
      return ok(`Tenés ${E.length} ${E.length === 1 ? 'entrevista sin cerrar' : 'entrevistas sin cerrar'}${cuando}: ${E.slice(0, 4).map(a => a.cliente).join(', ')}${E.length > 4 ? ' y ' + (E.length - 4) + ' más' : ''}. Falta cargar si hubo venta, seguimiento o no vino.`,
        { tarjeta: { titulo: `Entrevistas sin cerrar${cuando}`, filas: E.map(filaEnt) } });
    }
    if (tipo === 'dia' && (H.cuando(texto).fecha || hoy) !== hoy) {
      const dia = H.cuando(texto).fecha, fv = H.fechaEnVoz(dia), Q = fv[0].toUpperCase() + fv.slice(1);
      const E = misEntrevistas(db).filter(a => diaDe(a.fecha) === dia && a.estado !== 'cancelado').sort((a, b) => horaDe(a.hora).localeCompare(horaDe(b.hora)));
      const L = misLeads(db).filter(l => ['pendiente', 'esperando_horario'].includes(l.estado) && diaDe(l.fecha_asignacion) === dia);
      let t = E.length ? `${Q} tenés ${E.length} ${E.length === 1 ? 'entrevista' : 'entrevistas'}: ${E.slice(0, 4).map(a => `${a.cliente} ${H.horaEnVoz(horaDe(a.hora))}`).join(', ')}` : `${Q} no tenés entrevistas`;
      t += L.length ? `, y ${L.length} ${L.length === 1 ? 'lead para llamar' : 'leads para llamar'}.` : '.';
      return ok(t, { tarjeta: { titulo: `Tu agenda · ${fv}`, filas: [...E.map(filaEnt), ...L.map(l => filaLead(l))] } });
    }
    if (tipo === 'dia') {
      const E = misEntrevistas(db).filter(a => diaDe(a.fecha) === hoy && a.estado !== 'cancelado').sort((a, b) => horaDe(a.hora).localeCompare(horaDe(b.hora)));
      const L = misLeads(db).filter(l => ['pendiente', 'esperando_horario'].includes(l.estado) && diaDe(l.fecha_asignacion) <= hoy);
      const V = L.filter(vencido);
      const prox = E.find(a => a.estado === 'pendiente' && horaDe(a.hora) >= ahoraHM());
      let t = E.length ? `Hoy tenés ${E.length} ${E.length === 1 ? 'entrevista' : 'entrevistas'}` : 'Hoy no tenés entrevistas';
      t += prox ? `, la próxima con ${prox.cliente} ${H.horaEnVoz(horaDe(prox.hora))}` : '';
      t += `. ${L.length ? (L.length === 1 ? 'Tenés 1 lead para llamar' : 'Tenés ' + L.length + ' leads para llamar') : 'No tenés leads para llamar'}`;
      t += V.length ? `, de los cuales ${V.length} ${V.length === 1 ? 'está vencido' : 'están vencidos'}: arrancá por ${V[0].cliente}.` : '.';
      if (db.padrinos_saludar) t += ` Y te toca escribirle a ${db.padrinos_saludar} ${db.padrinos_saludar === 1 ? 'padrino' : 'padrinos'}.`;
      return ok(t, { tarjeta: { titulo: 'Tu día', filas: [...E.map(filaEnt), ...L.map(l => filaLead(l))] } });
    }
    if (tipo === 'meta' || tipo === 'dias') {
      const mes = hoy.slice(0, 7), dh = H.diasHabiles();
      if (tipo === 'dias') return ok(`Quedan ${dh} ${dh === 1 ? 'día hábil' : 'días hábiles'} en el mes, contando hoy. El mes cierra el ${new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate()}.`);
      const ventas = db.agenda.filter(a => String(a.asesor) === yo() && a.resultado === 'venta' && diaDe(a.fecha).startsWith(mes)).length;
      const meta = (db.metas || []).find(m => m.mes === mes && String(m.asesor) === yo());
      if (!meta || !meta.meta) return ok(`Llevás ${ventas} ${ventas === 1 ? 'venta' : 'ventas'} este mes. No tenés una meta cargada en el Hub. Quedan ${dh} días hábiles.`);
      const falta = Math.max(0, meta.meta - ventas);
      return ok(falta ? `Llevás ${ventas} de ${meta.meta}. Te ${falta === 1 ? 'falta 1 venta' : 'faltan ' + falta + ' ventas'} y quedan ${dh} días hábiles.` : `¡Meta cumplida! Llevás ${ventas} de ${meta.meta}. Quedan ${dh} días hábiles para pasarla.`);
    }
    if (tipo === 'ent_donde') {
      const r = await resolverCliente(texto, 'agenda');
      const e = r.unico && r.unico.tabla === 'agenda' ? r.unico.item : null;
      if (!e) return ok(r.ref ? `No encontré una entrevista con ${H.titulo(r.ref)}.` : '¿La entrevista con quién?');
      ultimo = { tabla: 'agenda', item: e };
      if (e.lugar === 'Domicilio') {
        const url = e.lat && e.lng ? `https://www.google.com/maps/search/?api=1&query=${e.lat},${e.lng}` : /^https?:/.test(e.domicilio || '') ? e.domicilio : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((e.domicilio || '') + ', Mendoza, Argentina')}`;
        return ok(`Es a domicilio${e.domicilio && !/^https?:/.test(e.domicilio) ? ', en ' + e.domicilio : ''}. Te abro el mapa.`, { accion: { tipo: 'url', url } });
      }
      return ok(`La entrevista con ${primerNombre(e.cliente)} es ${e.lugar === 'Virtual' ? 'virtual' : 'en la agencia'}, ${fechaHora(diaDe(e.fecha), horaDe(e.hora))}.`);
    }
    return null;
  }
  const lugarEnVoz = (a) => a.lugar === 'Domicilio' ? 'a domicilio' + (a.domicilio && !/^https?:/.test(a.domicilio) ? ' en ' + a.domicilio : '') : a.lugar === 'Virtual' ? 'virtual' : 'en la agencia';
  function filaLead(l) {
    const v = vencido(l);
    return { t: l.cliente, s: `${l.interes || 'Sin interés cargado'} · ${v ? 'vencido' : l.estado === 'esperando_horario' ? 'esperando horario' : 'para ' + (H.fechaEnVoz(diaDe(l.fecha_asignacion)) || 'hoy')}${horaDe(l.hora_limite) ? ' ' + horaDe(l.hora_limite) : ''}`, marca: v ? 'mal' : '', tel: l.telefono, ref: { tabla: 'leads', id: l.id } };
  }
  const resultadoEnVoz = (a) => a.resultado === 'venta' ? 'venta' : a.resultado === 'seguimiento' ? 'en seguimiento' : a.resultado === 'descartado' ? 'descartada' : a.estado === 'cancelado' ? 'no vino' : a.estado === 'realizado' ? 'realizada' : 'sin cerrar';
  function filaEnt(a) {
    const f = diaDe(a.fecha), dm = f && f !== hoyISO() ? f.slice(8, 10) + '/' + f.slice(5, 7) + ' ' : '';
    return { t: `${dm}${horaDe(a.hora)} · ${a.cliente}`, s: `${a.vehiculo || ''} · ${a.lugar || 'Agencia'}${a.resultado ? ' · ' + a.resultado : a.estado === 'realizado' ? ' · realizada' : ''}`, marca: a.resultado === 'venta' ? 'bien' : '', ref: { tabla: 'agenda', id: a.id } };
  }

  /* ── Radar y Guía ───────────────────────────────────────────────── */
  /* ── Radar por precio: «autos de 12 a 15 millones», «hasta 15 palos», «alrededor de 13 millones» ── */
  function rangoPrecio(texto) {
    const s = H.norm(texto), M = H.montos(texto), vals = [];
    if (!/\b(millon|millones|palos|lucas|pesos)\b|\$/.test(s + ' ' + texto)) return null;
    M.forEach((m, k) => {
      if (m.mult || m.valor >= 100000) { vals.push(m.valor); return; }
      // «de 12 a 15 millones», «entre 12 y 15 palos»: el primero toma la unidad del segundo
      const sig = M[k + 1];
      if (sig && sig.mult && sig.ini - m.fin <= 2 && m.valor < 1000) vals.push(m.valor * (sig.valor >= 1e6 ? 1e6 : 1e3));
    });
    if (!vals.length) return null;
    if (vals.length >= 2) return { min: Math.min(vals[0], vals[1]), max: Math.max(vals[0], vals[1]) };
    const v = vals[0];
    if (/\b(hasta|menos de|maximo|no mas de|tope|por debajo de|debajo de)\b/.test(s)) return { min: 0, max: v };
    if (/\b(mas de|desde|arriba de|minimo|por encima de|encima de)\b/.test(s)) return { min: v, max: Infinity };
    return { min: Math.round(v * .9), max: Math.round(v * 1.1), aprox: v };
  }
  const CAMIONETAS = /\b(hilux|ranger|amarok|s ?10|frontier|alaskan|toro|saveiro|strada|montana|oroch|maverick|ram|sw ?4|tracker|ecosport|duster|renegade|compass|territory|t ?cross|nivus|kicks|2008|3008|5008|hr ?v|creta|tiggo|sportage|tucson|rav ?4|corolla cross|taos|tiguan|captur|kardian|pulse|fastback|commander|bronco|koleos|kangoo|partner|berlingo|fiorino|hiace|master|sprinter|transit|ducato|expert|trafic|jumpy)\b/;
  async function radarPorPrecio(texto, rg) {
    let st;
    try { st = await Hub().stock(); } catch (e) { return ok(/sin_permiso/.test(e.message) ? 'Tu usuario no tiene acceso al Radar.' : 'No pude abrir el Radar. Revisá la conexión.'); }
    const s = H.norm(texto), anioHoy = new Date().getFullYear();
    const camioneta = /\bcamionetas?|utilitarios?|pick ?ups?|suv\b/.test(s);
    const cero = /\b0 ?km|cero kilometro|nuevos?\b/.test(s);
    // Si nombra un modelo («Onix entre 12 y 15»), se filtra también por modelo
    const resto = I.vehiculo(texto).texto.split(' ').filter(w => w.length > 1 && !/^\d+$/.test(w) &&
      !/^(autos?|usados?|vehiculos?|unidades|camionetas?|utilitarios?|listado|listame|opciones|algo|entre|hasta|desde|alrededor|millon|millones|palos|lucas|pesos|maximo|minimo|tope|arriba|abajo|debajo|encima|cliente|clientes|nuevos?|km|cero|kilometros?|dame|pasame|traeme|quiero|necesito|ver|cuales|cuantos|hay|mil|como|por|parte|precio|x5|o|a|y)$/.test(w));
    const L = (st.autos || []).map(a => ({ a, x5: A.precioX5(a) }))
      .filter(o => o.x5 && o.x5 >= rg.min && o.x5 <= rg.max)
      .filter(o => cero ? o.a.anio >= anioHoy : true)
      .filter(o => !camioneta || CAMIONETAS.test(H.norm(`${o.a.modelo} ${o.a.version || ''}`)))
      .filter(o => !resto.length || coincide(`${o.a.marca} ${o.a.modelo} ${o.a.version || ''}`, resto))
      .sort((x, y) => x.x5 - y.x5);
    const mill = (n) => H.montoEnVoz(n);
    const rango = rg.aprox ? `alrededor de ${mill(rg.aprox)}` : rg.max === Infinity ? `de más de ${mill(rg.min)}` : !rg.min ? `de hasta ${mill(rg.max)}` : `entre ${mill(rg.min)} y ${mill(rg.max)}`;
    const que = (camioneta ? 'camionetas' : 'autos') + (resto.length ? ' ' + H.titulo(resto.join(' ')) : '');
    if (!L.length) return ok(`No hay ${que} ${rango} en el Radar hoy, precio X5.`);
    ultimaLista = 'radar';
    const ej = L.slice(0, 3).map(o => `${o.a.marca} ${o.a.modelo} ${o.a.anio} a ${mill(o.x5)}`).join('; ');
    return ok(`Hay ${L.length} ${L.length === 1 ? que.replace(/s\b/, '') : que} ${rango}, precio X5. ${L.length === 1 ? 'Es' : 'Los más económicos'}: ${ej}.`,
      { tarjeta: { titulo: `Radar · ${rango}`, filas: L.slice(0, 25).map(o => ({ t: `${o.a.marca} ${o.a.modelo} ${o.a.version || ''} ${o.a.anio || ''}`.replace(/\s+/g, ' '), s: `${H.pesos(o.x5)} precio X5${o.a.km != null ? ' · ' + o.a.km.toLocaleString('es-AR') + ' km' : ''}`, url: o.a.url || '' })) } });
  }

  async function radar(texto, siNoHayNada) {
    const rg = rangoPrecio(texto);
    if (rg) return radarPorPrecio(texto, rg);
    const v = I.vehiculo(texto);
    const sN = H.norm(texto);
    // «¿Cuál es el auto más barato del radar?»
    const generico = (t) => !t || t.split(' ').every(w => /^(auto|autos|usado|usados|cliente|clientes|para|compre|vehiculo|vehiculos|unidad|unidades|valor|valores|precio|dame|decime|pasame|cual|cuanto|vale|sale|tenemos|hay|del|todo|todos|stock|opcion)$/.test(w));
    if (/\bmas (barat|economic)/.test(sN) && generico(v.texto)) {
      let st0; try { st0 = await Hub().stock(); } catch (e) { return ok('No pude abrir el Radar. Revisá la conexión.'); }
      const anioHoy = new Date().getFullYear();
      const L0 = (st0.autos || []).map(a => ({ a, x5: A.precioX5(a) })).filter(o => o.x5 && (/0 ?km|cero|nuevo/.test(sN) ? o.a.anio >= anioHoy : o.a.anio < anioHoy)).sort((x, y) => x.x5 - y.x5);
      if (!L0.length) return ok('No hay unidades con precio en el Radar hoy.');
      const b0 = L0[0].a;
      return ok(`El más económico del Radar es ${b0.marca} ${b0.modelo} ${b0.anio}, a ${H.montoEnVoz(L0[0].x5)} precio X5.`, { tarjeta: { titulo: 'Radar · más económicos', filas: L0.slice(0, 10).map(o => ({ t: `${o.a.marca} ${o.a.modelo} ${o.a.version || ''} ${o.a.anio || ''}`.replace(/\s+/g, ' '), s: `${H.pesos(o.x5)} precio X5${o.a.km != null ? ' · ' + o.a.km.toLocaleString('es-AR') + ' km' : ''}`, url: o.a.url || '' })) } });
    }
    // «Buscá a Daniel Eduardo»: si lo buscado es un cliente y no un auto, se muestra el cliente
    if (v.texto && !v.anio) {
      const db = await Hub().datos();
      const L = buscar(v.texto, [...misLeads(db), ...misEntrevistas(db)]);
      if (L.length && H.parecido(v.texto, L[0].cliente) >= Math.max(1, v.texto.split(' ').length - .3)) return procesar_('buscá el lead de ' + v.texto);
    }
    if (!v.texto) { pend = { tipo: 'radar', esperando: 'vehiculo' }; return ok('¿Qué auto busco? Decime marca, modelo y año si lo sabés.'); }
    let st;
    try { st = await Hub().stock(); } catch (e) { return ok(/sin_permiso/.test(e.message) ? 'Tu usuario no tiene acceso al Radar.' : 'No pude abrir el Radar. Revisá la conexión.'); }
    let pals = v.texto.split(' ').filter(w => w.length > 1);
    const filtrar = (ps) => (st.autos || []).filter(a => coincide(`${a.marca} ${a.modelo} ${a.version || ''}`, ps) && (!v.anio || a.anio === v.anio));
    let base = filtrar(pals);
    if (!base.length) { const otra = pals.map(w => ALIAS_GUIA[w] || w).join(' ').split(' '); if (otra.join(' ') !== pals.join(' ')) { base = filtrar(otra); } }
    if (!base.length && siNoHayNada) return null;
    const L = base.map(a => ({ a, x5: A.precioX5(a) })).filter(o => o.x5).sort((x, y) => x.x5 - y.x5);
    const que = H.titulo(v.texto) + (v.anio ? ' ' + v.anio : '');
    if (!L.length) return ok(`No hay ${que} en el Radar hoy.`);
    const min = L[0], max = L[L.length - 1];
    let t = L.length === 1 ? `Hay un ${que} en el Radar, a ${H.montoEnVoz(min.x5)} precio X5` : `Hay ${L.length} ${que} en el Radar, de ${H.montoEnVoz(min.x5)} a ${H.montoEnVoz(max.x5)} precio X5`;
    t += L.length === 1 ? `${min.a.km != null ? ', con ' + Math.round(min.a.km / 1000) + ' mil kilómetros' : ''}.` : `. El más económico es ${min.a.marca} ${min.a.modelo} ${min.a.anio}${min.a.km != null ? ', con ' + Math.round(min.a.km / 1000) + ' mil kilómetros' : ''}.`;
    return ok(t, { tarjeta: { titulo: `Radar · ${que}`, filas: L.slice(0, 12).map(o => ({ t: `${o.a.marca} ${o.a.modelo} ${o.a.version || ''} ${o.a.anio || ''}`.replace(/\s+/g, ' '), s: `${H.pesos(o.x5)} precio X5${o.a.km != null ? ' · ' + o.a.km.toLocaleString('es-AR') + ' km' : ''}`, url: o.a.url || '' })) } });
  }
  // Nombres con que se dice un modelo y cómo figura en la guía
  const ALIAS_GUIA = { corsa: 'chevrolet classic', 's10': 's 10', 'sw4': 'sw 4', 'trend': 'gol trend', 'vw': 'volkswagen', 'chevy': 'chevrolet' };
  const compacto = (t) => H.norm(t).replace(/[^a-z0-9]/g, '');
  function coincide(texto, pals) {
    const t = H.norm(texto), c = compacto(texto);
    return pals.every(w => t.includes(w) || c.includes(compacto(w)));
  }
  async function guia(texto) {
    const s = H.norm(texto);
    const v = I.vehiculo(texto);
    const pideViejo = /\b(mas viejo|mas vieja|mas antiguo|mas antigua|desde que ano|desde cuando|que anos|primer ano)\b/.test(s);
    let g;
    try { g = await Hub().guia(); } catch (e) { return ok('No pude abrir la guía CCA. Revisá la conexión.'); }
    const anios = new Set();
    Object.values(g.marcas || {}).forEach(ms => Object.values(ms).forEach(vs => vs.forEach(([, a]) => Object.keys(a).forEach(x => x !== '0km' && anios.add(+x)))));
    const lista = [...anios].sort((a, b) => a - b), desde = lista[0], hasta = lista[lista.length - 1];
    const mes = (g.mes || '').slice(5, 7);
    const nomMes = mes ? ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][+mes - 1] : '';
    if (!v.texto) {
      if (pideViejo || /\bguia\b/.test(s)) return ok(`La guía CCA${nomMes ? ' de ' + nomMes : ''} trae valores de ${desde} a ${hasta}, y los 0 km. Antes de ${desde} no figura.`);
      pend = { tipo: 'guia', esperando: 'vehiculo' }; return ok('¿Qué auto busco en la guía? Marca, modelo y año.');
    }
    const buscarEn = (pals, anio) => {
      const hits = [];
      Object.entries(g.marcas || {}).forEach(([marca, modelos]) => Object.entries(modelos).forEach(([modelo, versiones]) => {
        versiones.forEach(([version, valores]) => {
          if (!coincide(`${marca} ${modelo} ${version}`, pals)) return;
          Object.entries(valores).forEach(([a, valor]) => { if (!anio || a === String(anio)) hits.push({ marca, modelo, version, anio: a, valor }); });
        });
      }));
      return hits;
    };
    let pals = v.texto.split(' ').filter(w => w.length > 1);
    let hits = buscarEn(pals, v.anio), alias = null;
    if (!hits.length) {
      const otra = pals.map(w => ALIAS_GUIA[w] || w);
      if (otra.join(' ') !== pals.join(' ')) { const h2 = buscarEn(otra.join(' ').split(' '), v.anio); if (h2.length) { hits = h2; alias = otra.join(' '); pals = otra; } }
    }
    if (!hits.length && pals.length > 1) {
      // Probar con la palabra más característica (sacando la marca)
      const sinMarca = pals.filter(w => !Object.keys(g.marcas || {}).some(m => H.norm(m) === w));
      if (sinMarca.length && sinMarca.length < pals.length) hits = buscarEn(sinMarca, v.anio);
    }
    const que = H.titulo(v.texto) + (v.anio ? ' ' + v.anio : '');
    if (!hits.length) {
      if (v.anio && v.anio < desde) return ok(`La guía CCA arranca en ${desde}: un ${que} no figura. Para ese año hay que tasarlo aparte.`);
      const sinAnio = v.anio ? buscarEn(pals, null) : [];
      if (sinAnio.length) { const as = [...new Set(sinAnio.map(h => h.anio))].filter(a => a !== '0km').sort(); return ok(`No hay ${que} en la guía. De ese modelo hay de ${as[0]} a ${as[as.length - 1]}.`); }
      return ok(`No encontré ${que} en la guía CCA. Probá con la marca y el modelo, por ejemplo: Chevrolet Classic 2013.`);
    }
    const nota = alias ? ` En la guía figura como ${H.titulo(alias)}.` : '';
    const anH = [...new Set(hits.map(h => h.anio))].filter(a => a !== '0km').sort();
    if (pideViejo) {
      const viejo = anH[0], h0 = hits.filter(h => h.anio === viejo).sort((a, b) => a.valor - b.valor);
      return ok(`El ${H.titulo(v.texto)} más viejo de la guía es ${viejo}, entre ${H.montoEnVoz(h0[0].valor)} y ${H.montoEnVoz(h0[h0.length - 1].valor)} según la versión.${nota}`, { tarjeta: { titulo: `Guía CCA · ${H.titulo(v.texto)} ${viejo}`, filas: h0.map(h => ({ t: `${h.marca} ${h.modelo} ${h.version}`, s: `${h.anio} · ${H.pesos(h.valor)}` })) } });
    }
    if (!v.anio) {
      pend = { tipo: 'guia', esperando: 'anio', texto: pals.join(' ') };
      return ok(`¿De qué año? En la guía hay ${H.titulo(v.texto)} de ${anH[0]} a ${anH[anH.length - 1]}${hits.some(h => h.anio === '0km') ? ' y 0 km' : ''}.${nota}`);
    }
    hits.sort((a, b) => a.valor - b.valor);
    const lo = hits[0].valor, hi = hits[hits.length - 1].valor;
    const t = lo === hi ? `La guía CCA${nomMes ? ' de ' + nomMes : ''} da ${H.montoEnVoz(lo)} por un ${que}.`
      : `La guía CCA${nomMes ? ' de ' + nomMes : ''} da por un ${que} entre ${H.montoEnVoz(lo)} y ${H.montoEnVoz(hi)}, según la versión.`;
    return ok(t + nota + ' Es solo el valor de guía, como referencia de toma.', { tarjeta: { titulo: `Guía CCA · ${que}`, filas: hits.slice(0, 15).map(h => ({ t: `${h.marca} ${h.modelo} ${h.version}`, s: `${h.anio} · ${H.pesos(h.valor)}` })) } });
  }

  /* ── Armador de Plan ────────────────────────────────────────────── */
  const PREG_PLAN = {
    cuota: () => '¿Cuánto puede pagar por mes?',
    capital: () => '¿Tiene capital o un usado para entregar? Decime cuánto, o «sin capital».',
    tipo: () => '¿Es para auto o para moto?'
  };
  function faltaPlan(d) {
    if (!d.cuota) return 'cuota';
    if (d.efectivo == null && d.usado == null && !d.sinCapital && !d._capPreg) return 'capital';
    if (!d.tipo && !d._tipoPreg) return 'tipo';
    return null;
  }
  async function armar(d) {
    const [reglas, stock, base] = await Promise.all([Hub().reglasArmador(), Hub().stock().catch(() => null), Hub().baseSimulador()]);
    const r = A.calcular({ cuota: d.cuota, usado: d.usado || 0, efectivo: d.efectivo || 0, tipo: d.tipo || 'auto', urg: d.urg || 'medio' }, { reglas, stock, base });
    const t = A.enVoz(r, H, d.cliente);
    if (!r.s || r.s.noLlega) return ok(t);
    const s = r.s, K = (d.usado || 0) + (d.efectivo || 0);
    const URG = { ya: 'Urgente', medio: '1 a 5 meses', tiempo: 'Tiene tiempo' };
    pend = { tipo: 'plan_guardar', esperando: 'sino', datos: { cliente: d.cliente, interes: d.tipo === 'moto' ? 'Moto' : (d.cero ? '0 km' : 'Usado'), estado: 'esperando_horario',
      notas: `Hubbie · Armador: ${s.nombre} · anticipo ${H.pesos(s.cuota)}${s.k ? ' · retira desde el anticipo ' + s.k : ''} · capital ${H.pesos(K)} · ${URG[d.urg || 'medio']} · disponible usados ${H.pesos(s.poder)}${s.poder0 ? ' · 0 km ' + H.pesos(s.poder0) : ''}`,
      calif: { calif_sistema: s.nombre, calif_cuota: s.cuota, calif_capital: K, calif_urgencia: URG[d.urg || 'medio'], calif_usado: s.poder, calif_0km: s.poder0 || '' } } };
    return ok(t + ' ¿Lo guardo como lead calificado?', { tarjeta: { titulo: 'Armador de Plan', filas: r.lista.map(x => x.ok ? { t: x.nombre, s: `${H.pesos(x.poder)}${x.poder0 ? ' · 0 km ' + H.pesos(x.poder0) : ''} · anticipo ${H.pesos(x.cuota)}${x.k ? ' · retira desde el ' + x.k : ''}`, marca: x === s ? 'bien' : '' } : { t: x.nombre || (x.id === 'p5' ? '5 anticipos' : 'Entrega programada'), s: 'No aplica: ' + x.motivo }) } });
  }

  /* ── Otras herramientas ─────────────────────────────────────────── */
  async function contratos(texto) {
    let r;
    try { r = await Hub().contratos(); } catch (e) { return ok('No pude leer los contratos. Revisá la conexión.'); }
    if (!r || !r.ok) return ok(r && r.error === 'sin_permiso' ? 'Tu usuario no tiene acceso a los contratos.' : 'No pude leer los contratos.');
    const s = H.norm(texto);
    const todos = r.contratos || [];
    const enPoder = (c) => !['Rendido', 'Anulado', 'Disponible'].includes(c.estado);
    const resumen = (L) => {
      const n = {}; L.forEach(c => { n[c.estado] = (n[c.estado] || 0) + 1; });
      return Object.entries(n).map(([e, k]) => `${k} ${e.toLowerCase()}${k > 1 && /o$/.test(e) ? 's' : ''}`).join(', ');
    };
    // ¿De quién? Un vendedor nombrado, todo el equipo, o los propios
    const db = await Hub().datos();
    const nombres = [...new Set([...(db.personal || []).map(p => p.nombre), ...todos.map(c => c.responsable).filter(Boolean)])];
    const quien = nombres.map(n => ({ n, sc: H.parecido(s, n) })).filter(o => o.sc >= 1.5 || (o.sc >= .8 && H.norm(o.n).split(' ').length === 1)).sort((a, b) => b.sc - a.sc)[0];
    const equipo = /\b(vendedores|asesores|equipo|todos|cada uno|cada vendedor|el resto)\b/.test(s) && !/\bmios\b(?!.*\bsino\b)/.test(s.replace(/no los mios sino/, ''));
    if (quien && quien.n !== yo()) {
      const L = todos.filter(c => String(c.responsable) === quien.n && enPoder(c));
      if (!L.length) return ok(`${quien.n} no tiene contratos en su poder.`);
      return ok(`${quien.n} tiene ${L.length} ${L.length === 1 ? 'contrato' : 'contratos'} en su poder: ${resumen(L)}.`, { tarjeta: { titulo: `Contratos · ${quien.n}`, filas: L.map(c => ({ t: `Contrato ${c.numero}`, s: `${c.estado}${c.cliente ? ' · ' + c.cliente : ''}` })) } });
    }
    if (equipo || /\bsino (lo|los) de\b/.test(s)) {
      const L = todos.filter(c => enPoder(c) && c.responsable && String(c.responsable) !== yo());
      if (!L.length) return ok('Ningún vendedor tiene contratos en su poder.');
      const por = {}; L.forEach(c => { (por[c.responsable] = por[c.responsable] || []).push(c); });
      const orden = Object.entries(por).sort((a, b) => b[1].length - a[1].length);
      return ok(`Hay ${L.length} contratos en poder de ${orden.length} ${orden.length === 1 ? 'persona' : 'personas'}: ${orden.slice(0, 5).map(([n, c]) => `${n} ${c.length}`).join(', ')}${orden.length > 5 ? ' y más' : ''}.`,
        { tarjeta: { titulo: 'Contratos en poder del equipo', filas: orden.map(([n, c]) => ({ t: n, s: `${c.length} · ${resumen(c)}` })) } });
    }
    const mios = todos.filter(c => String(c.responsable) === yo());
    if (/sellado|rendir|rendicion/.test(s)) {
      const deber = mios.filter(c => ['Completo', 'Cargado', 'Recibido'].includes(c.estado));
      const total = deber.reduce((a, c) => a + (Number(c.sellado_debido) || 0), 0);
      if (!deber.length) return ok('No tenés sellados pendientes de rendir.');
      return ok(`Tenés ${deber.length} ${deber.length === 1 ? 'contrato' : 'contratos'} con sellado por rendir, ${H.montoEnVoz(total)} en total.`, { tarjeta: { titulo: 'Sellados por rendir', filas: deber.map(c => ({ t: `Contrato ${c.numero}`, s: `${c.cliente || 'sin cliente'} · ${c.estado} · ${H.pesos(c.sellado_debido)}` })) } });
    }
    const L = mios.filter(enPoder);
    if (!L.length) return ok('No tenés contratos en tu poder.' + (Hub().supervisa() ? ' Si querés ver los del equipo, decime: contratos de los vendedores.' : ''));
    return ok(`Tenés ${L.length} ${L.length === 1 ? 'contrato' : 'contratos'} en tu poder: ${resumen(L)}. Los cambios de estado se hacen en el Hub.`, { tarjeta: { titulo: 'Tus contratos', filas: L.map(c => ({ t: `Contrato ${c.numero}`, s: `${c.estado}${c.cliente ? ' · ' + c.cliente : ''}` })) } });
  }
  async function padrinos(texto) {
    let r;
    try { r = await Hub().padrinos(); } catch (e) { return ok('No pude leer los padrinos. Revisá la conexión.'); }
    if (!r || !r.ok) return ok('No pude leer los padrinos.');
    const mios = (r.padrinos || []).filter(p => String(p.asesor) === yo() && p.estado !== 'baja');
    const s = H.norm(texto);
    const hoy = new Date();
    if (/cumple/.test(s)) {
      const semana = /semana/.test(s);
      const L = mios.filter(p => /^\d{4}-\d{2}-\d{2}/.test(p.cumple || '')).filter(p => {
        const c = new Date(hoy.getFullYear(), +p.cumple.slice(5, 7) - 1, +p.cumple.slice(8, 10));
        const d = Math.round((c - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 864e5);
        return semana ? d >= 0 && d <= 7 : d === 0;
      });
      if (!L.length) return ok(semana ? 'Ningún padrino tuyo cumple años esta semana.' : 'Hoy no cumple años ningún padrino tuyo.');
      return ok(`${semana ? 'Esta semana cumplen' : 'Hoy cumple'} ${L.map(p => p.nombre).join(', ')}. Mandale el saludo desde Padrinos en el Hub: ese día suma puntos dobles.`, { accion: { tipo: 'hub', ruta: 'padrinos.html' }, tarjeta: { titulo: 'Cumpleaños', filas: L.map(p => ({ t: p.nombre, s: p.cumple.slice(8, 10) + '/' + p.cumple.slice(5, 7) })) } });
    }
    const dias = (f) => { const t = String(f || '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(t) ? Math.floor((hoy - new Date(t + 'T12:00:00')) / 864e5) : 0; };
    const toca = mios.filter(p => String(p.telefono || '').replace(/\D/g, '').length >= 8 && dias(p.ultimo_contacto || p.alta) >= 60);
    if (!toca.length) return ok('No te toca escribirle a ningún padrino por ahora.');
    return ok(`Te toca escribirle a ${toca.length} ${toca.length === 1 ? 'padrino' : 'padrinos'}: ${toca.slice(0, 3).map(p => p.nombre).join(', ')}${toca.length > 3 ? ' y más' : ''}. Te abro Padrinos para mandar el mensaje con su tarjeta.`, { accion: { tipo: 'hub', ruta: 'padrinos.html' }, tarjeta: { titulo: 'Padrinos para saludar', filas: toca.map(p => ({ t: p.nombre, s: `último contacto hace ${dias(p.ultimo_contacto || p.alta)} días` })) } });
  }

  /* ── Objeciones ─────────────────────────────────────────────────── */
  function objecionAzar(dificil) {
    const L = (root.X5Obj && root.X5Obj.lista) || [];
    const pool = dificil ? L.filter(o => o.etapa === 'cierre') : L;
    const o = pool[Math.floor(Math.random() * pool.length)];
    return o;
  }
  function practicar(texto) {
    const s = H.norm(texto);
    const O = root.X5Obj;
    if (!O) return ok('No tengo cargadas las objeciones.');
    // «¿Cómo respondo "lo tengo que hablar con mi señora"?»
    const m = s.match(/\b(?:como (?:le )?respondo|que le digo (?:si|cuando)|que contesto(?: si| cuando)?)\b(.*)$/);
    if (m && m[1].trim().length > 3) {
      let mejor = null, ms = 0;
      O.lista.forEach(o => [o.corta, ...o.frases].forEach(f => { const sc = H.parecido(m[1], f) / Math.max(2, H.norm(f).split(' ').length) * 2; if (sc > ms) { ms = sc; mejor = o; } }));
      if (!mejor || ms < .4) return ok('No tengo esa objeción. Probá con: no tengo la plata, lo tengo que pensar, lo hablo con mi pareja, o estoy evaluando.');
      const a = mejor.armas[0];
      return ok(`${mejor.corta}. Primero aislá: ${O.texto(mejor.aislar).replace(/[«»]/g, '')} Después, por ejemplo: ${O.texto(a.s)}`);
    }
    const o = objecionAzar(/dificil/.test(s));
    practica = { o };
    pend = { tipo: 'objecion', esperando: 'respuesta' };
    const frase = o.frases[Math.floor(Math.random() * o.frases.length)];
    return ok(`Dale. Soy el cliente: «${frase}» Respondeme como lo harías.`);
  }

  /* ── Ayuda ──────────────────────────────────────────────────────── */
  const AYUDA = 'Podés decirme, por ejemplo: hay un lead nuevo, Juan Pérez, con el teléfono, y qué quiere. O: Juan no atendió. Pasalo a seguimiento. Juan viene mañana a las 10. ¿Qué tengo hoy? ¿Qué leads tengo vencidos? Buscá un Gol Trend 2018 en el radar. ¿Cuánto da la guía por un Corsa 2012? Armemos un plan con 400 mil por mes. O practiquemos objeciones.';

  function comoSeHace(s) {
    if (/entrevista/.test(s) && /lead|pas|convert/.test(s)) return 'Decime por ejemplo: pasá a Juan Pérez a entrevista, el viernes a las 18, en la agencia. Si recién cargaste el lead, alcanza con: pasalo a entrevista.';
    if (/entrevista/.test(s)) return 'Decime por ejemplo: hay una entrevista nueva con Laura Díaz, el sábado a las 10, a domicilio. Lo que falte te lo pregunto.';
    if (/lead|cliente|cargo|cargar/.test(s)) return 'Decime: hay un lead nuevo, y después el nombre, el teléfono y qué quiere. Podés decirlo todo junto o de a partes; lo que falte te lo pregunto.';
    if (/borr|elimin/.test(s)) return 'Decime: borrá el lead de Juan Pérez. Antes de borrar te pido que confirmes.';
    if (/plan|armador/.test(s)) return 'Decime: armemos un plan, tiene 4 millones y puede pagar 400 mil por mes.';
    if (/radar|guia|auto|precio/.test(s)) return 'Decime: buscá un Gol Trend 2018 en el radar, o cuánto da la guía por un Corsa 2012.';
    return AYUDA;
  }

  /* ── Entrada principal ──────────────────────────────────────────── */
  async function procesar(texto) {
    const r = await procesar_(texto).catch(e => {
      if (e && e.message === 'sesion_vencida') return ok('Tu sesión del Hub venció. Entrá de nuevo con tu usuario.', { accion: { tipo: 'salir' } });
      if (e && e.message === 'solo_lectura') return ok('Tu usuario es de solo lectura: puedo consultarte cosas, pero no cargar cambios.');
      if (e && /fetch|network|abort/i.test(e.message || '')) return ok('No tengo conexión con el Hub. Probá en un rato.');
      console.error(e); return ok('Algo falló. Probá de nuevo.');
    });
    if (r && r.decir) ultimaRespuesta = r;
    return r;
  }

  /* ── «… de Mauro Macera», «… que tuvo Mauro»: de qué vendedor se habla ── */
  const CON_VENDEDOR = ['ent_realizada', 'ver_cliente', 'ent_hoy', 'ent_proxima', 'ent_vencidas', 'dia', 'vencidos', 'leads_hoy', 'ent_donde', 'meta'];
  function vendedorEn(texto, db) {
    const s = ' ' + H.norm(texto) + ' ';
    const gente = (db.personal || []).filter(p => p.nombre && String(p.nombre) !== String(yo()));
    let mejor = null;
    for (const p of gente) {
      const pal = H.norm(p.nombre).split(' ').filter(Boolean), nom = pal[0];
      const m = s.match(new RegExp(`\\s((que (tuvo|tiene|hizo|agendo|cargo|atendio|paso|vio)|del? (vendedor|vendedora|asesor|asesora)|de|del|a) )?${nom}((?: [a-z]+){0,2}) `));
      if (!m) continue;
      // Apellido: si lo dijo, tiene que parecerse; si no, alcanza con el nombre
      const resto = (m[5] || '').trim().split(' ').filter(Boolean), ape = pal.slice(1).join(' ');
      let puntos = 1, largo = nom.length + 1;
      if (resto.length && ape) {
        const dicho = resto.slice(0, pal.length - 1).join(' ');
        if (H.parecido(dicho, ape) >= .7) { puntos = 2; largo += dicho.length + 1; }
      }
      const conector = m[2] ? 1 : 0;
      const cand = { p, puntos: puntos + conector, frase: ((m[2] ? m[2] + ' ' : '') + nom + (puntos === 2 ? ' ' + resto.slice(0, pal.length - 1).join(' ') : '')).trim() };
      if (!mejor || cand.puntos > mejor.puntos) mejor = cand;
      else if (cand.puntos === mejor.puntos) mejor.empate = true;
    }
    return mejor && !mejor.empate ? mejor : null;
  }
  function enBocaDe(r, nombre, pasado) {
    if (!r || !r.decir) return r;
    const n = primerNombre(nombre);
    const V = { 'no tenés': pasado ? 'no tuvo' : 'no tiene', 'no tuviste': 'no tuvo', 'tenés': pasado ? 'tuvo' : 'tiene', 'tuviste': 'tuvo', 'llevás': 'lleva', 'te falta': 'le falta', 'te faltan': 'le faltan', 'te toca': 'le toca' };
    let primero = true;
    r.decir = r.decir.replace(/\b(no tenés|no tuviste|tenés|tuviste|llevás|te falta|te faltan|te toca)\b/gi, (m) => {
      const v = V[m.toLowerCase()] || m;
      if (primero) { primero = false; return `${n} ${v}`; }
      return /^[A-Z]/.test(m) ? v[0].toUpperCase() + v.slice(1) : v;
    });
    if (r.tarjeta && r.tarjeta.titulo) r.tarjeta.titulo = /^Tu (día|agenda)/.test(r.tarjeta.titulo) ? r.tarjeta.titulo.replace(/^Tu (día|agenda)/, `Agenda de ${n}`) : `${r.tarjeta.titulo} · ${n}`;
    return r;
  }

  async function procesar_(texto) {
    otroVend = null;
    const d0 = I.detectar(texto);
    if (CON_VENDEDOR.includes(d0.intent) && !pend) {
      const db = await Hub().datos();
      const v = vendedorEn(texto, db);
      if (v) {
        if (!Hub().supervisa()) return ok(`Solo puedo mostrarte lo tuyo. Lo de ${primerNombre(v.p.nombre)} lo ve la supervisión.`);
        otroVend = v.p.nombre;
        const sinVend = H.norm(texto).replace(v.frase, ' ').replace(/\s+/g, ' ').trim();
        const dia = H.cuando(sinVend).fecha;
        const r = await procesar_v(sinVend, I.detectar(sinVend));
        otroVend = null;
        return enBocaDe(r, v.p.nombre, dia && dia < hoyISO() && d0.intent !== 'ent_vencidas');
      }
    }
    return procesar_v(texto, d0);
  }

  async function procesar_v(texto, d) {
    if (d.intent === 'vacio') return null;
    if (d.intent === 'repetir' && ultimaRespuesta) return ultimaRespuesta;
    if (d.intent === 'cancelar') { const habia = !!pend || !!tras; pend = null; practica = null; tras = null; return ok(habia ? 'Listo, lo dejo.' : 'Bueno.', { fin: true }); }

    // ¿Hay una pregunta abierta?
    if (pend) {
      const r = await continuar(texto, d);
      if (r) return r;
    }
    if (tras && Date.now() - tras.t > 10 * 60000) tras = null;
    if (tras && !pend) { const r = await responderComoFue(texto, d); if (r) return r; }

    switch (d.intent) {
      case 'si': case 'no': return ok('¿Qué necesitás?');
      case 'ayuda': return ok(AYUDA);
      case 'como': return ok(comoSeHace(d.s));
      case 'borrar': {
        const r = await resolverCliente(texto, /entrevista/.test(d.s) ? 'agenda' : 'leads');
        if (r.nadie) return ok(r.ref ? `No encontré a ${H.titulo(r.ref)} en tus leads ni en tus entrevistas.` : '¿Qué borro? Decime el nombre del cliente.');
        if (r.varios) { pend = { tipo: 'elegir', opciones: r.varios, intent: 'borrar', texto }; return ok(`Tengo ${r.varios.length} con ese nombre: ${r.varios.map(decirOpcion).join('; ')}. ¿Cuál?`); }
        return accionSobre('borrar', r.unico, texto);
      }
      case 'ver_cliente': {
        let r = await resolverCliente(texto, /entrevista/.test(d.s) ? 'agenda' : 'leads');
        const quiereRes = /\b(resultado|como (le )?(fue|salio)|que paso con)\b/.test(d.s);
        const abrirlo = /^(abri|abrime|abrir|abrile|abreme)\b/.test(d.s);
        if ((/\bentrevista\b/.test(d.s) || quiereRes) && !/\blead\b/.test(d.s)) {
          // Una entrevista puntual: en todas (también las cerradas), del día que diga si lo dice, la más reciente primero
          const db0 = await Hub().datos(), ref = I.referencia(texto), dia = H.cuando(texto).fecha;
          const base = misEntrevistas(db0).filter(a => !dia || diaDe(a.fecha) === dia);
          let E = buscar(ref, base);
          if (!E.length && ref) for (const w of ref.split(' ').filter(x => x.length > 2)) { E = buscar(w, base); if (E.length) break; }
          if (!E.length && !ref && dia) E = base;
          E.sort((a, b) => (diaDe(b.fecha) + horaDe(b.hora)).localeCompare(diaDe(a.fecha) + horaDe(a.hora)));
          if (E.length) r = { unico: { tabla: 'agenda', item: E[0] }, otras: E.length > 1 ? E : null };
          else if (ref || dia) r = { nadie: true, ref: ref || '' };
        }
        if (/\blead\b/.test(d.s)) {
          const db0 = await Hub().datos(), ref = I.referencia(texto);
          const L = buscar(ref, misLeads(db0));
          r = L.length ? { unico: L.length === 1 ? { tabla: 'leads', item: L[0] } : null, varios: L.length > 1 ? L.map(item => ({ tabla: 'leads', item })) : null } : { nadie: true, ref };
        }
        if (r.nadie) return ok(r.ref ? `No encontré a ${H.titulo(r.ref)} en tus leads ni en tus entrevistas.` : quiereRes ? 'No encontré entrevistas ese día.' : '¿A quién busco?');
        const o = r.unico || r.varios[0], it = o.item;
        ultimo = o;
        const db = await Hub().datos();
        if (abrirlo) return ok(`Te abro ${o.tabla === 'leads' ? 'el lead de' : 'la entrevista de'} ${it.cliente} en el Hub.`, { tarjeta: { titulo: o.tabla === 'leads' ? 'Lead' : 'Entrevista', filas: [o.tabla === 'leads' ? filaLead(it) : filaEnt(it)] }, accion: { tipo: 'hub', ruta: `crm.html?tab=${o.tabla === 'leads' ? 'leads' : 'agenda'}&q=` + encodeURIComponent(it.cliente) } });
        if (o.tabla === 'leads') {
          const e = entrevistaDeLead(db, it);
          const est = { pendiente: 'pendiente', esperando_horario: 'esperando horario', entrevista_pactada: 'con entrevista pactada', en_seguimiento: 'en seguimiento', descartado: 'descartado' }[it.estado] || it.estado;
          return ok(`${it.cliente}: ${it.interes || 'sin interés cargado'}, ${est}${e ? ', entrevista ' + fechaHora(diaDe(e.fecha), horaDe(e.hora)) : ', para llamar ' + fechaHora(diaDe(it.fecha_asignacion), horaDe(it.hora_limite))}. Teléfono ${H.telEnVoz(it.telefono)}.${r.varios ? ' Hay otros con el mismo nombre.' : ''}`, Object.assign({ tarjeta: { titulo: 'Lead', filas: [filaLead(it)] } }, abrirlo ? { accion: { tipo: 'hub', ruta: 'crm.html?tab=leads&q=' + encodeURIComponent(it.cliente) } } : {}));
        }
        const yaPaso = (diaDe(it.fecha) + ' ' + horaDe(it.hora)) < hoyISO() + ' ' + ahoraHM();
        const ultNota = String(it.notas || '').split('\n').map(x => x.trim()).filter(Boolean).pop();
        let res = '';
        if (it.estado !== 'pendiente' || yaPaso || quiereRes) res = it.estado === 'pendiente' ? ' Todavía no tiene resultado cargado.' : ` Resultado: ${resultadoEnVoz(it)}.`;
        if (quiereRes && ultNota) res += ` Nota: ${ultNota}.`;
        if (r.otras) res += ` Hay ${r.otras.length - 1} ${r.otras.length === 2 ? 'entrevista más' : 'entrevistas más'} que coinciden.`;
        return ok(`Entrevista con ${it.cliente}, ${fechaHora(diaDe(it.fecha), horaDe(it.hora))}, ${lugarEnVoz(it)}${it.vehiculo ? ', por ' + it.vehiculo : ''}.${res}`,
          Object.assign({ tarjeta: { titulo: r.otras ? 'Entrevistas' : 'Entrevista', filas: (r.otras || [it]).map(filaEnt) } }, abrirlo ? { accion: { tipo: 'hub', ruta: 'crm.html?tab=agenda&q=' + encodeURIComponent(it.cliente) } } : {}));
      }
      case 'reprog_vencidos': {
        const db = await Hub().datos();
        const V = misLeads(db).filter(l => vencido(l) && !entrevistaDeLead(db, l));
        if (!V.length) return ok('No tenés leads vencidos para pasar.');
        const c = H.cuando(texto);
        if (!c.fecha && !c.hora) { pend = { tipo: 'reprog_vencidos', leads: V, esperando: 'cuando' }; return ok(`¿Para cuándo paso tus ${V.length} leads vencidos?`); }
        return confirmar({ tipo: 'reprog_vencidos', leads: V, fecha: c.fecha || hoyISO(), hora: c.hora || '' }, `Paso ${V.length === 1 ? 'tu lead vencido' : 'tus ' + V.length + ' leads vencidos'} para ${fechaHora(c.fecha || hoyISO(), c.hora)}. ¿Confirmo?`);
      }
      case 'cargar_algo': pend = { tipo: 'que_cargar' }; return ok('¿Qué cargo: un lead o una entrevista?');
      case 'lead_nuevo': {
        const datos = I.lead(texto);
        if (datos.asignar) {
          const db = await Hub().datos();
          const p = Hub().supervisa() && db.personal.find(x => H.parecido(datos.asignar, x.nombre) >= .8);
          if (p) datos.asignado = p.nombre;
        }
        // ¿Ya está cargado? «Para mañana tengo un lead para llamar a Daniel Eduardo»
        if (datos.cliente) {
          const db = await Hub().datos();
          const ya = buscar(datos.cliente, misLeads(db).filter(l => ABIERTOS.includes(l.estado)))[0];
          if (ya && H.parecido(datos.cliente, ya.cliente) >= H.norm(datos.cliente).split(' ').length - .3 && (!datos.telefono || H.normTel(ya.telefono) === datos.telefono)) {
            ultimo = { tabla: 'leads', item: ya };
            if ((datos.fecha || datos.hora) && !datos.telefono) return accionSobre('reprogramar', ultimo, texto);
            pend = { tipo: 'lead_existe', datos };
            return ok(`${ya.cliente} ya está en tus leads${ya.interes ? ', con ' + ya.interes : ''}. ¿Es otro cliente y lo cargo igual?`);
          }
        }
        pend = { tipo: 'lead', datos };
        return siguienteLead();
      }
      case 'ent_nueva': case 'ent_desde_lead': {
        const datos = I.entrevista(texto);
        return empezarEntrevista(datos, d.intent === 'ent_desde_lead');
      }
      case 'lead_noatiende': case 'seguimiento': case 'descartar': case 'esperando': case 'contactado': case 'reprogramar': case 'ent_novino': case 'ent_venta': {
        const pref = ['ent_novino', 'ent_venta'].includes(d.intent) ? 'agenda' : ['lead_noatiende', 'esperando', 'contactado'].includes(d.intent) ? 'leads' : null;
        // «Cambiemos la fecha de vencimiento al jueves» justo después de ver los vencidos: son esos
        if (d.intent === 'reprogramar' && !I.referencia(texto) && ultimaLista === 'vencidos') return procesar_('pasá los leads vencidos ' + texto);
        const r = await resolverCliente(texto, pref);
        if (r.nadie) return ok(r.ref ? `No encontré a ${H.titulo(r.ref)} en tus leads ni en tus entrevistas.` : '¿De qué cliente?');
        if (r.varios) { pend = { tipo: 'elegir', opciones: r.varios, intent: d.intent, texto }; return ok(`Tengo ${r.varios.length} con ese nombre: ${r.varios.map(decirOpcion).join('; ')}. ¿Cuál?`); }
        return accionSobre(d.intent, r.unico, texto);
      }
      case 'ent_realizada': {
        // «Pasá una entrevista de Mauro a realizada», «la de Leyla Mansilla a realizada», «pasala a realizada»
        const db = await Hub().datos(), ref = I.referencia(texto);
        if (!ref && ultimo && ultimo.tabla === 'agenda') return accionSobre('ent_realizada', ultimo, texto);
        if (!ref && ultimo && ultimo.tabla === 'leads') { const e = entrevistaDeLead(db, ultimo.item); if (e) return accionSobre('ent_realizada', { tabla: 'agenda', item: e }, texto); }
        const abiertas = misEntrevistas(db).filter(a => a.estado === 'pendiente');
        let E = ref ? buscar(ref, abiertas) : abiertas.filter(a => diaDe(a.fecha) <= hoyISO());
        if (ref && !E.length) E = buscar(ref, misEntrevistas(db));
        E.sort((a, b) => (diaDe(b.fecha) + horaDe(b.hora)).localeCompare(diaDe(a.fecha) + horaDe(a.hora)));
        if (!E.length) return ok(ref ? `No encontré una entrevista de ${H.titulo(ref)}.` : 'No tenés entrevistas sin cerrar.');
        if (E.length === 1) return accionSobre('ent_realizada', { tabla: 'agenda', item: E[0] }, texto);
        const ops = E.slice(0, 5).map(item => ({ tabla: 'agenda', item }));
        pend = { tipo: 'elegir', opciones: ops, intent: 'ent_realizada', texto };
        return ok(`${E.length > 5 ? `Tenés ${E.length} sin cerrar. Las últimas` : `Tenés ${E.length} sin cerrar`}: ${ops.map(decirOpcion).join('; ')}. ¿Cuál?`, { tarjeta: { titulo: 'Entrevistas sin cerrar', filas: ops.map(o => filaEnt(o.item)) } });
      }
      case 'lead_nota': {
        // «Teléfono no pertenece al abonado», «anotale que vuelve en marzo»: va al cliente nombrado o al último
        const db = await Hub().datos(), ref = I.referencia(texto);
        let o = null;
        if (ref) {
          const L = buscar(ref, misLeads(db).filter(l => ABIERTOS.includes(l.estado))), E = buscar(ref, misEntrevistas(db).filter(a => a.estado === 'pendiente'));
          if (L.length === 1 && !E.length) o = { tabla: 'leads', item: L[0] };
          else if (E.length === 1 && !L.length) o = { tabla: 'agenda', item: E[0] };
        }
        o = o || ultimo;
        if (!o) { pend = { tipo: 'nota_quien', texto }; return ok('¿En qué cliente lo anoto?'); }
        return anotar(o, texto);
      }
      case 'vencidos': case 'leads_hoy': case 'ent_hoy': case 'ent_vencidas': case 'ent_proxima': case 'dia': case 'meta': case 'dias': case 'ent_donde':
        return consultar(d.intent, texto);
      case 'radar': return radar(texto);
      case 'precio': {
        const r = await radar(texto, true);
        return r || guia(texto);
      }
      case 'guia': return guia(texto);
      case 'armador': {
        const datos = I.plan(texto);
        pend = { tipo: 'plan', datos };
        return siguientePlan();
      }
      case 'contratos': return contratos(texto);
      case 'padrinos': return padrinos(texto);
      case 'entrada': case 'salida':
        return marcarAsistencia(d.intent, texto);
      case 'objeciones': return practicar(texto);
      case 'llamar': case 'whatsapp': return contactar(d.intent, texto);
      case 'abrir_hub': {
        const s = d.s;
        const ruta = /radar/.test(s) ? 'radar/' : /armador/.test(s) ? 'armador.html' : /contrato/.test(s) ? 'contratos.html' : /padrino/.test(s) ? 'padrinos.html' : /lead/.test(s) ? 'crm.html?tab=leads' : /agenda|crm/.test(s) ? 'crm.html?tab=agenda' : '';
        return ok('Te lo abro.', { accion: { tipo: 'hub', ruta } });
      }
    }
    return ok('No te entendí. Decime, por ejemplo: hay un lead nuevo, o qué tengo hoy. Si querés ver todo lo que puedo hacer, decime ayuda.');
  }

  /* ── «¿Cómo te fue?» ───────────────────────────────────────────── */
  const EJEMPLO_LEAD = 'no atiende, entrevista el jueves a las cinco, lo va a pensar o no le interesa';
  const EJEMPLO_ENT = 'hubo venta, lo va a pensar, no le interesó o no vino';
  /** Hubbie pregunta por el resultado de una llamada o de una entrevista que ya pasó. */
  function despues(obj, tipo) {
    pend = null; practica = null; ultimo = obj;
    tras = { obj, tipo: tipo === 'entrevista' ? 'entrevista' : 'llamada', t: Date.now(), dudas: 0 };
    const it = obj.item, n = primerNombre(it.cliente);
    if (tras.tipo === 'entrevista') return ok(`¿Cómo te fue en la entrevista con ${n}? Por ejemplo: ${EJEMPLO_ENT}.`);
    if (obj.tabla === 'agenda') return ok(`¿Cómo te fue con ${n}? ¿Sigue en pie la entrevista ${fechaHora(diaDe(it.fecha), horaDe(it.hora))}?`);
    return ok(`¿Cómo te fue con ${n}? Por ejemplo: ${EJEMPLO_LEAD}.`);
  }
  const CAMBIOS = ['lead_noatiende', 'seguimiento', 'descartar', 'esperando', 'reprogramar', 'ent_novino', 'ent_venta', 'contactado'];
  async function responderComoFue(texto, d) {
    const T = tras, o = T.obj, n = primerNombre(o.item.cliente);
    // Si nombra a otro cliente, es otra cosa: sigue la conversación normal
    const ref = I.referencia(texto);
    if (ref && H.parecido(ref, o.item.cliente) < .7) {
      const db = await Hub().datos();
      const otro = buscar(ref, [...misLeads(db), ...misEntrevistas(db)]).filter(x => String(x.id) !== String(o.item.id));
      if (otro.length) { tras = null; return null; }
    }
    if (['ent_nueva', 'ent_desde_lead'].includes(d.intent)) {
      tras = null;
      if (o.tabla === 'leads') return empezarEntrevista(Object.assign(I.entrevista(texto), { cliente: o.item.cliente }), true);
      return accionSobre('reprogramar', o, texto);
    }
    if (CAMBIOS.includes(d.intent)) {
      tras = null;
      // En la entrevista, «no le interesa» o «lo va a pensar» van sobre la entrevista; en la llamada, sobre el lead
      return accionSobre(d.intent, o, texto);
    }
    // «La pasamos para el lunes a las 10», «el viernes de nuevo»: es una fecha nueva
    if (['desconocido', 'no'].includes(d.intent)) { const c = H.cuando(texto); if (c.fecha || c.hora) { tras = null; return accionSobre('reprogramar', o, texto); } }
    if (d.intent === 'si') {
      if (o.tabla === 'agenda' && T.tipo === 'llamada') { tras = null; return ok(`Bárbaro, la entrevista con ${n} queda como está.`, { fin: true }); }
      return ok(`¿Y cómo quedó ${n}? Por ejemplo: ${T.tipo === 'entrevista' ? EJEMPLO_ENT : EJEMPLO_LEAD}.`);
    }
    if (d.intent === 'no' && o.tabla === 'agenda' && T.tipo === 'llamada') return ok(`¿La pasamos a otro día, o ${n} no viene más?`);
    if (d.intent === 'desconocido' || d.intent === 'no') {
      T.dudas++;
      if (T.dudas > 1) { tras = null; return null; }
      return ok(`No te entendí bien. ¿Cómo quedó ${n}? Por ejemplo: ${T.tipo === 'entrevista' || o.tabla === 'agenda' ? EJEMPLO_ENT : EJEMPLO_LEAD}.`);
    }
    tras = null; // pidió otra cosa: se atiende normalmente
    return null;
  }

  async function contactar(tipo, texto) {
    const db = await Hub().datos();
    let obj = null;
    const ref = I.referencia(texto);
    if (ref) { const r = await resolverCliente(texto); obj = r.unico || (r.varios && r.varios[0]); }
    obj = obj || ultimo;
    if (!obj) return ok('¿A quién?');
    let tel = obj.item.telefono;
    if (!tel && obj.tabla === 'agenda' && obj.item.lead_id) { const l = db.leads.find(x => String(x.id) === String(obj.item.lead_id)); tel = l && l.telefono; }
    if (!tel) return ok(`No tengo el teléfono de ${primerNombre(obj.item.cliente)}.`);
    const d = H.normTel(tel);
    ultimo = obj;
    if (tipo === 'llamar') return ok(`Llamando a ${primerNombre(obj.item.cliente)}.`, { accion: { tipo: 'url', url: 'tel:' + d, llamada: { tabla: obj.tabla, item: obj.item } } });
    return ok(`Te abro WhatsApp con ${primerNombre(obj.item.cliente)}.`, { accion: { tipo: 'url', url: 'https://wa.me/549' + d } });
  }

  function siguienteLead() {
    const d = pend.datos, f = faltaLead(d);
    if (f) { pend.esperando = f; return ok(PREG_LEAD[f](d)); }
    pend.esperando = 'confirmar';
    return resumenLead(d).then(ok);
  }
  async function empezarEntrevista(datos, desdeLead) {
    const db = await Hub().datos();
    if (!datos.cliente && desdeLead && ultimo && ultimo.tabla === 'leads') datos.cliente = ultimo.item.cliente;
    if (datos.cliente) {
      const L = buscar(datos.cliente, misLeads(db).filter(l => ABIERTOS.includes(l.estado)));
      if (L.length === 1) {
        const l = L[0], e = entrevistaDeLead(db, l);
        if (e) return ok(`${primerNombre(l.cliente)} ya tiene una entrevista pactada ${fechaHora(diaDe(e.fecha), horaDe(e.hora))}. Si cambió, decime: pasá la entrevista de ${primerNombre(l.cliente)} para el día que sea.`);
        datos.cliente = l.cliente; datos.lead_id = l.id; datos.vehiculo = datos.vehiculo || l.interes || '';
      } else if (L.length > 1) {
        pend = { tipo: 'ent_elegir_lead', datos, opciones: L.slice(0, 4).map(item => ({ tabla: 'leads', item })) };
        return ok(`Tengo ${L.length} leads con ese nombre: ${pend.opciones.map(decirOpcion).join('; ')}. ¿Cuál?`);
      } else if (desdeLead) {
        datos._sinLead = true;
      }
    }
    datos._flota = (db.flota || []).map(f => f.nombre || f.vehiculo || f.patente || '').filter(Boolean);
    pend = { tipo: 'ent', datos };
    const pre = datos._sinLead ? `No encontré a ${datos.cliente} en tus leads, la cargo como entrevista nueva. ` : '';
    const r = await siguienteEnt();
    if (pre) r.decir = pre + r.decir;
    return r;
  }
  function siguienteEnt() {
    const d = pend.datos, f = faltaEnt(d);
    if (f) { pend.esperando = f; return Promise.resolve(ok(PREG_ENT[f](d))); }
    pend.esperando = 'confirmar';
    return Promise.resolve(ok(resumenEnt(d)));
  }
  function siguientePlan() {
    const d = pend.datos, f = faltaPlan(d);
    if (f) { pend.esperando = f; if (f === 'capital') d._capPreg = true; if (f === 'tipo') d._tipoPreg = true; return Promise.resolve(ok(PREG_PLAN[f](d))); }
    const datos = d; pend = null;
    return armar(datos);
  }

  /** Respuesta a una pregunta abierta. Devuelve null si lo dicho es otra cosa (y se atiende como pedido nuevo). */
  async function continuar(texto, d) {
    const p = pend, s = d.s;
    // Un pedido claramente distinto corta la pregunta abierta
    const nuevo = !['si', 'no', 'desconocido', 'vacio'].includes(d.intent);
    const fuerte = ['ent_realizada', 'lead_nota', 'reprog_vencidos', 'ver_cliente', 'borrar', 'como', 'cargar_algo', 'lead_noatiende', 'descartar', 'reprogramar', 'ent_novino', 'ent_venta', 'lead_nuevo', 'ent_nueva', 'ent_desde_lead', 'vencidos', 'leads_hoy', 'ent_hoy', 'dia', 'meta', 'radar', 'armador', 'contratos', 'padrinos', 'entrada', 'salida', 'ayuda', 'objeciones', 'abrir_hub'];
    if (p.tipo === 'nota_quien' && !fuerte.includes(d.intent)) {
      pend = null;
      const db = await Hub().datos(), ref = I.referencia(texto) || H.norm(texto);
      const L = [...buscar(ref, misLeads(db)).map(item => ({ tabla: 'leads', item })), ...buscar(ref, misEntrevistas(db).filter(a => a.estado === 'pendiente')).map(item => ({ tabla: 'agenda', item }))];
      if (!L.length) return ok(`No encontré a ${H.titulo(ref)}.`);
      return anotar(L[0], p.texto);
    }
    if (p.tipo === 'nota_que' && !fuerte.includes(d.intent)) { pend = null; return anotar(p.obj, texto); }

    if (p.esperando === 'confirmar') {
      if (d.intent === 'si') { pend = null; return ejecutar(p); }
      if (d.intent === 'no') { if (p.tipo === 'lead' || p.tipo === 'ent') { p.esperando = 'correccion'; return ok('¿Qué cambio?'); } pend = null; return ok('Listo, no hago nada.'); }
      if (p.tipo === 'lead' || p.tipo === 'ent') return corregir(texto);
      if (nuevo && fuerte.includes(d.intent)) { pend = null; return null; }
      // «No, la de Melisa Alanís»: era la asistencia de otra persona
      if (p.tipo === 'asistencia' && /[a-z]{3,} [a-z]{3,}/.test(H.norm(texto).replace(/^no\b/, ''))) { pend = null; return marcarAsistencia(p.marca, `${p.marca} de ${H.norm(texto).replace(/^no\b\s*(la|el)?\s*(de)?\s*/, '')} ${H.cuando(p.texto || '').hora ? 'a las ' + H.cuando(p.texto).hora : ''}`); }
      return ok('¿Confirmo? Decime sí o no.');
    }
    if (p.esperando === 'correccion') { p.esperando = 'confirmar'; return corregir(texto); }

    if (p.tipo === 'lead') {
      const dd = p.datos, k = p.esperando;
      if (nuevo && fuerte.includes(d.intent) && d.intent !== 'lead_nuevo') { pend = null; return null; }
      const extra = I.lead(texto);
      if (k === 'cliente') { const n = extra.cliente || H.titulo(I.limpiar(texto).split(' ').filter(w => w.length > 1).slice(0, 4).join(' ')); if (n) dd.cliente = n; }
      if (k === 'telefono') { const t = H.telefono(s); if (t) dd.telefono = t.tel; else return ok('No entendí el número. Decímelo de a dos o tres cifras, por ejemplo: 261, 555, 12, 34.'); }
      if (k === 'interes') dd.interes = extra.interes || I.interes('quiere ' + s) || H.titulo(s);
      if (k === 'origen') { const o = I.origen(s); if (o) dd.origen = o; else return ok('¿Meta, la web, referido, tus redes o el salón?'); }
      if (k === 'cuando') { dd._cuandoPreguntado = true; const c = H.cuando(s); if (c.fecha) dd.fecha = c.fecha; if (c.hora) dd.hora = c.hora; }
      // Lo que haya dicho de más también vale
      ['cliente', 'telefono', 'interes', 'origen', 'fecha', 'hora'].forEach(x => { if (!dd[x] && extra[x] && x !== k) dd[x] = extra[x]; });
      return siguienteLead();
    }
    if (p.tipo === 'ent') {
      const dd = p.datos, k = p.esperando;
      if (nuevo && fuerte.includes(d.intent) && !['ent_nueva', 'ent_desde_lead'].includes(d.intent)) { pend = null; return null; }
      const c = H.cuando(s), extra = I.entrevista(texto);
      // Primero se guarda todo lo que haya dicho, conteste o no lo que se le preguntó
      if (!dd.fecha && c.fecha) dd.fecha = c.fecha;
      if (!dd.hora && c.hora) dd.hora = c.hora;
      if (!dd.lugar && extra.lugar) dd.lugar = extra.lugar;
      if (!dd.vehiculo && extra.vehiculo) dd.vehiculo = extra.vehiculo;
      if (k === 'cliente' && !dd.cliente) dd.cliente = extra.cliente || H.titulo(s.split(' ').slice(0, 4).join(' '));
      if (k === 'hora' && !dd.hora) { const n = H.numero(s); if (n != null && n >= 7 && n <= 22) dd.hora = String(n).padStart(2, '0') + ':00'; }
      if (k === 'vehiculo' && !dd.vehiculo) dd.vehiculo = I.interes('quiere ' + s) || H.titulo(s);
      if (k === 'domicilio' && !dd.domicilio) dd.domicilio = H.titulo(s);
      if (k === 'auto_usado' && !dd.auto_usado) {
        const f = dd._flota.find(x => H.parecido(s, x) >= .7);
        dd.auto_usado = f || (/particular|mio|propio|mi auto|el mio/.test(s) ? 'Vehículo particular' : null);
        if (!dd.auto_usado) return ok(`¿Cuál? ${dd._flota.join(', ')} o particular.`);
      }
      // Si lo que se preguntó sigue sin respuesta, se vuelve a preguntar con un ejemplo
      if (k === 'fecha' && !dd.fecha) return ok('¿Qué día? Por ejemplo: mañana, el jueves o el 15.');
      if (k === 'hora' && !dd.hora) return ok('¿A qué hora? Por ejemplo: a las 10 o a las 18 y 30.');
      if (k === 'lugar' && !dd.lugar) return ok('¿En la agencia, a domicilio o virtual?');
      return siguienteEnt();
    }
    if (p.tipo === 'ent_elegir_lead') {
      const o = elegir(s, p.opciones, describir);
      if (!o) return ok('¿Cuál de ellos? Decime el primero, el segundo…');
      pend = null;
      p.datos.cliente = o.item.cliente;
      return empezarEntrevista(p.datos, true);
    }
    if (p.tipo === 'elegir') {
      const o = elegir(s, p.opciones, describir);
      if (!o) { if (nuevo) { pend = null; return null; } return ok('¿Cuál? Decime el primero, el segundo…'); }
      pend = null;
      return accionSobre(p.intent, o, p.texto);
    }
    if (p.tipo === 'reprog') {
      const c = H.cuando(s);
      if (!c.fecha && !c.hora) { if (nuevo) { pend = null; return null; } return ok('¿Para cuándo? Por ejemplo: mañana a las 10.'); }
      pend = null;
      return accionSobre('reprogramar', p.obj, s);
    }
    if (p.tipo === 'como_quedo_ent') {
      if (['seguimiento', 'descartar', 'ent_venta', 'ent_novino'].includes(d.intent)) { pend = null; return accionSobre(d.intent, p.obj, texto); }
      if (nuevo && fuerte.includes(d.intent) && d.intent !== 'lead_nota') { pend = null; return null; }
      // «Sin resultado», «nada», o una observación suelta: queda realizada, sin resultado
      const it = p.obj.item, n = primerNombre(it.cliente);
      const sinRes = ['si', 'no'].includes(d.intent) || /^(nada|ninguno|ninguna|sin resultado|solo (realizada|eso)|nada mas|todavia no|no se|despues|asi nomas|dejala asi)\b/.test(s);
      const nt = sinRes ? '' : textoNota(texto, it.cliente);
      pend = null;
      return confirmar({ tipo: 'ent_cambio', ent: it, campos: { estado: 'realizado', notas: nt ? sumarNota(it.notas, `${nt} ${sello()}`) : it.notas }, listo: `Listo, la entrevista con ${n} quedó realizada. Cuando sepas el resultado, decime por ejemplo: ${n} en seguimiento.` },
        `La entrevista con ${it.cliente} queda realizada, sin resultado${nt ? ', con la observación: ' + nt : ''}. ¿Confirmo?`);
    }
    if (p.tipo === 'como_quedo') {
      pend = null;
      if (/seguimiento|pensando|piensa/.test(s)) return accionSobre('seguimiento', p.obj, texto);
      if (/descart|no le interesa|compro/.test(s)) return accionSobre('descartar', p.obj, texto);
      if (/esperando|horario/.test(s)) return accionSobre('esperando', p.obj, texto);
      if (/entrevista|viene|pacte|pactamos/.test(s)) return empezarEntrevista(Object.assign(I.entrevista(texto), { cliente: p.obj.item.cliente }), true);
      return null;
    }
    if (p.tipo === 'reprog_vencidos' && p.esperando === 'cuando') {
      const c = H.cuando(s);
      if (!c.fecha && !c.hora) { if (nuevo) { pend = null; return null; } return ok('¿Para cuándo? Por ejemplo: el jueves, o mañana a las 10.'); }
      return confirmar({ tipo: 'reprog_vencidos', leads: p.leads, fecha: c.fecha || hoyISO(), hora: c.hora || '' }, `Paso ${p.leads.length === 1 ? 'tu lead vencido' : 'tus ' + p.leads.length + ' leads vencidos'} para ${fechaHora(c.fecha || hoyISO(), c.hora)}. ¿Confirmo?`);
    }
    if (p.tipo === 'lead_existe') {
      if (d.intent === 'si') { pend = { tipo: 'lead', datos: p.datos }; return siguienteLead(); }
      pend = null;
      if (d.intent === 'no') return ok('Listo, no lo cargo. Si querés, decime qué hago con ese lead: pasarlo a entrevista, reprogramarlo, o lo que necesites.');
      return null;
    }
    if (p.tipo === 'que_cargar') {
      pend = null;
      if (/\b(lead|cliente|prospecto|contacto|lid|liz|link)\b/.test(s)) { pend = { tipo: 'lead', datos: I.lead(texto) }; return siguienteLead(); }
      if (/\b(entrevista|cita|visita)\b/.test(s)) return empezarEntrevista(I.entrevista(texto), false);
      return null;
    }
    if (p.tipo === 'plan') {
      const dd = p.datos, k = p.esperando, extra = I.plan(texto);
      if (nuevo && fuerte.includes(d.intent) && d.intent !== 'armador') { pend = null; return null; }
      if (k === 'cuota') { const m = H.montos(s)[0]; if (m && m.valor >= 1000) dd.cuota = m.valor; else if (m && m.valor >= 50 && m.valor < 5000) dd.cuota = m.valor * 1000; else return ok('¿Cuánto por mes? Por ejemplo: 400 mil.'); }
      if (k === 'capital') {
        if (/\b(no|nada|sin|cero)\b/.test(s) && !H.montos(s).some(m => m.valor >= 1000)) { dd.sinCapital = true; dd.efectivo = 0; }
        else { if (extra.usado) dd.usado = extra.usado; if (extra.efectivo) dd.efectivo = extra.efectivo; if (!extra.usado && !extra.efectivo) { const m = H.montos(s)[0]; if (m) dd.efectivo = m.valor; } }
      }
      if (k === 'tipo') { dd.tipo = /moto/.test(s) ? 'moto' : 'auto'; if (/0 ?km|cero|nuevo/.test(s)) dd.cero = true; }
      ['tipo', 'urg'].forEach(x => { if (!dd[x] && extra[x]) dd[x] = extra[x]; });
      return siguientePlan();
    }
    if (p.tipo === 'plan_guardar') {
      if (d.intent === 'si') {
        const dd = p.datos;
        pend = { tipo: 'lead', datos: Object.assign({}, dd, { origen: null }) };
        return siguienteLead();
      }
      pend = null;
      if (d.intent === 'no') return ok('Listo.');
      return null;
    }
    if (p.tipo === 'radar' || p.tipo === 'guia') {
      pend = null;
      if (nuevo && fuerte.includes(d.intent) && d.intent !== p.tipo) return null;
      if (p.esperando === 'anio') { const n = H.numero(s); if (/0 ?km|cero/.test(s)) return guia(`${p.texto} 0km`); return guia(`${p.texto} ${n || ''}`); }
      return p.tipo === 'radar' ? radar(texto) : guia(texto);
    }
    if (p.tipo === 'objecion') {
      pend = null;
      if (nuevo && fuerte.includes(d.intent) && d.intent !== 'objeciones') { practica = null; return null; }
      const o = practica && practica.o; practica = null;
      if (!o) return null;
      const O = root.X5Obj, a = o.armas[Math.floor(Math.random() * o.armas.length)];
      pend = { tipo: 'objecion_otra', esperando: 'sino' };
      return ok(`Bien. Una respuesta que funciona: ${O.texto(a.s)} Y ojo, lo que no conviene: ${o.no[0].replace(/[«»]/g, '')} ¿Otra?`);
    }
    if (p.tipo === 'objecion_otra') {
      pend = null;
      if (d.intent === 'si' || /\b(otra|dale|si|dificil)\b/.test(s)) return practicar(s);
      if (d.intent === 'no') return ok('Buen entrenamiento. ¡A vender!');
      return null;
    }
    pend = null;
    return null;
  }

  async function corregir(texto) {
    const p = pend;
    const s = H.norm(texto);
    if (p.tipo === 'lead') {
      const e = I.lead(texto), dd = p.datos;
      let cambio = false;
      if (/telefono|numero|celu/.test(s) || (!e.cliente && H.telefono(s))) { const t = H.telefono(s); if (t) { dd.telefono = t.tel; cambio = true; } }
      if (/nombre|se llama|apellido/.test(s) && e.cliente) { dd.cliente = e.cliente.replace(/^(Es|El|La)\s+/, ''); cambio = true; }
      if (/quiere|busca|interes|vehiculo|auto|moto/.test(s) && e.interes) { dd.interes = e.interes; cambio = true; }
      const o = I.origen(s); if (o && /origen|vino|de |por /.test(s)) { dd.origen = o; cambio = true; }
      const c = H.cuando(s); if (c.fecha || c.hora) { if (c.fecha) dd.fecha = c.fecha; if (c.hora) dd.hora = c.hora; cambio = true; }
      if (!cambio && e.cliente) { dd.cliente = e.cliente; cambio = true; }
      if (!cambio) return ok('No entendí qué cambiar. Decime por ejemplo: el teléfono es 261, 555, 12, 34. O decime cancelar.');
      p.esperando = 'confirmar';
      return ok(await resumenLead(dd));
    }
    if (p.tipo === 'ent') {
      const e = I.entrevista(texto), dd = p.datos;
      let cambio = false;
      if (e.fecha) { dd.fecha = e.fecha; cambio = true; }
      if (e.hora) { dd.hora = e.hora; cambio = true; }
      if (e.lugar) { dd.lugar = e.lugar; cambio = true; if (e.lugar !== 'Domicilio') { dd.domicilio = ''; dd.auto_usado = ''; } }
      if (e.vehiculo) { dd.vehiculo = e.vehiculo; cambio = true; }
      if (!cambio) return ok('No entendí qué cambiar. Decime por ejemplo: a las 11, o el viernes. O decime cancelar.');
      const f = faltaEnt(dd);
      if (f) { p.esperando = f; return ok(PREG_ENT[f](dd)); }
      p.esperando = 'confirmar';
      return ok(resumenEnt(dd));
    }
    return ok('¿Confirmo? Decime sí o no.');
  }

  async function ejecutar(p) {
    if (p.tipo === 'lead') return guardarLead(p.datos);
    if (p.tipo === 'ent') return guardarEnt(p.datos);
    if (p.tipo === 'lead_cambio') { const r = await cambiarLead(p.lead, p.campos); ultimo = { tabla: 'leads', item: Object.assign({}, p.lead, p.campos) }; return resultadoGuardado(r, p.listo); }
    if (p.tipo === 'ent_cambio') { const r = await cambiarEnt(p.ent, p.campos); ultimo = { tabla: 'agenda', item: Object.assign({}, p.ent, p.campos) }; return resultadoGuardado(r, p.listo); }
    if (p.tipo === 'reprog_vencidos') {
      let pendiente = false, mal = 0;
      for (const l of p.leads) {
        const r = await cambiarLead(l, { fecha_asignacion: p.fecha, hora_limite: p.hora });
        if (r && r.pendiente) pendiente = true; else if (r && r.ok === false) mal++;
      }
      const t = `Listo, pasé ${p.leads.length - mal === 1 ? '1 lead' : (p.leads.length - mal) + ' leads'} para ${fechaHora(p.fecha, p.hora)}.${mal ? ` ${mal} no se pudieron cambiar.` : ''}`;
      return ok(pendiente ? t.replace(/\.$/, '') + ', sin señal por ahora: los mando al Hub apenas vuelva la conexión.' : t);
    }
    if (p.tipo === 'borrar') {
      const r = await Hub().guardar('delete', p.obj.tabla, { id: p.obj.item.id });
      // Si se borra la entrevista de un lead, el lead vuelve a quedar pendiente (como en el Hub al cancelarla)
      if (p.obj.tabla === 'agenda' && p.obj.item.lead_id) {
        const db = await Hub().datos(), l = db.leads.find(x => String(x.id) === String(p.obj.item.lead_id));
        if (l && l.estado === 'entrevista_pactada') await cambiarLead(l, { estado: 'pendiente' });
      }
      ultimo = null;
      return resultadoGuardado(r, `Listo, borré ${p.obj.tabla === 'leads' ? 'el lead' : 'la entrevista'} de ${primerNombre(p.obj.item.cliente)}.`);
    }
    if (p.tipo === 'asist_otra') {
      let r; try { r = await Hub().corregirAsistencia(p.body); } catch (e) { r = null; }
      if (!r || !r.ok) return ok(r && r.error === 'sin_permiso' ? 'Tu usuario no puede corregir la asistencia de otros.' : r && r.error ? 'El Hub no aceptó la marca: ' + String(r.error).replace(/_/g, ' ') + '.' : 'No se pudo registrar. Probá de nuevo.');
      return ok(`Listo, salida de ${primerNombre(p.quien)} registrada a las ${p.body.salida}. Queda anotado que la marcaste vos.`);
    }
    if (p.tipo === 'asistencia') {
      const geo = await new Promise(res => {
        if (!navigator.geolocation) return res(null);
        navigator.geolocation.getCurrentPosition(x => res({ lat: x.coords.latitude, lon: x.coords.longitude, acc: Math.round(x.coords.accuracy || 0) }), () => res(null), { enableHighAccuracy: true, timeout: 12000 });
      });
      const r = await Hub().marcar(p.marca, geo);
      if (!r || !r.ok) return ok(r && r.error === 'sin_permiso' ? 'Tu usuario no registra ingreso y egreso.' : r && r.error ? 'El Hub no aceptó la marca: ' + String(r.error).replace(/_/g, ' ') + '.' : 'No se pudo registrar. Probá de nuevo.');
      const reg = r.registro || {};
      return ok(p.marca === 'entrada' ? `Listo, ingreso registrado a las ${reg.entrada || ahoraHM()}.${geo ? '' : ' Sin ubicación: no pude obtenerla.'}` : `Listo, salida registrada a las ${reg.salida || ahoraHM()}.`);
    }
    return ok('Hecho.');
  }

  root.Motor = { procesar, despues, cancelar: () => { pend = null; practica = null; tras = null; }, estado: () => pend, ayuda: AYUDA };
})(typeof window !== 'undefined' ? window : globalThis);
