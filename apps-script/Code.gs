/**
 * X5 Cuyo · Hub Comercial — Backend (Google Apps Script)
 * ------------------------------------------------------------------
 * Cambios respecto de la versión anterior:
 *  - Escribe y lee por NOMBRE DE ENCABEZADO, no por número de columna.
 *    Si falta una columna (ej. "notas" en Leads) la crea sola.
 *    => Corrige que las observaciones de los Leads se borraban.
 *  - Las claves del personal NUNCA salen del servidor.
 *  - Login validado en el servidor; devuelve un token firmado (30 días).
 *  - v2.2: lectura y escritura cerradas sin sesión (MODO_COMPATIBLE = false) y
 *    bloqueo de 10 minutos tras 5 claves incorrectas.
 *  - Cada usuario recibe solo la agenda y los leads que le corresponden.
 *  - Escrituras con LockService (evita filas pisadas si dos guardan a la vez).
 *  - Respuestas con { ok: true/false } para que la app sepa si se guardó.
 *
 *
 * v2.45: legajos, permisos por equipo, contratos y sesiones: ajustes del servidor. Al publicarla, todos vuelven a ingresar una vez.
 * v2.46: a los teléfonos viajan solo nombre, puesto, estado y jefe de cada persona.
 * v2.44: los textos y las fechas se guardan siempre como texto en la planilla.
 * v2.43: widget del launcher: la facturación del mes usa la misma cuenta que el CRM (anticipo del plan; sin plan conocido, el monto cargado)
 *       y los leads propios, que no tienen hora límite, ya no cuentan como vencidos.
 * v2.42: DOMino Vida: cada persona puede ver sus propias entrevistas en su agenda personal (acciones «vida_llave» y «vida»), con una
 *       llave de solo lectura que no abre sesión. Solo nombre, día, hora, lugar y estado. VIDA_SERIE anula todas las llaves.
 * v2.41: Gestoría: cada entrega queda pendiente o entregada, con el vehículo y la papelería por separado (columnas nuevas en «Gestoria»);
 *       entregas ya hechas, entregas a futuro sin fecha y empresa (X5, MotorPlan o ambas) en los envíos.
 * v2.40: Gestoría: envío y recepción de documentación (hoja «GestoriaEnvios»): qué se manda, quién, a nombre de quién y por dónde;
 *       foto o PDF de la guía y documentación digital en Drive (carpeta «Envíos»), confirmación de recepción y avisos por Telegram.
 * v2.39: Pactador: el responsable de la entrevista pactada es Gerencia o un Jefe de Ventas (ya no un vendedor directo).
 * v2.38: rol «Pactador» (vendedor setter): solo carga, edita y maneja sus leads y pacta la entrevista a un vendedor o jefe
 *       (la entrevista queda a nombre de ese vendedor, con el teléfono del lead y quién la pactó en «pactado_por»; aviso por
 *       Telegram al vendedor). Además usa el Armador de Plan y el Entrenador de objeciones. Todo lo demás se le rechaza acá.
 * v2.14: Radar de usados con reservas compartidas (bloquean la unidad para todos los negociadores, vencen solas y avisan por
 *       Telegram con el botón para escribirle al proveedor), retoques de fotos, contactos de proveedores y stock propio.
 *       Lectura pública sin datos personales: ?action=radar_estado. Ver docs/MANUAL-RADAR-RESERVAS.md
 * v2.15: rol «Director Comercial General» (observador del Hub como el Supervisor: solo lectura e informes en PDF; en el
 *       Radar reserva y supervisa). Rol «Negociador» (en el CRM igual que un asesor). En el Radar reservan solo el Director,
 *       el Gerente Comercial y los Negociadores (el Asesor/vendedor y el Jefe de Ventas ya no).
 *
 * v2.13: teléfono del asesor en la tarjeta del padrino (columna «telefono» de Personal) y reasignación automática:
 *       al pasar a alguien a inactivo, sus leads abiertos, entrevistas pendientes, padrinos y referidos en curso pasan
 *       a su jefe inmediato (reporta_a; si no hay, a gerencia) con aviso por Telegram. Corre cada 10 minutos.
 *
 * v2.12: el CRM marca solo la entrevista y la firma del referido; eliminar padrino (gerencia); canjes (pedido desde la
 *       tarjeta, aprobación en el Hub, habilitados desde CANJES_DESDE).
 *
 * v2.11: el padrino carga referidos desde su tarjeta (pase_referido): entran al CRM como lead «Referido» con plazo de 2 h y aviso al asesor.
 *
 * v2.10: la tarjeta del padrino también se pide por POST, igual que el resto del Hub (más estable que GET).
 *
 * v2.9: una venta no puede usar un contrato que ya figura con otro cliente (contratos_verificar); si gerencia lo marcó
 *       Completo sin cliente, la venta le completa cliente, plan y sellado.
 *
 * v2.8: tarjeta pública del padrino (pase.html?c=CÓDIGO&k=LLAVE, solo lectura, sin datos de contacto).
 *
 * v2.7: Padrinos X5, club de referidos (hojas «Padrinos», «Referidos» y «PadrinosLog»; el referido entra como lead).
 *
 * v2.6: registro de ingreso y egreso del personal (hoja «Asistencia», rol «Personal»).
 * v2.18: contratos: estado «Enviado a casa central» (después de Rendido, solo gerencia).
 * v2.19: carga masiva de leads desde Excel (gerencia y jefes; sin duplicados por teléfono; un solo aviso por asesor).
 * v2.20: legajo de la venta en Google Drive (carpeta «Legajos X5 Cuyo», un PDF por venta, aviso al jefe).
 * v2.21: la facturación de la venta es la cuota del plan; el aviso de venta sale al cargar el código del plan (sin exigir monto).
 * v2.28: módulo Gestoría (hoja «Gestoria», rol «Gestoría»): entregas y rescisiones de X5 y MotorPlan, documentos para firmar
 *       y legajo firmado en Drive («Titular-Auto-Sucursal»). Ven Gerencia, Gestoría, Dirección y Supervisión; editan Gerencia y Gestoría.
 * v2.36: la tarjeta distingue de dónde llegó el cliente (?o=folleto): visitas y toques del folleto se cuentan aparte.
 * v2.35: Firma DOM en Gestoría: firma electrónica con respaldo (consentimiento, fotos del DNI y selfies, código por mail o verificación
 *       presencial, registro en la hoja «Firmas», huella SHA-256 del PDF, copia al cliente y verificación pública: action firma_verificar).
 *       Usa MailApp: al publicar, correr una vez autorizarMail() para dar el permiso de enviar correos.
 * v2.36: los mails de firma salen desde la casilla @x5argentina.com si está agregada en Gmail como «Enviar como»:
 *       autorizarMail() la detecta y la guarda; si no hay alias, salen de la cuenta del script con respuesta a X5.
 * v2.37: Firma DOM guarda los controles automáticos de las fotos (cara en las selfies, DNI leído del código de barras) en la columna «controles».
 *       Respuestas del cliente a FIRMA_RESPONDER_A; copia oculta del legajo firmado a FIRMA_COPIA_OCULTA (vacía hasta el OK de Administración).
 * v2.35: tarjeta digital del vendedor (tarjeta.html?v=nombre-apellido): pública, toma nombre, celular y foto de la hoja;
 *        si el vendedor ya no está, muestra a su jefe o a gerencia. Foto y contadores en la hoja «Tarjetas».
 * v2.34: reasignar leads en masa (leads_reasignar): gerencia a cualquier asesor activo, jefes dentro de su equipo; plazo nuevo opcional y un aviso por Telegram a cada uno.
 * v2.33: Gestoría: el legajo firmado se abre en el visor del Hub (gerente y gestoría descargan; supervisor y director solo miran).
 * v2.32: archivo de legajos en el Hub (Legajos): lista por año y mes; gerente y jefes abren y descargan (jefes, solo su equipo); supervisor y director solo ven.
 * v2.31: solicitud online: el sistema se lee siempre como texto (la hoja convertía «10» en número y pedía el anexo en contratos de 10 anticipos).
 * v2.30: solicitud online con n.º de contrato físico y eliminación (gerencia o el vendedor; borra el registro y manda el PDF a la papelera de Drive).
 * v2.29: solicitud online: el vendedor manda un enlace, el cliente carga sus datos, DNI, comprobante y firma la conformidad; queda un PDF en Drive y el vendedor arma el contrato.
 * v2.28: reprogramar leads vencidos en masa (leads_reprogramar: nueva fecha y hora límite, repartidos por día).
 * v2.27: mensaje del equipo «No vendemos por teléfono» (no_telefono).
 * v2.26: mensajes de WhatsApp del equipo editables por gerencia (propiedad PLANTILLAS) y resumen del día por Telegram a las 8 (lunes a sábado).
 * v2.25: saludo a los padrinos cada 60 días para pedir referidos (columnas «contactos» y «ultimo_contacto» en Padrinos).
 * v2.24: metas del mes por asesor (hoja «Metas»: la carga gerencia o el jefe para su equipo) y recuperación de clientes fríos (columna «recontactos» en Leads).
 * v2.23: datos protegidos: clave de los datos cifrados del Radar (clave_datos) y reglas del Armador del equipo (armador_reglas), en las propiedades del script.
 * v2.24: hoja «Accesos» (último ingreso con clave y última actividad de cada persona) y hoja «Hubbie» (frases que el asistente no entendió).
 * v2.22: Entrenador de objeciones (hoja «Entrenamiento») y motivo de la objeción en leads y entrevistas.
 * v2.17: informe de asistencia por días elegidos (desde/hasta), además de semanal, quincenal y mensual.
 * v2.16: asistencia georreferenciada (ubicación en cada marca, sede de la agencia), informes semanal/quincenal/mensual y rol «RRHH» (solo ve y exporta).
 *
 * v2.4: claves protegidas en la planilla (huella con sal; protegerClaves() o primer ingreso) y sesión por POST, nunca en la dirección.
 *
 * v2.3: edición validada en el servidor (un asesor solo modifica lo propio), lista de
 *       usuarios sin puestos, caché corto del personal, renovación de la sesión mientras se usa
 *       y limpieza automática de la hoja «Eliminados» (copias de más de 90 días).
 *
 * v2.1: avisos por Telegram (lead asignado, lead vencido, venta cerrada)
 *       y resumen para el widget del launcher (?action=widget&key=...).
 *       Configuración en docs/AVISOS-Y-WIDGET.md
 *
 * Despliegue: Implementar > Administrar implementaciones > editar la
 * implementación actual > Versión: "Nueva versión". Así la URL /exec
 * no cambia y la app sigue apuntando al mismo lugar.
 */

// ── Configuración ──────────────────────────────────────────────────
const DIAS_TOKEN = 30;
const RENOVAR_TOKEN_DIAS = 15;  // si a la sesión le quedan menos días, se renueva sola
const DIAS_ELIMINADOS = 90;     // las copias de «Eliminados» se limpian pasado este plazo
const MAX_INTENTOS_LOGIN = 5;   // errores de clave permitidos por usuario
const MIN_BLOQUEO_LOGIN = 10;   // minutos de bloqueo tras superarlos
const ROLES_SUPERVISION = ['Gerente Comercial', 'Jefe de Ventas', 'Referente'];
const ROL_ARCHIVO = 'Gerente Comercial'; // único rol que archiva y restaura
const ROL_CONTROL = 'Control';           // solo lectura: ve todo el gestor de contratos y nada más
const ROL_SUPERVISOR = 'Supervisor';     // solo lectura en todo el Hub: ve el CRM completo y los contratos, no modifica nada
// v2.15 · Director Comercial General: observador del Hub igual que el Supervisor (CRM, contratos, padrinos y asistencia
// en solo lectura; informes en PDF sí). En el Radar de Usados además reserva y ve las reservas de todo el equipo.
const ROL_DIRECTOR = 'Director Comercial General';
// Radar de Usados: solo estos roles reservan unidades (el Asesor/vendedor y el Jefe de Ventas no)
const ROLES_RESERVA = [ROL_DIRECTOR, 'Gerente Comercial', 'Negociador'];
// v2.38 · Pactador (vendedor setter): contacta leads y pacta entrevistas para otro. Solo ve sus leads, el Armador y el Entrenador.
const ROL_PACTADOR = 'Pactador';
// Responsable de la entrevista pactada: Gerencia o un Jefe de Ventas (después la reasignan a un vendedor si hace falta)
const ROLES_RECIBEN_PACTADAS = ['Gerente Comercial', 'Jefe de Ventas'];
// Lo único que puede pedir al servidor (más add/update/delete de sus leads y add de la entrevista pactada)
const ACCIONES_PACTADOR = ['datos', 'telegram_link', 'clave_datos', 'armador_reglas', 'hubbie_log', 'entreno_guardar'];

const HOJAS = {
  agenda: 'Hoja 1',
  leads: 'Leads',
  personal: 'Personal',
  flota: 'Flota'
};

// Columnas esperadas (se crean si faltan, en este orden al final de la hoja)
const COLUMNAS = {
  'Hoja 1': ['id', 'cliente', 'vehiculo', 'asesor', 'fecha', 'hora', 'estado', 'resultado', 'notas', 'lugar', 'auto_usado', 'nro_contrato', 'monto', 'actualizado', 'aviso_venta', 'codigo_plan', 'domicilio', 'lat', 'lng', 'lead_id', 'legajo_url', 'legajo_fecha', 'legajo_por', 'objecion',
    // v2.38: entrevista pactada por un Pactador (quién la pactó y el teléfono del lead, para que el vendedor pueda escribirle)
    'pactado_por', 'telefono'],
  'Leads': ['id', 'cliente', 'telefono', 'interes', 'origen', 'asignado_a', 'fecha_asignacion', 'hora_limite', 'estado', 'resultado', 'hora_contacto', 'notas', 'actualizado', 'aviso_vencido', 'aviso_seguimiento',
    // Calificación del Armador de Plan (se completan solo cuando el lead se guarda desde el Armador)
    'calif_sistema', 'calif_cuota', 'calif_capital', 'calif_urgencia', 'calif_usado', 'calif_0km',
    // Recordatorios enviados a un lead «Esperando horario» (0, 1 o 2)
    'recordatorios',
    // Motivo de la objeción (Entrenador de objeciones)
    'objecion',
    // Mensajes de recuperación enviados (a los 30 y a los 60 días sin movimiento)
    'recontactos']
};

// Campos que se guardan como texto (con apóstrofo) para que Sheets no los convierta
const CAMPOS_TEXTO = ['telefono', 'fecha', 'hora', 'fecha_asignacion', 'hora_limite', 'hora_contacto', 'nro_contrato'];
// Campos que el cliente nunca puede pisar
const CAMPOS_PROTEGIDOS = ['id', 'actualizado', 'aviso_venta', 'aviso_vencido', 'aviso_seguimiento', 'legajo_url', 'legajo_fecha', 'legajo_por', 'pactado_por'];
// Campos que completa solo el servidor, también en un registro nuevo
const CAMPOS_DEL_SERVIDOR = ['aviso_venta', 'aviso_vencido', 'aviso_seguimiento', 'legajo_url', 'legajo_fecha', 'legajo_por'];
// Campos con fecha y hora completas (el resto de las fechas se leen como día)
const CAMPOS_MARCA_TIEMPO = ['actualizado', 'aviso_venta', 'aviso_vencido', 'aviso_seguimiento'];
// Dirección pública del Hub (para los enlaces de los avisos y del widget)
const HUB_URL = 'https://thedomstudioweb.github.io/Agenda-Vendedores-X5/';

// ── Entradas HTTP ──────────────────────────────────────────────────
function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.action === 'usuarios') return json_({ ok: true, usuarios: listarUsuarios_() });
    // Tarjeta del padrino para el cliente: solo con su código y su llave secreta, solo lectura
    if (p.action === 'pase') return json_(paseCliente_(p.c, p.k));
    // Radar: qué autos están reservados o vendidos (sin datos personales), para otras plataformas
    if (p.action === 'radar_estado') return json_(radarEstadoPublico_());
    // Tarjeta digital del vendedor (pública: nombre, celular de trabajo y foto)
    if (p.action === 'tarjeta') return json_(tarjetaPublica_(p.v));

    // Clave de solo lectura para widgets (Propiedades del script > LAUNCHER_KEY)
    const launcherKey = PropertiesService.getScriptProperties().getProperty('LAUNCHER_KEY');
    const conClave = !!(p.key && launcherKey && p.key === launcherKey);

    // Lectura por GET: solo el widget del launcher, con su clave de solo lectura.
    // La sesión (token) NUNCA viaja en la dirección: los datos y el enlace de Telegram se piden por POST.
    if (p.action === 'widget') {
      if (!conClave) return json_({ ok: false, error: 'sin_autorizacion' });
      return json_(resumenWidget_(null));
    }
    if (conClave) return json_(resumenWidget_(null));
    return json_({ ok: false, error: 'sin_autorizacion' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');

    if (body.action === 'login') return json_(login_(body.nombre, body.clave));
    // Tarjeta del padrino para el cliente (sin sesión: solo con su código y su llave secreta)
    if (body.action === 'pase') return json_(paseCliente_(body.c, body.k));
    if (body.action === 'pase_canje') {
      const lk = LockService.getScriptLock(); lk.waitLock(15000);
      try { return json_(paseCanje_(body)); } finally { lk.releaseLock(); }
    }
    // Solicitud online del cliente (sin sesión: solo con el número y la llave secreta del enlace)
    if (body.action === 'solicitud_ver') return json_(solicitudVer_(body.s, body.k));
    if (body.action === 'solicitud_enviar') {
      const avisos = [], lk = LockService.getScriptLock(); lk.waitLock(30000); let r;
      try { r = solicitudEnviar_(body, avisos); } finally { lk.releaseLock(); }
      avisos.forEach(fn => { try { fn(); } catch (e) { console.warn('Aviso no enviado: ' + e); } });
      return json_(r);
    }
    // Verificación pública de una firma (sin sesión): con el código de la firma y, si se quiere, la huella del PDF
    if (body.action === 'firma_verificar') return json_(firmaVerificar_(body));
    if (body.action === 'tarjeta') return json_(tarjetaPublica_(body.v));
    if (body.action === 'tarjeta_toque') return json_(tarjetaToque_(body.v, body.que, body.o));
    if (body.action === 'pase_referido') {
      const avisos = [], lk = LockService.getScriptLock(); lk.waitLock(15000); let r;
      try { r = paseReferido_(body, avisos); } finally { lk.releaseLock(); }
      avisos.forEach(fn => { try { fn(); } catch (e) { console.warn('Aviso no enviado: ' + e); } });
      return json_(r);
    }

    // DOMino Vida (sin sesión: con la llave personal de solo lectura)
    if (body.action === 'vida') return json_(vidaDatos_(body));

    const usuario = body.token ? validarToken_(body.token) : null;
    if (!usuario) return json_({ ok: false, error: 'sesion_vencida' });

    // Rol «Pactador»: sus leads (cargar, editar, eliminar), pactar la entrevista, el Armador y el Entrenador. Nada más
    if (esPactador_(usuario) && !accionPactadorOk_(body)) return json_({ ok: false, error: 'sin_permiso' });

    // Datos protegidos (v2.23): la clave de los archivos cifrados del Radar y las reglas del Armador.
    // El repositorio es público, así que esto no se publica: vive en las propiedades del script.
    if (body.action === 'clave_datos' || body.action === 'armador_reglas' || body.action === 'armador_reglas_guardar') {
      if (esPersonal_(usuario) || esRRHH_(usuario) || esControl_(usuario)) return json_({ ok: false, error: 'sin_permiso' });
      return json_(datosProtegidos_(body, usuario));
    }

    // Hubbie: frases que no entendió, para mejorar sus reglas (solo el texto, quién y cuándo)
    if (body.action === 'hubbie_log') {
      if (!usuario) return json_({ ok: false, error: 'sesion_vencida' });
      return json_(anotarFraseHubbie_(body, usuario));
    }
    // Rol «Personal» (cobra por horas): solo marca su ingreso y su salida
    if (esPersonal_(usuario) && String(body.action).indexOf('asistencia_') !== 0) return json_({ ok: false, error: 'sin_permiso' });
    // Rol «RRHH»: solo ve los registros de horas y exporta el PDF. No marca, no corrige, no entra a nada más
    if (esRRHH_(usuario) && String(body.action) !== 'asistencia_datos') return json_({ ok: false, error: 'sin_permiso' });
    // Rol «Gestoría»: solo el módulo de Gestoría (entregas, rescisiones y legajos firmados)
    if (esGestoria_(usuario) && String(body.action).indexOf('gestoria_') !== 0) return json_({ ok: false, error: 'sin_permiso' });
    // Rol «Control»: únicamente mira el gestor de contratos (ver todo, sin modificar nada ni entrar al CRM)
    if (esControl_(usuario) && ['contratos_datos', 'contratos_precios'].indexOf(String(body.action)) < 0) return json_({ ok: false, error: 'sin_permiso' });
    // Rol «Supervisor»: mira todo (CRM completo y contratos) y nada más. Solo se aceptan pedidos de lectura; cualquier otra acción se rechaza acá, antes de tocar la planilla
    if (esSupervisor_(usuario) && !(esDirector_(usuario) && String(body.action).indexOf('radar_') === 0) && ['datos', 'contratos_datos', 'contratos_precios', 'asistencia_datos', 'padrinos_datos', 'radar_datos', 'entreno_datos', 'gestoria_datos', 'solicitudes_datos', 'solicitud_detalle', 'solicitud_pdf', 'legajos_lista', 'legajo_archivo', 'gestoria_legajo_ver', 'gestoria_envio_ver'].indexOf(String(body.action)) < 0) return json_({ ok: false, error: 'sin_permiso' });

    // Lectura de datos y enlace de Telegram (la sesión viaja en el cuerpo, no en la dirección)
    if (body.action === 'datos') { if (!usuario) return json_({ ok: false, error: 'sesion_vencida' }); return json_(armarDatos_(usuario)); }
    if (body.action === 'vida_llave') return json_({ ok: true, llave: vidaLlave_(usuario.nombre) });
    if (body.action === 'telegram_link') { if (!usuario) return json_({ ok: false, error: 'sesion_vencida' }); return json_(linkTelegram_(usuario.nombre)); }

    // Ingreso y egreso del personal (la hora la pone el servidor)
    if (String(body.action).indexOf('asistencia_') === 0) return json_(despacharAsistencia_(body, usuario));

    // Entrenador de objeciones: prácticas y evaluaciones en vivo
    if (String(body.action).indexOf('entreno_') === 0) return json_(despacharEntreno_(body, usuario));
    if (body.action === 'metas_guardar') return json_(guardarMetas_(body, usuario));
    if (String(body.action).indexOf('solicitud_') === 0 || body.action === 'solicitudes_datos') return json_(despacharSolicitudes_(body, usuario));
    if (body.action === 'plantillas_guardar') return json_(guardarPlantillas_(body, usuario));

    // Padrinos X5: club de referidos
    if (/^(padrinos|referidos)_/.test(String(body.action))) return json_(despacharPadrinos_(body, usuario));

    // Radar de usados: reservas, retoques de fotos, proveedores y stock propio
    if (String(body.action).indexOf('radar_') === 0) return json_(despacharRadar_(body, usuario));

    // Gestoría: entregas, rescisiones, documentos y legajo firmado
    if (String(body.action).indexOf('gestoria_') === 0) return json_(despacharGestoria_(body, usuario));

    // Control de contratos (solo números y estados; no guarda archivos)
    if (String(body.action).indexOf('contratos_') === 0) return json_(despacharContratos_(body, usuario));

    // Archivo (solo Gerente Comercial): archivar descartados, ver el archivo y restaurar
    if (body.action === 'archivar' || body.action === 'archivo_listar' || body.action === 'restaurar') {
      if (!usuario) return json_({ ok: false, error: 'sesion_vencida' });
      if (usuario.rol !== ROL_ARCHIVO) return json_({ ok: false, error: 'sin_permiso' });
      const lk = LockService.getScriptLock();
      lk.waitLock(15000);
      try {
        if (body.action === 'archivar') return json_(archivarLote_(body.criterio || {}, usuario));
        if (body.action === 'restaurar') return json_(restaurarArchivo_(body.items || []));
        return json_(listarArchivo_());
      } finally { lk.releaseLock(); }
    }

    // Legajo de una venta: el PDF va a Google Drive y el enlace queda en la entrevista
    if (body.action === 'legajo_subir') {
      const avisos = [], lk = LockService.getScriptLock(); lk.waitLock(30000); let r;
      try { r = legajoSubir_(body, usuario, avisos); } finally { lk.releaseLock(); }
      avisos.forEach(fn => { try { fn(); } catch (e) { console.warn('Aviso no enviado: ' + e); } });
      return json_(r);
    }

    // Archivo de legajos cargados (lista por mes y apertura del PDF)
    if (body.action === 'legajos_lista') return json_(legajosLista_(usuario));
    if (body.action === 'tarjeta_mia') return json_(tarjetaMia_(usuario));
    if (body.action === 'tarjeta_foto') {
      const lk = LockService.getScriptLock(); lk.waitLock(15000);
      try { return json_(tarjetaFoto_(body, usuario)); } finally { lk.releaseLock(); }
    }
    if (body.action === 'legajo_archivo') return json_(legajoArchivo_(body, usuario));

    // Reasignar leads en masa (gerencia y jefes)
    if (body.action === 'leads_reasignar') {
      const lk = LockService.getScriptLock(); lk.waitLock(30000);
      try { return json_(leadsReasignar_(body, usuario)); } finally { lk.releaseLock(); }
    }

    // Reprogramar en masa leads vencidos (gerencia y jefes)
    if (body.action === 'leads_reprogramar') {
      const lk = LockService.getScriptLock(); lk.waitLock(30000);
      try { return json_(leadsReprogramar_(body, usuario)); } finally { lk.releaseLock(); }
    }

    // Carga masiva de leads desde un Excel (gerencia y jefes)
    if (body.action === 'leads_importar') {
      const avisos = [], lk = LockService.getScriptLock(); lk.waitLock(30000); let r;
      try { r = leadsImportar_(body, usuario, avisos); } finally { lk.releaseLock(); }
      avisos.forEach(fn => { try { fn(); } catch (e) { console.warn('Aviso no enviado: ' + e); } });
      return json_(r);
    }

    const nombreHoja = body.tabla || HOJAS.agenda;
    if (!COLUMNAS[nombreHoja]) return json_({ ok: false, error: 'tabla_invalida' });

    const avisos = []; // se envían después de liberar el lock, para no demorar el guardado
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const sheet = obtenerHoja_(nombreHoja);
      const headers = asegurarColumnas_(sheet, COLUMNAS[nombreHoja]);
      const datos = body.data || {};

      if (body.action === 'add') {
        if (buscarFila_(sheet, datos.id) > 0) return json_({ ok: true, duplicado: true });
        // Un asesor solo puede cargar lo propio; asignarle a otro es de supervisión
        const colDuenio = nombreHoja === HOJAS.leads ? 'asignado_a' : 'asesor';
        // Excepción: el Pactador agenda la entrevista de un lead suyo a nombre de un vendedor o jefe
        const pactada = nombreHoja === HOJAS.agenda && esPactador_(usuario);
        if (pactada) { const v = validarPactada_(datos, usuario); if (!v.ok) return json_(v); }
        else if (!esSupervision_(usuario) && String(datos[colDuenio]) !== String(usuario.nombre)) return json_({ ok: false, error: 'sin_permiso' });
        CAMPOS_DEL_SERVIDOR.forEach(k => { delete datos[k]; });
        const fila = headers.map(h => valorParaCelda_(h, h === 'actualizado' ? new Date() : datos[h]));
        sheet.appendRow(filaSegura_(fila));
        if (nombreHoja === HOJAS.agenda) { try { sincronizarReferidoAgenda_(datos); } catch (e) { console.warn('Padrinos: ' + e); } }
        if (nombreHoja === HOJAS.leads && String(datos.asignado_a) !== String(usuario.nombre)) avisos.push(() => avisarLeadAsignado_(datos, usuario)); // el lead propio no se avisa a uno mismo
        if (pactada) avisos.push(() => avisarEntrevistaPactada_(datos, usuario));
        return json_({ ok: true });
      }

      if (body.action === 'update') {
        const filaN = buscarFila_(sheet, datos.id);
        if (filaN < 0) return json_({ ok: false, error: 'no_encontrado' });
        const rango = sheet.getRange(filaN, 1, 1, headers.length);
        const actual = rango.getValues()[0];
        // Un asesor solo edita lo propio y no puede pasárselo a otro
        if (!esSupervision_(usuario)) {
          const iDuenio = headers.indexOf(nombreHoja === HOJAS.leads ? 'asignado_a' : 'asesor');
          const nuevoDuenio = Object.prototype.hasOwnProperty.call(datos, headers[iDuenio]) ? datos[headers[iDuenio]] : actual[iDuenio];
          if (String(actual[iDuenio]) !== String(usuario.nombre) || String(nuevoDuenio) !== String(usuario.nombre)) return json_({ ok: false, error: 'sin_permiso' });
        }
        else if (!alcanza_(usuario, actual[headers.indexOf(nombreHoja === HOJAS.leads ? 'asignado_a' : 'asesor')])) return json_({ ok: false, error: 'sin_permiso' });
        headers.forEach((h, i) => {
          if (CAMPOS_PROTEGIDOS.includes(h)) return;
          if (Object.prototype.hasOwnProperty.call(datos, h) && datos[h] !== undefined) {
            actual[i] = valorParaCelda_(h, datos[h]);
          }
        });
        const iAct = headers.indexOf('actualizado');
        if (iAct > -1) actual[iAct] = new Date();

        // Venta cerrada con monto cargado y todavía sin avisar → aviso inmediato
        if (nombreHoja === HOJAS.agenda) {
          const col = (h) => headers.indexOf(h);
          const esVenta = String(actual[col('resultado')]) === 'venta';
          const montoCargado = String(actual[col('monto')]) !== '' || String(actual[col('codigo_plan')] || '') !== '';
          if (esVenta && montoCargado && !actual[col('aviso_venta')]) {
            actual[col('aviso_venta')] = new Date();
            const venta = {};
            headers.forEach((h, i) => venta[h] = actual[i]);
            avisos.push(() => avisarVenta_(venta));
          }
        }
        rango.setValues(filasSeguras_([actual]));
        if (nombreHoja === HOJAS.agenda) { const ag = {}; headers.forEach((h, i) => ag[h] = actual[i]); try { sincronizarReferidoAgenda_(ag); } catch (e) { console.warn('Padrinos: ' + e); } }
        return json_({ ok: true });
      }

      if (body.action === 'delete') return json_(eliminarRegistro_(sheet, headers, nombreHoja, datos, usuario));

      return json_({ ok: false, error: 'accion_invalida' });
    } finally {
      lock.releaseLock();
      avisos.forEach(fn => { try { fn(); } catch (e) { console.warn('Aviso no enviado: ' + e); } });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

// ── Eliminar (con copia de seguridad) ──────────────────────────────
// Solo quien tiene sesión. Puede eliminar el supervisor (gerente, jefe, referente)
// o el asesor dueño del registro. Antes de borrar, guarda una copia en la hoja "Eliminados".
function esSupervision_(usuario) { return ROLES_SUPERVISION.indexOf(usuario.rol) > -1; }

// Gerencia, sobre todo el equipo; jefes y referentes, sobre lo propio, lo de su equipo y lo que no tiene responsable
function alcanza_(usuario, duenio) { return !String(duenio || '').trim() || visibilidad_(usuario, personalLimpio_())(String(duenio)); }

function eliminarRegistro_(sheet, headers, nombreHoja, datos, usuario) {
  if (!usuario) return { ok: false, error: 'sesion_vencida' };
  const filaN = buscarFila_(sheet, datos.id);
  if (filaN < 0) return { ok: true, ya_no_existe: true };
  const fila = sheet.getRange(filaN, 1, 1, headers.length).getValues()[0];
  const reg = {};
  headers.forEach((h, i) => { reg[h] = fila[i]; });
  const duenio = nombreHoja === HOJAS.leads ? reg.asignado_a : reg.asesor;
  if (esSupervision_(usuario) ? !alcanza_(usuario, duenio) : String(duenio) !== String(usuario.nombre)) {
    return { ok: false, error: 'sin_permiso' };
  }
  archivarEliminado_(nombreHoja, reg, usuario);
  sheet.deleteRow(filaN);
  return { ok: true };
}

function archivarEliminado_(nombreHoja, reg, usuario) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let h = ss.getSheetByName('Eliminados');
  if (!h) {
    h = ss.insertSheet('Eliminados');
    h.appendRow(['fecha', 'tabla', 'id', 'cliente', 'eliminado_por', 'datos']);
  }
  h.appendRow(filaSegura_([new Date(), nombreHoja, "'" + reg.id, reg.cliente || '', usuario.nombre, JSON.stringify(reg)]));
  limpiarEliminados_(h);
}

// Quita de «Eliminados» las copias de más de DIAS_ELIMINADOS días (las filas están en orden de fecha)
function limpiarEliminados_(h) {
  const n = h.getLastRow() - 1;
  if (n < 200) return; // con pocas filas no vale la pena
  const corte = Date.now() - DIAS_ELIMINADOS * 86400000;
  const fechas = h.getRange(2, 1, n, 1).getValues();
  let viejas = 0;
  while (viejas < n && fechas[viejas][0] instanceof Date && fechas[viejas][0].getTime() < corte) viejas++;
  if (viejas > 0) h.deleteRows(2, viejas);
}

// ── Archivo de descartados (con restauración) ─────────────────────
// Mueve a la hoja "Archivo" los leads descartados y las entrevistas con resultado
// "descartado" (y, si se pide, las canceladas). No borra nada: se puede restaurar.
// criterio = { leads: bool, entrevistas: bool, canceladas: bool, dias: número (0 = todos) }
function hojaArchivo_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let h = ss.getSheetByName('Archivo');
  if (!h) {
    h = ss.insertSheet('Archivo');
    h.appendRow(['fecha', 'tabla', 'id', 'cliente', 'archivado_por', 'datos']);
  }
  return h;
}

function diaTxt_(v, tz) {
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  return String(v == null ? '' : v).replace(/^'/, '').split('T')[0];
}

function archivarLote_(c, usuario) {
  const tz = Session.getScriptTimeZone();
  const dias = Math.max(0, Number(c.dias) || 0);
  const corte = dias > 0 ? Utilities.formatDate(new Date(Date.now() - dias * 86400000), tz, 'yyyy-MM-dd') : '';
  const res = { ok: true, leads: 0, entrevistas: 0 };
  const tablas = [];
  if (c.leads) tablas.push(HOJAS.leads);
  if (c.entrevistas) tablas.push(HOJAS.agenda);
  if (!tablas.length) return res;
  const filasArchivo = [];
  const ahora = new Date();
  tablas.forEach(nombre => {
    const sheet = obtenerHoja_(nombre);
    const headers = asegurarColumnas_(sheet, COLUMNAS[nombre]);
    const n = sheet.getLastRow() - 1;
    if (n < 1) return;
    const vals = sheet.getRange(2, 1, n, headers.length).getValues();
    const esLead = nombre === HOJAS.leads;
    const borrar = [];
    vals.forEach((fila, i) => {
      const r = {};
      headers.forEach((h, k) => { r[h] = normalizar_(fila[k], tz, h); });
      const descartado = esLead
        ? String(r.estado) === 'descartado'
        : (String(r.resultado) === 'descartado' || (c.canceladas && String(r.estado) === 'cancelado'));
      if (!descartado) return;
      if (corte) {
        const f = diaTxt_(esLead ? r.fecha_asignacion : r.fecha, tz);
        if (!f || f >= corte) return;
      }
      filasArchivo.push([ahora, nombre, "'" + r.id, r.cliente || '', usuario.nombre, JSON.stringify(r)]);
      borrar.push(i + 2);
      if (esLead) res.leads++; else res.entrevistas++;
    });
    borrar.reverse().forEach(f => sheet.deleteRow(f));
  });
  if (filasArchivo.length) {
    const h = hojaArchivo_();
    h.getRange(h.getLastRow() + 1, 1, filasArchivo.length, 6).setValues(filasSeguras_(filasArchivo));
  }
  return res;
}

function listarArchivo_() {
  const tz = Session.getScriptTimeZone();
  const h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Archivo');
  if (!h || h.getLastRow() < 2) return { ok: true, items: [] };
  const vals = h.getRange(2, 1, h.getLastRow() - 1, 6).getValues();
  const items = vals.map(v => {
    let d = {};
    try { d = JSON.parse(v[5]); } catch (e) {}
    const esLead = v[1] === HOJAS.leads;
    return {
      tabla: v[1], id: String(v[2]).replace(/^'/, ''), cliente: v[3], por: v[4],
      archivado: Object.prototype.toString.call(v[0]) === '[object Date]' ? Utilities.formatDate(v[0], tz, 'yyyy-MM-dd') : String(v[0]),
      fecha: diaTxt_(esLead ? d.fecha_asignacion : d.fecha, tz),
      detalle: esLead ? [d.interes, d.asignado_a].filter(Boolean).join(' · ') : [d.vehiculo, d.asesor].filter(Boolean).join(' · '),
      estado: esLead ? d.estado : (d.resultado || d.estado)
    };
  }).reverse().slice(0, 300);
  return { ok: true, items: items };
}

// items = [{ tabla, id }]
function restaurarArchivo_(items) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const h = ss.getSheetByName('Archivo');
  if (!h || h.getLastRow() < 2) return { ok: true, restaurados: 0 };
  let restaurados = 0;
  items.slice(0, 100).forEach(it => {
    if (!COLUMNAS[it.tabla]) return;
    const n = h.getLastRow() - 1;
    if (n < 1) return;
    const vals = h.getRange(2, 1, n, 6).getValues();
    let fila = -1;
    for (let i = vals.length - 1; i >= 0; i--) {
      if (vals[i][1] === it.tabla && String(vals[i][2]).replace(/^'/, '') === String(it.id)) { fila = i + 2; break; }
    }
    if (fila < 0) return;
    let d;
    try { d = JSON.parse(vals[fila - 2][5]); } catch (e) { return; }
    const sheet = obtenerHoja_(it.tabla);
    const headers = asegurarColumnas_(sheet, COLUMNAS[it.tabla]);
    if (buscarFila_(sheet, d.id) < 0) {
      sheet.appendRow(filaSegura_(headers.map(c => valorParaCelda_(c, c === 'actualizado' ? new Date() : d[c]))));
    }
    h.deleteRow(fila);
    restaurados++;
  });
  return { ok: true, restaurados: restaurados };
}

// ── Login y tokens ────────────────────────────────────────────────
function iguales_(a, b) { // comparación sin cortar en la primera diferencia
  a = String(a); b = String(b);
  let r = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return r === 0;
}

// ── Claves protegidas ─────────────────────────────────────────────
// En la hoja Personal la clave puede estar escrita normal (ej. 4821) o protegida ("h1$sal$huella").
// Al ingresar con una clave escrita normal, se reemplaza sola por su versión protegida.
// Para cambiar o dar una clave nueva: escribirla normal en la celda; se protege en el primer ingreso
// (o al ejecutar protegerClaves()).
const HASH_VUELTAS = 1000;

function esHashClave_(v) { return /^h1\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/.test(String(v)); }

function huellaClave_(sal, clave) {
  let h = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(clave), sal)).replace(/=+$/, '');
  for (let i = 0; i < HASH_VUELTAS; i++) h = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(h + String(clave), sal)).replace(/=+$/, '');
  return h;
}

function hashClave_(clave) {
  const sal = Utilities.getUuid().replace(/-/g, '');
  return 'h1$' + sal + '$' + huellaClave_(sal, clave);
}

function claveCorrecta_(guardada, ingresada) {
  if (esHashClave_(guardada)) {
    const partes = String(guardada).split('$');
    return iguales_(partes[2], huellaClave_(partes[1], ingresada));
  }
  return iguales_(guardada, ingresada);
}

function guardarClave_(nombre, valor) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = obtenerHoja_(HOJAS.personal);
    const datos = sheet.getDataRange().getValues();
    const headers = datos[0].map(h => String(h).trim().toLowerCase());
    const iN = headers.indexOf('nombre'), iC = headers.indexOf('clave');
    if (iN < 0 || iC < 0) return;
    for (let i = 1; i < datos.length; i++) {
      if (mismoNombre_(datos[i][iN], nombre)) { sheet.getRange(i + 1, iC + 1).setValue(celdaSegura_(valor)); return; }
    }
  } finally { lock.releaseLock(); }
}

// Ejecutar UNA VEZ desde Apps Script para proteger todas las claves de golpe
function protegerClaves() {
  const sheet = obtenerHoja_(HOJAS.personal);
  const datos = sheet.getDataRange().getValues();
  const headers = datos[0].map(h => String(h).trim().toLowerCase());
  const iC = headers.indexOf('clave');
  if (iC < 0) throw new Error('No hay columna «clave» en Personal');
  let n = 0;
  for (let i = 1; i < datos.length; i++) {
    const v = datos[i][iC];
    if (v === '' || v === null || esHashClave_(v)) continue;
    sheet.getRange(i + 1, iC + 1).setValue(hashClave_(v));
    n++;
  }
  console.log('Claves protegidas: ' + n);
}

function login_(nombre, clave) {
  const cache = CacheService.getScriptCache();
  const kInt = 'intentos_' + Utilities.base64EncodeWebSafe(String(nombre)).slice(0, 80);
  const intentos = Number(cache.get(kInt) || 0);
  if (intentos >= MAX_INTENTOS_LOGIN) return { ok: false, error: 'demasiados_intentos' };
  const persona = leerHoja_(HOJAS.personal).find(p => String(p.nombre) === String(nombre));
  if (!persona || String(persona.estado) !== 'Activo') return { ok: false, error: 'usuario_invalido' };
  if (!String(persona.clave || '').trim() || !claveCorrecta_(persona.clave, clave)) {
    cache.put(kInt, String(intentos + 1), MIN_BLOQUEO_LOGIN * 60);
    return { ok: false, error: 'clave_incorrecta' };
  }
  cache.remove(kInt);
  if (!esHashClave_(persona.clave)) { try { const nueva = hashClave_(clave); guardarClave_(persona.nombre, nueva); persona.clave = nueva; } catch (e) { console.warn('No se pudo proteger la clave: ' + e); } }
  const sello = sellosClave_(true)[persona.nombre]; // leído recién de la hoja, no de la caché
  const exp = Date.now() + DIAS_TOKEN * 86400000;
  registrarAcceso_(persona.nombre, 'ingreso');
  return { ok: true, token: firmarToken_(persona.nombre, exp, sello), usuario: fichaPersona_(persona) };
}

var EXP_TOKEN_ = 0; // vencimiento de la sesión validada en este pedido
var SELLO_TOKEN_ = ''; // marca de la clave de esa misma sesión

// Personal sin claves, con caché de 60 segundos (evita releer la hoja en cada pedido)
function personalLimpio_() {
  const cache = CacheService.getScriptCache();
  const guardado = cache.get('personal_limpio');
  if (guardado) { try { return JSON.parse(guardado); } catch (e) {} }
  const lista = leerHoja_(HOJAS.personal).map(limpiarPersona_);
  try { const t = JSON.stringify(lista); if (t.length < 90000) cache.put('personal_limpio', t, 60); } catch (e) {}
  return lista;
}

// Marca corta de la clave de cada persona: si la clave cambia, sus sesiones anteriores se cierran (tarda hasta un minuto)
function sellosClave_(releer) {
  const cache = CacheService.getScriptCache(), g = releer ? null : cache.get('sellos_clave');
  if (g) { try { return JSON.parse(g); } catch (e) {} }
  const r = {}; leerHoja_(HOJAS.personal).forEach(p => { if (String(p.clave || '').trim()) r[p.nombre] = firma_('clave|' + p.nombre + '|' + p.clave).slice(0, 16); });
  try { const t = JSON.stringify(r); if (t.length < 90000) cache.put('sellos_clave', t, 60); } catch (e) {}
  return r;
}

function firmarToken_(nombre, exp, sello) {
  const payload = Utilities.base64EncodeWebSafe(Utilities.newBlob(nombre + '|' + exp + '|' + (sello || '')).getBytes());
  return payload + '.' + firma_(payload);
}

function validarToken_(token) {
  const partes = String(token).split('.');
  if (partes.length !== 2 || firma_(partes[0]) !== partes[1]) return null;
  const texto = Utilities.newBlob(Utilities.base64DecodeWebSafe(partes[0])).getDataAsString();
  const partesT = texto.split('|'); if (partesT.length < 3) return null; // sesión anterior a este cambio: vuelve a ingresar
  const sello = partesT.pop(), exp = Number(partesT.pop()), nombre = partesT.join('|');
  if (!exp || Date.now() > exp || !sello) return null;
  if (sellosClave_()[nombre] !== sello && sellosClave_(true)[nombre] !== sello) return null; // si no coincide, se relee la hoja antes de rechazar
  const persona = personalLimpio_().find(p => String(p.nombre) === nombre);
  if (!persona || String(persona.estado) !== 'Activo') return null; // baja = sesión cortada
  EXP_TOKEN_ = exp; SELLO_TOKEN_ = sello;
  registrarAcceso_(persona.nombre, 'actividad');
  return persona;
}

function firma_(texto) {
  const props = PropertiesService.getScriptProperties();
  let secreto = props.getProperty('TOKEN_SECRET');
  if (!secreto) {
    secreto = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('TOKEN_SECRET', secreto);
  }
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(texto, secreto)).replace(/=+$/, '');
}

// ── Armado de datos según quién pide ─────────────────────────────
function armarDatos_(usuario) {
  if (usuario && esPactador_(usuario)) return armarDatosPactador_(usuario);
  const personal = personalLimpio_().filter(p => !fueraDeVentas_(p.rol)); // el personal por horas y RRHH no venden ni reciben leads
  let agenda = leerHoja_(HOJAS.agenda);
  let leads = leerHoja_(HOJAS.leads);
  const flota = leerHoja_(HOJAS.flota);

  if (usuario) {
    const puedeVer = visibilidad_(usuario, personal);
    agenda = agenda.filter(a => puedeVer(a.asesor));
    leads = leads.filter(l => puedeVer(l.asignado_a));
  }
  const out = { ok: true, agenda: agenda, leads: leads, personal: personal.map(fichaPersona_), flota: flota, usuario: usuario ? fichaPersona_(usuario) : undefined, servidor: new Date().toISOString(), vida: true };
  try { out.solicitudes = usuario ? listarSolicitudes_(usuario) : []; } catch (e) { out.solicitudes = []; }
  try { out.plantillas = JSON.parse(PropertiesService.getScriptProperties().getProperty('PLANTILLAS') || 'null'); } catch (e) { out.plantillas = null; }
  try { out.padrinos_saludar = padrinosParaSaludar_(usuario).length; } catch (e) { out.padrinos_saludar = 0; }
  try { out.metas = leerMetas_(usuario ? visibilidad_(usuario, personal) : () => true); } catch (e) { out.metas = []; }
  // Sesión que se renueva mientras se usa: si le quedan pocos días, se entrega un token nuevo
  if (usuario && EXP_TOKEN_ && EXP_TOKEN_ - Date.now() < RENOVAR_TOKEN_DIAS * 86400000) {
    out.token_nuevo = firmarToken_(usuario.nombre, Date.now() + DIAS_TOKEN * 86400000, SELLO_TOKEN_);
  }
  return out;
}

function visibilidad_(usuario, personal) {
  if (usuario.rol === 'Gerente Comercial' || esSupervisor_(usuario)) return () => true;
  const equipo = personal.filter(p => p.reporta_a === usuario.nombre).map(p => p.nombre);
  return nombre => nombre === usuario.nombre || equipo.includes(nombre);
}

function listarUsuarios_() {
  // Solo los nombres: el puesto es privado y se conoce recién al iniciar sesión
  return personalLimpio_()
    .filter(p => String(p.estado) === 'Activo')
    .map(p => ({ nombre: p.nombre }));
}

// Lo único de Personal que viaja a los teléfonos: una columna nueva de la hoja no sale sola
function fichaPersona_(p) { return { nombre: p.nombre, rol: p.rol, estado: p.estado, reporta_a: p.reporta_a || '' }; }

function limpiarPersona_(p) {
  const copia = Object.assign({}, p);
  delete copia.clave;
  delete copia.telegram;
  return copia;
}

// ── Utilidades de hoja ────────────────────────────────────────────
function obtenerHoja_(nombre) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nombre);
  if (!sheet) throw new Error('No existe la hoja ' + nombre);
  return sheet;
}

function leerHoja_(nombre) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nombre);
  if (!sheet) return [];
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  const headers = data.shift().map(h => String(h).trim().toLowerCase());
  const tz = Session.getScriptTimeZone();
  const filas = data
    .filter(row => row.some(c => c !== '' && c !== null))
    .map(row => {
      const obj = {};
      headers.forEach((h, i) => { if (h) obj[h] = normalizar_(row[i], tz, h); });
      return obj;
    });
  return nombre === HOJAS.personal ? filas.map(personaNormalizada_) : filas;
}

// Personal: tolera espacios de más y mayúsculas al cargar a mano ("activo", "Activo ", " Juan Pérez")
function personaNormalizada_(p) {
  ['nombre', 'rol', 'reporta_a', 'estado'].forEach(k => { if (typeof p[k] === 'string') p[k] = p[k].replace(/\s+/g, ' ').trim(); });
  if (/^activ[oa]$/i.test(p.estado || '')) p.estado = 'Activo';
  return p;
}
const mismoNombre_ = (a, b) => String(a).replace(/\s+/g, ' ').trim() === String(b).replace(/\s+/g, ' ').trim();
const esActivo_ = (v) => /^activ[oa]$/i.test(String(v).trim());

// Ejecutar desde Apps Script: lista quién de Personal NO aparece en el Hub y por qué
function revisarPersonal() {
  const sheet = obtenerHoja_(HOJAS.personal);
  const datos = sheet.getDataRange().getValues();
  const h = datos[0].map(x => String(x).trim().toLowerCase());
  const iN = h.indexOf('nombre'), iE = h.indexOf('estado');
  const vistos = {}, problemas = [];
  for (let r = 1; r < datos.length; r++) {
    const fila = datos[r];
    if (!fila.some(c => c !== '' && c !== null)) continue;
    const nom = String(fila[iN] || '').replace(/\s+/g, ' ').trim(), est = String(fila[iE] || '').trim();
    if (!nom) problemas.push(`Fila ${r + 1}: sin nombre en la columna «nombre»`);
    else if (!esActivo_(est)) problemas.push(`Fila ${r + 1} (${nom}): estado «${est || 'vacío'}» — tiene que decir Activo`);
    if (nom && vistos[nom.toLowerCase()]) problemas.push(`Fila ${r + 1} (${nom}): nombre repetido con la fila ${vistos[nom.toLowerCase()]} — se muestra una sola vez`);
    if (nom) vistos[nom.toLowerCase()] = r + 1;
  }
  console.log(problemas.length ? problemas.join('\n') : 'Todo bien: todas las filas de Personal aparecen en el Hub.');
  return problemas;
}

// Fechas y horas de Sheets → texto estable ("2026-10-13", "14:30")
function normalizar_(v, tz, campo) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    if (CAMPOS_MARCA_TIEMPO.includes(campo)) return v.toISOString();
    if (v.getFullYear() < 1901) return Utilities.formatDate(v, tz, 'HH:mm');
    return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  }
  return v;
}

function asegurarColumnas_(sheet, esperadas) {
  const ultimaCol = Math.max(sheet.getLastColumn(), 1);
  let headers = sheet.getRange(1, 1, 1, ultimaCol).getValues()[0].map(h => String(h).trim().toLowerCase());
  if (headers.length === 1 && headers[0] === '') headers = [];
  const faltantes = esperadas.filter(c => !headers.includes(c));
  if (faltantes.length) {
    sheet.getRange(1, headers.length + 1, 1, faltantes.length).setValues([faltantes]);
    headers = headers.concat(faltantes);
  }
  return headers;
}

function buscarFila_(sheet, id) {
  if (id === undefined || id === null || id === '') return -1;
  const n = sheet.getLastRow() - 1;
  if (n < 1) return -1;
  const ids = sheet.getRange(2, 1, n, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return -1;
}

function valorParaCelda_(campo, valor) {
  if (valor === undefined || valor === null) return '';
  if (valor instanceof Date) return valor;
  let v = String(valor);
  if (/^fecha/.test(campo)) v = v.replace(/[<>"&`]/g, ''); // una fecha no lleva estos signos
  // Evita que un texto que empieza con = + - @ se interprete como fórmula
  if (/^[=+\-@]/.test(v) && campo !== 'monto') v = "'" + v;
  if (CAMPOS_TEXTO.includes(campo) && v !== '' && v[0] !== "'") v = "'" + v;
  if (campo === 'monto' && v !== '') {
    const num = /^-?\d+(\.\d+)?$/.test(v)
      ? Number(v)                                                              // 2500000.5
      : Number(v.replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.')); // 2.500.000,5
    return isNaN(num) ? celdaSegura_(v) : num < 0 ? '' : num; // no hay ventas en negativo
  }
  return v;
}

// Todo lo que se escribe en la planilla pasa por acá: un texto se guarda siempre como texto
function celdaSegura_(v) { return typeof v === 'string' && /^\s*[=+\-@]/.test(v) ? "'" + v : v; }
function filaSegura_(fila) { return fila.map(celdaSegura_); }
function filasSeguras_(filas) { return filas.map(filaSegura_); }

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// =====================================================================
//  AVISOS POR TELEGRAM
//  Configuración (una sola vez): ver docs/AVISOS-Y-WIDGET.md
//   1. Crear el bot con @BotFather y copiar el token.
//   2. Propiedades del script → TELEGRAM_TOKEN = <token>
//   3. Ejecutar configurarTelegram() desde el editor.
// =====================================================================

const MINUTOS_REVISION_VENCIDOS = 10;   // cada cuánto se revisan los leads vencidos
const DIAS_SEGUIMIENTO = 15;            // leads «En seguimiento» con más de estos días de antigüedad
const DIAS_RECORDATORIO_SEGUIMIENTO = 3; // cada cuánto se repite la consulta si el lead sigue sin movimiento
const MINUTOS_GRACIA_VENTA = 30;        // si una venta queda sin monto, se avisa igual pasado este tiempo

/** Ejecutar UNA vez desde el editor después de guardar TELEGRAM_TOKEN. */
function configurarTelegram() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('TELEGRAM_TOKEN')) throw new Error('Falta la propiedad TELEGRAM_TOKEN (Configuración del proyecto → Propiedades del script).');
  const me = tg_('getMe', {});
  if (!me || !me.ok) throw new Error('El token de Telegram no es válido: ' + JSON.stringify(me));
  props.setProperty('TELEGRAM_BOT', me.result.username);
  tg_('deleteWebhook', {});

  asegurarColumnas_(obtenerHoja_(HOJAS.personal), ['telegram']);
  asegurarColumnas_(obtenerHoja_(HOJAS.leads), COLUMNAS[HOJAS.leads]);
  asegurarColumnas_(obtenerHoja_(HOJAS.agenda), COLUMNAS[HOJAS.agenda]);

  marcarHistorialComoAvisado_(); // evita una lluvia de avisos de ventas y vencidos viejos

  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'revisarTelegram')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('revisarTelegram').timeBased().everyMinutes(1).create();

  if (!props.getProperty('LAUNCHER_KEY')) props.setProperty('LAUNCHER_KEY', Utilities.getUuid().replace(/-/g, ''));
  console.log('✅ Telegram listo. Bot: @' + me.result.username);
  console.log('🔑 LAUNCHER_KEY para el widget: ' + props.getProperty('LAUNCHER_KEY'));
}

/** Marca como ya avisadas las ventas y los leads vencidos que existen hoy. */
function marcarHistorialComoAvisado_() {
  const ahora = new Date();
  [[HOJAS.agenda, 'aviso_venta', r => String(r.resultado) === 'venta'],
   [HOJAS.leads, 'aviso_vencido', r => String(r.estado) === 'pendiente']].forEach(([hoja, campo, cond]) => {
    const sheet = obtenerHoja_(hoja);
    const headers = asegurarColumnas_(sheet, COLUMNAS[hoja]);
    const data = sheet.getDataRange().getValues();
    const iC = headers.indexOf(campo);
    for (let r = 1; r < data.length; r++) {
      const fila = {}; headers.forEach((h, i) => fila[h] = data[r][i]);
      if (!fila[campo] && cond(fila) && (hoja === HOJAS.agenda || fechaHora_(fila.fecha_asignacion, fila.hora_limite, Session.getScriptTimeZone()) < ahora)) {
        sheet.getRange(r + 1, iC + 1).setValue(ahora);
      }
    }
  });
}

/** Envía un mensaje de prueba a los Gerentes Comerciales vinculados. */
function probarTelegram() {
  const n = enviarA_(gerentes_(), '✅ Prueba de avisos del Hub X5 Cuyo. Si ves esto, todo funciona.');
  console.log(n ? `Enviado a ${n} persona(s).` : 'Nadie vinculado todavía: entrá al CRM → botón 🔔 → abrir Telegram → Iniciar.');
}

/** Disparador cada 1 minuto: vincula usuarios nuevos y revisa vencidos / ventas pendientes de aviso. */
function revisarTelegram() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    procesarMensajesBot_();
    try { enviarResumenDiario_(); } catch (e) { console.warn('resumenDiario: ' + e); }
    const props = PropertiesService.getScriptProperties();
    const ultima = Number(props.getProperty('ULTIMA_REVISION') || 0);
    if (Date.now() - ultima >= MINUTOS_REVISION_VENCIDOS * 60000) {
      props.setProperty('ULTIMA_REVISION', String(Date.now()));
      try { reasignarInactivos_(); } catch (e) { console.warn('reasignarInactivos: ' + e); }
      revisarLeadsVencidos_();
      revisarVentasSinAviso_();
      revisarSeguimientosViejos_();
      try { revisarReservas_(); } catch (e) { console.warn('revisarReservas: ' + e); }
    }
  } catch (e) {
    console.warn('revisarTelegram: ' + e);
  } finally {
    lock.releaseLock();
  }
}

// ── Vinculación: el usuario abre t.me/<bot>?start=<código> desde el CRM ──
function linkTelegram_(nombre) {
  const bot = PropertiesService.getScriptProperties().getProperty('TELEGRAM_BOT');
  if (!bot) return { ok: false, error: 'telegram_no_configurado' };
  const payload = Utilities.base64EncodeWebSafe(Utilities.newBlob(nombre).getBytes()).replace(/=+$/, '');
  const codigo = payload + '_' + firma_('tg:' + payload).slice(0, 10);
  if (codigo.length > 64) return { ok: false, error: 'nombre_muy_largo' }; // límite de Telegram
  return { ok: true, url: `https://t.me/${bot}?start=${codigo}`, vinculado: !!chatDe_(nombre) };
}

function procesarMensajesBot_() {
  const props = PropertiesService.getScriptProperties();
  const offset = Number(props.getProperty('TG_OFFSET') || 0);
  const r = tg_('getUpdates', { offset: offset, timeout: 0, allowed_updates: ['message'] });
  if (!r || !r.ok || !r.result.length) return;
  r.result.forEach(u => {
    props.setProperty('TG_OFFSET', String(u.update_id + 1));
    const m = u.message; if (!m || !m.text) return;
    const chat = m.chat.id, texto = String(m.text).trim();
    const match = texto.match(/^\/start\s+([\w-]+)_([\w-]{10})$/);
    if (match) {
      const payload = match[1];
      if (firma_('tg:' + payload).slice(0, 10) !== match[2]) return tg_('sendMessage', { chat_id: chat, text: '⚠️ Enlace inválido. Abrilo de nuevo desde el CRM.' });
      const nombre = Utilities.newBlob(Utilities.base64DecodeWebSafe(payload + '==='.slice((payload.length + 3) % 4))).getDataAsString();
      if (guardarChat_(nombre, chat)) {
        tg_('sendMessage', { chat_id: chat, parse_mode: 'HTML', text: `✅ Listo, <b>${esc_(nombre.split(' ')[0])}</b>. Desde ahora vas a recibir acá los avisos del Hub X5 Cuyo.` });
      } else {
        tg_('sendMessage', { chat_id: chat, text: '⚠️ No encontré tu usuario activo en el Hub.' });
      }
    } else if (/^\/(start|ayuda|help)/i.test(texto)) {
      tg_('sendMessage', { chat_id: chat, text: 'Para activar los avisos entrá al Mini CRM del Hub X5 Cuyo y tocá el botón 🔔.' });
    }
  });
}

function guardarChat_(nombre, chatId) {
  const sheet = obtenerHoja_(HOJAS.personal);
  const headers = asegurarColumnas_(sheet, ['telegram']);
  const data = sheet.getDataRange().getValues();
  const iN = headers.indexOf('nombre'), iT = headers.indexOf('telegram'), iE = headers.indexOf('estado');
  for (let r = 1; r < data.length; r++) {
    if (mismoNombre_(data[r][iN], nombre) && esActivo_(data[r][iE])) {
      sheet.getRange(r + 1, iT + 1).setValue(celdaSegura_("'" + chatId));
      return true;
    }
  }
  return false;
}

// ── Destinatarios ────────────────────────────────────────────────
function personalCompleto_() { return leerHoja_(HOJAS.personal).filter(p => String(p.estado) === 'Activo'); }
function chatDe_(nombre) { const p = personalCompleto_().find(x => x.nombre === nombre); return p && p.telegram ? String(p.telegram).replace(/^'/, '') : null; }
function gerentes_() { return personalCompleto_().filter(p => p.rol === 'Gerente Comercial').map(p => p.nombre); }
function supervisoresDe_(nombre) {
  const todos = personalCompleto_();
  const yo = todos.find(p => p.nombre === nombre);
  const lista = new Set(gerentes_());
  if (yo && yo.reporta_a) lista.add(yo.reporta_a);
  lista.delete(nombre);
  return Array.from(lista);
}

/** Envía a una lista de nombres (sin repetir). Devuelve cuántos mensajes salieron. */
function enviarA_(nombres, html, botonUrl, botonTexto) {
  const hechos = new Set(); let n = 0;
  nombres.forEach(nombre => {
    const chat = chatDe_(nombre);
    if (!chat || hechos.has(chat)) return;
    hechos.add(chat);
    const payload = { chat_id: chat, text: html, parse_mode: 'HTML', disable_web_page_preview: true };
    if (botonUrl) payload.reply_markup = { inline_keyboard: [[{ text: botonTexto || 'Abrir en el Hub', url: botonUrl }]] };
    const r = tg_('sendMessage', payload);
    if (r && r.ok) n++;
  });
  return n;
}

// ── Avisos ───────────────────────────────────────────────────────
function avisarLeadAsignado_(lead, quienAsigna) {
  const lim = [String(lead.hora_limite || '').replace(/^'/, ''), fechaCorta_(lead.fecha_asignacion)].filter(Boolean).join(' · ');
  const html = `🎯 <b>Nuevo lead asignado</b>\n\n<b>${esc_(lead.cliente)}</b>\n📞 ${esc_(lead.telefono)}\n🚗 ${esc_(lead.interes)} · ${esc_(lead.origen)}` +
    (lim ? `\n⏰ Contactar antes de: <b>${esc_(lim)}</b>` : '') +
    (lead.notas ? `\n📝 ${esc_(lead.notas)}` : '') +
    (quienAsigna ? `\n\n<i>Asignado por ${esc_(quienAsigna.nombre)}</i>` : '');
  enviarA_([lead.asignado_a], html, HUB_URL + 'crm.html?tab=leads', 'Abrir mis leads');
}

// ── Legajos en Google Drive ───────────────────────────────────────
// Carpeta «Legajos X5 Cuyo» en el Drive de la cuenta dueña del script, con una subcarpeta por mes (2026-12).
// Los archivos quedan privados: los ve esa cuenta y a quien se le comparta la carpeta.
const LEGAJO_MAX_MB = 20;
function carpetaLegajos_() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('LEGAJOS_CARPETA');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const f = DriveApp.createFolder('Legajos X5 Cuyo');
  props.setProperty('LEGAJOS_CARPETA', f.getId());
  return f;
}
function subcarpeta_(padre, nombre) { const it = padre.getFoldersByName(nombre); return it.hasNext() ? it.next() : padre.createFolder(nombre); }
// Correr una vez a mano desde el editor (▶ autorizarDrive) para dar el permiso de Drive y crear la carpeta.
function autorizarDrive() { const f = carpetaLegajos_(); Logger.log('Carpeta de legajos: ' + f.getUrl()); return f.getUrl(); }
function legajoSubir_(body, u, avisos) {
  const id = String(body.venta_id || '').trim(), b64 = String(body.pdf || '');
  if (!id || !b64) return { ok: false, error: 'faltan_datos' };
  const sh = obtenerHoja_(HOJAS.agenda), headers = asegurarColumnas_(sh, COLUMNAS[HOJAS.agenda]);
  const datos = sh.getDataRange().getValues(), iId = headers.indexOf('id');
  let fila = -1; for (let i = 1; i < datos.length; i++) if (String(datos[i][iId]) === id) { fila = i; break; }
  if (fila < 0) return { ok: false, error: 'no_encontrado' };
  const v = {}; headers.forEach((h, i) => v[h] = datos[fila][i]);
  const personal = personalLimpio_();
  if (!visibilidad_(u, personal)(String(v.asesor))) return { ok: false, error: 'sin_permiso' };
  if (String(v.resultado) !== 'venta') return { ok: false, error: 'no_es_venta' };
  let bytes; try { bytes = Utilities.base64Decode(b64.replace(/^data:[^,]*,/, '')); } catch (e) { return { ok: false, error: 'archivo_invalido' }; }
  if (bytes.length > LEGAJO_MAX_MB * 1048576) return { ok: false, error: 'muy_grande', max_mb: LEGAJO_MAX_MB };
  if (String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== '%PDF') return { ok: false, error: 'no_es_pdf' };
  const contrato = String(v.nro_contrato || '').replace(/^'/, '').trim(), hoy = hoyP_();
  const nombre = ['Contrato ' + (contrato || 's-n'), String(v.cliente || '').trim(), hoy].filter(Boolean).join(' · ').replace(/[\\/:*?"<>|]/g, '-') + '.pdf';
  const mes = hoy.slice(0, 7), carpeta = subcarpeta_(carpetaLegajos_(), mes);
  const archivo = carpeta.createFile(Utilities.newBlob(bytes, 'application/pdf', nombre));
  archivo.setDescription(`Venta de ${v.asesor} · ${v.cliente} · ${v.vehiculo} · cargado por ${u.nombre}`);
  // Si ya había un legajo, el anterior va a la papelera de Drive (se recupera durante 30 días)
  const previo = String(v.legajo_url || ''), mPrev = previo.match(/\/d\/([\w-]{20,})/);
  if (mPrev && !datos.some((f, i) => i > 0 && i !== fila && String(f[headers.indexOf('legajo_url')]).indexOf(mPrev[1]) > -1)) { try { const ant = DriveApp.getFileById(mPrev[1]); if (mesLegajo_(ant)) ant.setTrashed(true); } catch (e) {} }
  const url = archivo.getUrl(), cuando = new Date();
  const fila1 = fila + 1, put = (h, val) => { const c = headers.indexOf(h); if (c > -1) sh.getRange(fila1, c + 1).setValue(celdaSegura_(val)); };
  put('legajo_url', url); put('legajo_fecha', cuando); put('legajo_por', u.nombre);
  avisos.push(() => enviarA_(supervisoresDe_(String(v.asesor)).filter(n => n !== u.nombre),
    `📁 <b>Legajo cargado</b>\n\n👤 ${esc_(v.asesor)}\n🤝 ${esc_(v.cliente)} · ${esc_(v.vehiculo)}` + (contrato ? `\n📄 Contrato ${esc_(contrato)}` : '') + (previo ? '\n<i>Reemplaza al legajo anterior</i>' : ''),
    url, 'Ver legajo'));
  return { ok: true, url, nombre, fecha: Utilities.formatDate(cuando, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss"), por: u.nombre, reemplazo: !!previo };
}

// ── Archivo de legajos (v2.32) ────────────────────────────────────
// Lista los PDF de «Legajos X5 Cuyo» (subcarpetas 2026-12, 2027-01…). Gerente y jefes los abren y descargan
// (los jefes, solo los de su equipo); supervisor y director ven la lista y los abren sin botón de descarga.
const ROLES_LEGAJOS_DESCARGA = ['Gerente Comercial', 'Jefe de Ventas', 'Referente'];
function legajosAcceso_(u) { return !u ? '' : ROLES_LEGAJOS_DESCARGA.indexOf(u.rol) > -1 ? 'descarga' : esSupervisor_(u) ? 'ver' : ''; }
function legajoAsesor_(desc) { const m = String(desc || '').match(/^Venta de (.+?) · /); return m ? m[1].trim() : ''; }
function legajoVisible_(u, asesor, ve) { return esGerente_(u) || esSupervisor_(u) || (!!asesor && ve(asesor)); }
function legajoDatos_(f, mes, tz) {
  const n = f.getName().replace(/\.pdf$/i, ''), partes = n.split(' · '), mC = partes[0].match(/^Contrato (.+)$/);
  return { id: f.getId(), mes, contrato: mC ? mC[1].trim() : '', cliente: mC ? (partes[1] || '') : n, asesor: legajoAsesor_(f.getDescription()),
    fecha: Utilities.formatDate(f.getDateCreated(), tz, 'yyyy-MM-dd'), mb: Math.round(f.getSize() / 104857.6) / 10 };
}
function legajosLista_(u) {
  const acceso = legajosAcceso_(u); if (!acceso) return { ok: false, error: 'sin_permiso' };
  const ve = visibilidad_(u, personalLimpio_()), tz = Session.getScriptTimeZone(), out = [];
  const meses = carpetaLegajos_().getFolders();
  while (meses.hasNext()) {
    const c = meses.next(), mes = c.getName();
    if (!/^\d{4}-\d{2}$/.test(mes)) continue;   // «Solicitudes online» y otras carpetas no entran
    const fs = c.getFiles();
    while (fs.hasNext()) {
      const f = fs.next();
      if (f.isTrashed() || !/\.pdf$/i.test(f.getName())) continue;
      const x = legajoDatos_(f, mes, tz);
      if (legajoVisible_(u, x.asesor, ve)) out.push(x);
    }
  }
  return { ok: true, acceso, legajos: out };
}
// Mes de la carpeta de Legajos donde está el archivo ('' si no es un legajo)
function mesLegajo_(f) {
  const raiz = carpetaLegajos_().getId(), ps = f.getParents(); let mes = '';
  while (ps.hasNext()) { const c = ps.next(), pp = c.getParents(); while (pp.hasNext()) if (pp.next().getId() === raiz && /^\d{4}-\d{2}$/.test(c.getName())) mes = c.getName(); }
  return mes;
}
function legajoArchivo_(body, u) {
  const acceso = legajosAcceso_(u); if (!acceso) return { ok: false, error: 'sin_permiso' };
  let f; try { f = DriveApp.getFileById(String(body.id || '')); } catch (e) { return { ok: false, error: 'no_encontrado' }; }
  if (f.isTrashed()) return { ok: false, error: 'no_encontrado' };
  // Solo archivos de una carpeta de mes dentro de «Legajos X5 Cuyo»
  const mes = mesLegajo_(f);
  if (!mes) return { ok: false, error: 'sin_permiso' };
  const x = legajoDatos_(f, mes, Session.getScriptTimeZone());
  if (!legajoVisible_(u, x.asesor, visibilidad_(u, personalLimpio_()))) return { ok: false, error: 'sin_permiso' };
  return { ok: true, nombre: f.getName(), descarga: acceso === 'descarga', pdf: Utilities.base64Encode(f.getBlob().getBytes()) };
}

// ── Carga masiva de leads ─────────────────────────────────────────
const IMPORTAR_MAX = 500; // filas por envío (la pantalla manda en tandas)
// Últimos 8 dígitos del número normalizado (sin 54, 9, 0 ni 15): la misma regla de duplicados que usa el CRM en el teléfono
function telClave_(v) { const d = telP_(v); return d.length >= 8 ? d.slice(-8) : ''; }
function leadsImportar_(body, u, avisos) {
  if (!esSupervision_(u)) return { ok: false, error: 'sin_permiso' };
  const filas = Array.isArray(body.leads) ? body.leads : [];
  if (!filas.length) return { ok: false, error: 'sin_filas' };
  if (filas.length > IMPORTAR_MAX) return { ok: false, error: 'demasiadas_filas', max: IMPORTAR_MAX };
  const personal = personalLimpio_().filter(p => !fueraDeVentas_(p.rol) && String(p.estado) === 'Activo');
  const puedeVer = visibilidad_(u, personal), validos = {};
  personal.forEach(p => { if (puedeVer(p.nombre)) validos[p.nombre] = true; });
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(body.fecha_asignacion || '')) ? String(body.fecha_asignacion) : hoyP_();
  const hora = /^\d{1,2}:\d{2}$/.test(String(body.hora_limite || '')) ? String(body.hora_limite).padStart(5, '0') : '';
  const sh = obtenerHoja_(HOJAS.leads), headers = asegurarColumnas_(sh, COLUMNAS[HOJAS.leads]);
  const existentes = {};
  leerHoja_(HOJAS.leads).forEach(l => { const k = telClave_(l.telefono); if (k && !existentes[k]) existentes[k] = l; });
  const nuevas = [], creados = [], duplicados = [], errores = [], porAsesor = {}, base = Date.now();
  filas.forEach((f, i) => {
    const fila = f && f.fila != null ? f.fila : i + 1;
    const cliente = txtP_(f && f.cliente).slice(0, 80), tel = txtP_(f && f.telefono).replace(/[^\d+ ()-]/g, '').trim().slice(0, 25), k = telClave_(tel);
    const asesor = txtP_(f && f.asignado_a);
    if (!cliente) return errores.push({ fila, motivo: 'falta_nombre' });
    if (!k) return errores.push({ fila, cliente, motivo: 'falta_telefono' });
    if (!validos[asesor]) return errores.push({ fila, cliente, motivo: 'asesor_invalido', asesor });
    if (existentes[k]) return duplicados.push({ fila, cliente, telefono: tel, ya: existentes[k].cliente || '', de: existentes[k].asignado_a || '' });
    const lead = { id: String(base + nuevas.length), cliente, telefono: tel, interes: txtP_(f.interes).slice(0, 60), origen: txtP_(f.origen).slice(0, 40) || 'Base Excel',
      asignado_a: asesor, fecha_asignacion: fecha, hora_limite: hora, estado: 'pendiente', resultado: '', hora_contacto: '', notas: txtP_(f.notas).slice(0, 500) };
    existentes[k] = lead; // dos filas con el mismo teléfono en el mismo Excel: entra la primera
    nuevas.push(headers.map(h => valorParaCelda_(h, h === 'actualizado' ? new Date() : lead[h])));
    creados.push(lead.id);
    (porAsesor[asesor] = porAsesor[asesor] || []).push(lead);
  });
  if (nuevas.length) sh.getRange(sh.getLastRow() + 1, 1, nuevas.length, headers.length).setValues(filasSeguras_(nuevas));
  if (body.avisar !== false) Object.keys(porAsesor).forEach(a => { if (a !== u.nombre) avisos.push(() => avisarLeadsImportados_(a, porAsesor[a], u, fecha, hora)); });
  return { ok: true, creados: creados.length, ids: creados, duplicados, errores, por_asesor: Object.keys(porAsesor).map(a => ({ asesor: a, cantidad: porAsesor[a].length })) };
}
function avisarLeadsImportados_(asesor, lista, quien, fecha, hora) {
  const origenes = Array.from(new Set(lista.map(l => l.origen))).join(', ');
  const muestra = lista.slice(0, 5).map(l => '• ' + esc_(l.cliente) + (l.interes ? ' · ' + esc_(l.interes) : '')).join('\n');
  const html = `📥 <b>Te asignaron ${lista.length} lead${lista.length === 1 ? '' : 's'} nuevo${lista.length === 1 ? '' : 's'}</b>\n🗂 ${esc_(origenes)}` +
    (hora ? `\n⏰ Contactar antes de: <b>${esc_(hora)} · ${esc_(fechaCorta_(fecha))}</b>` : '') + `\n\n${muestra}` + (lista.length > 5 ? `\n… y ${lista.length - 5} más` : '') +
    `\n\n<i>Asignados por ${esc_(quien.nombre)}</i>`;
  enviarA_([asesor], html, HUB_URL + 'crm.html?tab=leads', 'Abrir mis leads');
}

function avisarVenta_(v) {
  const plan = v.codigo_plan ? leerPrecios_().filter(p => String(p.codigo).toUpperCase() === String(v.codigo_plan).trim().toUpperCase())[0] : null;
  const monto = plan && plan.cuota ? '\n💰 Cuota <b>' + esc_(moneda_(plan.cuota)) + '</b> · plan ' + esc_(plan.codigo) : (v.monto !== '' && v.monto != null ? '\n💰 <b>' + esc_(moneda_(v.monto)) + '</b>' : '');
  const html = `🎉 <b>¡Venta cerrada!</b>\n\n👤 ${esc_(v.asesor)}\n🤝 ${esc_(v.cliente)} · ${esc_(v.vehiculo)}` + monto +
    (v.nro_contrato ? `\n📄 Contrato ${esc_(String(v.nro_contrato).replace(/^'/, ''))}` : '');
  enviarA_(supervisoresDe_(v.asesor), html, HUB_URL + 'crm.html?tab=dashboard', 'Ver métricas');
}

function revisarLeadsVencidos_() {
  const sheet = obtenerHoja_(HOJAS.leads);
  const headers = asegurarColumnas_(sheet, COLUMNAS[HOJAS.leads]);
  const data = sheet.getDataRange().getValues();
  const tz = Session.getScriptTimeZone(), ahora = new Date();
  const c = (h) => headers.indexOf(h);
  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    if (String(row[c('estado')]) !== 'pendiente' || row[c('aviso_vencido')] || !row[c('hora_limite')]) continue; // sin hora límite = lead propio
    const limite = fechaHora_(row[c('fecha_asignacion')], row[c('hora_limite')], tz);
    if (!limite || limite > ahora) continue;
    const lead = {}; headers.forEach((h, i) => lead[h] = normalizar_(row[i], tz, h));
    const atraso = Math.round((ahora - limite) / 60000);
    const txtAtraso = atraso < 60 ? `${atraso} min` : `${Math.floor(atraso / 60)} h ${atraso % 60} min`;
    const base = `⚠️ <b>Lead vencido sin contactar</b>\n\n<b>${esc_(lead.cliente)}</b> · ${esc_(lead.interes)}\n📞 ${esc_(lead.telefono)}\n⏰ Venció hace ${txtAtraso}`;
    enviarA_([lead.asignado_a], base + '\n\nContactalo cuanto antes 💪', HUB_URL + 'crm.html?tab=leads&ver=vencidos', 'Ver vencidos');
    enviarA_(supervisoresDe_(lead.asignado_a), base + `\n👤 Asignado a <b>${esc_(lead.asignado_a)}</b>`, HUB_URL + 'crm.html?tab=leads&ver=vencidos', 'Ver vencidos');
    sheet.getRange(r + 1, c('aviso_vencido') + 1).setValue(new Date());
  }
}

/**
 * Leads «En seguimiento» con más de DIAS_SEGUIMIENTO días desde que se asignaron:
 *  - sin observaciones → pasan solos a «descartado» (sin preguntar);
 *  - con observaciones → se le pregunta al asesor por Telegram cómo está el seguimiento. Si no hay
 *    movimiento, lo pasa él a descartado en el momento. Si el lead sigue sin tocarse, se repite la consulta cada DIAS_RECORDATORIO_SEGUIMIENTO días.
 */
function revisarSeguimientosViejos_() {
  const sheet = obtenerHoja_(HOJAS.leads);
  const headers = asegurarColumnas_(sheet, COLUMNAS[HOJAS.leads]);
  const data = sheet.getDataRange().getValues();
  const tz = Session.getScriptTimeZone(), ahora = new Date(), DIA = 86400000;
  const c = (h) => headers.indexOf(h);
  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    if (String(row[c('estado')]) !== 'en_seguimiento') continue;
    const desde = fechaHora_(row[c('fecha_asignacion')], '00:00', tz);
    if (!desde || (ahora - desde) <= DIAS_SEGUIMIENTO * DIA) continue;
    const notas = String(row[c('notas')] == null ? '' : row[c('notas')]).trim();
    if (!notas) {
      sheet.getRange(r + 1, c('estado') + 1).setValue('descartado');
      sheet.getRange(r + 1, c('actualizado') + 1).setValue(ahora);
      continue;
    }
    const aviso = row[c('aviso_seguimiento')] ? new Date(row[c('aviso_seguimiento')]) : null;
    const act = row[c('actualizado')] ? new Date(row[c('actualizado')]) : null;
    const sinMovimiento = !act || !aviso || act <= aviso;          // nadie lo tocó desde el último aviso
    if (aviso && (!sinMovimiento || (ahora - aviso) < DIAS_RECORDATORIO_SEGUIMIENTO * DIA)) continue;
    const lead = {}; headers.forEach((h, i) => lead[h] = normalizar_(row[i], tz, h));
    const dias = Math.floor((ahora - desde) / DIA);
    const html = `🔎 <b>¿Cómo sigue este lead?</b>\n\n<b>${esc_(lead.cliente)}</b> · ${esc_(lead.interes)}\n📞 ${esc_(lead.telefono)}\n📅 En seguimiento hace ${dias} días\n📝 ${esc_(notas.slice(0, 300))}` +
      `\n\nConfirmá en qué estado está. Si no tiene ningún movimiento, pasalo a <b>Descartado</b> ahora mismo.`;
    if (enviarA_([lead.asignado_a], html, HUB_URL + 'crm.html?tab=leads', 'Abrir mis leads') > 0)
      sheet.getRange(r + 1, c('aviso_seguimiento') + 1).setValue(ahora);
  }
}

/** Ventas marcadas sin monto: pasado el tiempo de gracia se avisan igual. */
function revisarVentasSinAviso_() {
  const sheet = obtenerHoja_(HOJAS.agenda);
  const headers = asegurarColumnas_(sheet, COLUMNAS[HOJAS.agenda]);
  const data = sheet.getDataRange().getValues();
  const tz = Session.getScriptTimeZone(), c = (h) => headers.indexOf(h);
  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    if (String(row[c('resultado')]) !== 'venta' || row[c('aviso_venta')]) continue;
    const act = row[c('actualizado')];
    if (!(act instanceof Date)) { sheet.getRange(r + 1, c('aviso_venta') + 1).setValue(new Date()); continue; } // ventas viejas: no avisar
    if (Date.now() - act.getTime() < MINUTOS_GRACIA_VENTA * 60000) continue;
    const v = {}; headers.forEach((h, i) => v[h] = normalizar_(row[i], tz, h));
    avisarVenta_(v);
    sheet.getRange(r + 1, c('aviso_venta') + 1).setValue(new Date());
  }
}

// =====================================================================
//  WIDGET DEL LAUNCHER — GET ?action=widget&key=<LAUNCHER_KEY>
// =====================================================================
function resumenWidget_(usuario) {
  const tz = Session.getScriptTimeZone(), ahora = new Date();
  const hoy = Utilities.formatDate(ahora, tz, 'yyyy-MM-dd'), mes = hoy.slice(0, 7);
  const personal = leerHoja_(HOJAS.personal).map(limpiarPersona_);
  const ver = usuario ? visibilidad_(usuario, personal) : () => true;
  const agenda = leerHoja_(HOJAS.agenda).filter(a => ver(a.asesor));
  const leads = leerHoja_(HOJAS.leads).filter(l => ver(l.asignado_a));
  const dia = (v) => String(v || '').replace(/^'/, '').split('T')[0];
  const hora = (v) => String(v || '').replace(/^'/, '').slice(0, 5);

  const entrevistasHoy = agenda.filter(a => dia(a.fecha) === hoy && a.estado !== 'cancelado')
    .sort((a, b) => hora(a.hora).localeCompare(hora(b.hora)));
  const proxima = entrevistasHoy.find(a => a.estado === 'pendiente' && hora(a.hora) >= Utilities.formatDate(ahora, tz, 'HH:mm'));
  const leadsHoy = leads.filter(l => dia(l.fecha_asignacion) === hoy || (l.estado === 'pendiente' && dia(l.fecha_asignacion) < hoy));
  const vencidos = leads.filter(l => {
    if (l.estado !== 'pendiente' || !hora(l.hora_limite).trim()) return false; // sin hora límite = lead propio, igual que en el CRM
    const lim = fechaHora_(l.fecha_asignacion, l.hora_limite, tz);
    return lim && lim < ahora;
  }).map(l => {
    const lim = fechaHora_(l.fecha_asignacion, l.hora_limite, tz);
    return { id: String(l.id), cliente: l.cliente, asignado_a: l.asignado_a, interes: l.interes, telefono: l.telefono,
             vencio: hora(l.hora_limite) + ' ' + fechaCorta_(l.fecha_asignacion), minutos_atraso: Math.round((ahora - lim) / 60000) };
  }).sort((a, b) => b.minutos_atraso - a.minutos_atraso);

  // Misma cuenta que «factVenta» en crm.html: anticipo del plan; sin plan conocido, el monto cargado a mano
  const cuotas = {};
  leerPrecios_().forEach(p => { const k = p.codigo.trim().toUpperCase(); if (!(k in cuotas)) cuotas[k] = p.cuota; });
  const factVenta = (v) => cuotas[String(v.codigo_plan || '').trim().toUpperCase()] || montoPrecio_(v.monto) || 0;

  const ventasMes = agenda.filter(a => a.resultado === 'venta' && a.estado !== 'cancelado' && dia(a.fecha).startsWith(mes));
  const ventasRecientes = agenda.filter(a => a.resultado === 'venta' && a.aviso_venta)
    .map(a => ({ id: String(a.id), cliente: a.cliente, asesor: a.asesor, vehiculo: a.vehiculo, monto: factVenta(a), cuando: a.aviso_venta }))
    .filter(v => ahora - new Date(v.cuando) < 48 * 3600000)
    .sort((a, b) => String(b.cuando).localeCompare(String(a.cuando)));

  return {
    ok: true,
    generado: ahora.toISOString(),
    resumen: {
      entrevistas_hoy: entrevistasHoy.length,
      leads_hoy: leadsHoy.length,
      leads_vencidos: vencidos.length,
      ventas_mes: ventasMes.length,
      facturacion_mes: ventasMes.reduce((s, v) => s + factVenta(v), 0)
    },
    proxima_entrevista: proxima ? { cliente: proxima.cliente, hora: hora(proxima.hora), asesor: proxima.asesor, vehiculo: proxima.vehiculo } : null,
    entrevistas_hoy: entrevistasHoy.map(a => ({ id: String(a.id), cliente: a.cliente, hora: hora(a.hora), asesor: a.asesor, estado: a.estado })),
    leads_vencidos: vencidos,
    ventas_recientes: ventasRecientes,          // últimas 48 h: el widget puede mostrar un pop-up si aparece un id nuevo
    links: {
      hub: HUB_URL,
      agenda: HUB_URL + 'crm.html?tab=agenda',
      leads: HUB_URL + 'crm.html?tab=leads',
      leads_vencidos: HUB_URL + 'crm.html?tab=leads&ver=vencidos',
      metricas: HUB_URL + 'crm.html?tab=dashboard'
    }
  };
}

// ── Utilidades de avisos ─────────────────────────────────────────
function tg_(metodo, payload) {
  const token = PropertiesService.getScriptProperties().getProperty('TELEGRAM_TOKEN');
  if (!token) return null;
  const res = UrlFetchApp.fetch(`https://api.telegram.org/bot${token}/${metodo}`, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true
  });
  try { return JSON.parse(res.getContentText()); } catch (e) { return null; }
}

function fechaHora_(fecha, hora, tz) {
  let f = fecha, h = hora;
  if (f instanceof Date) f = Utilities.formatDate(f, tz, 'yyyy-MM-dd');
  if (h instanceof Date) h = Utilities.formatDate(h, tz, 'HH:mm');
  f = String(f || '').replace(/^'/, '').split('T')[0];
  h = String(h || '23:59').replace(/^'/, '').slice(0, 5) || '23:59';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || !/^\d{1,2}:\d{2}$/.test(h)) return null;
  try { return Utilities.parseDate(f + ' ' + h, tz, 'yyyy-MM-dd HH:mm'); } catch (e) { return null; }
}
function fechaCorta_(v) { const s = String(v || '').replace(/^'/, '').split('T')[0].split('-'); return s.length === 3 ? `${s[2]}/${s[1]}` : String(v || ''); }
function moneda_(n) { return '$ ' + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function esc_(v) { return String(v == null ? '' : v).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }


// =====================================================================
//  CONTRATOS — control nominal de contratos (números y estados)
//  No guarda archivos. Responde a: ¿cuáles están en la calle, cuáles en gerencia,
//  cuáles completos, cargados o rendidos, y quién los tiene?
//  Flujo: Gerente Comercial carga los números → los asigna a Jefes de Ventas →
//  ellos los asignan a vendedores y referentes → el vendedor marca Completo y Cargado →
//  el jefe marca Recibido y solo gerencia marca Rendido (con el pago del sellado). Todo queda en la hoja ContratosLog.
// =====================================================================
const HOJA_CONTRATOS = 'Contratos';
const HOJA_CONTRATOS_LOG = 'ContratosLog';
const COL_CONTRATOS = ['id', 'numero', 'estado', 'responsable', 'fecha_asignacion', 'asignado_por', 'cliente', 'fecha_estado', 'sellado_monto', 'sellado_forma', 'sellado_ref', 'notas', 'actualizado', 'plan_codigo', 'plan_cuota', 'sellado_debido'];
const COL_CONTRATOS_LOG = ['fecha', 'contrato', 'usuario', 'accion', 'detalle'];
const HOJA_PRECIOS = 'Precios';
const COL_PRECIOS = ['codigo', 'vehiculo', 'apertura', 'cuota', 'sellado', 'pago_1_y_2', 'actualizado'];
const ESTADO_ENVIADO = 'Enviado a casa central'; // último paso: gerencia ya mandó el contrato rendido a casa central
const ESTADOS_CONTRATO = ['Disponible', 'Vacío', 'Completo', 'Cargado', 'Recibido', 'Rendido', ESTADO_ENVIADO, 'Anulado'];
const FORMAS_SELLADO = ['Transferencia', 'Contado'];
const MAX_CONTRATOS_LOTE = 2000;

// ── Entrenador de objeciones ──────────────────────────────────────
const HOJA_ENTRENO = 'Entrenamiento';
const COL_ENTRENO = ['id', 'fecha', 'asesor', 'evaluador', 'modo', 'objecion', 'puntaje', 'maximo', 'detalle'];
const ENTRENO_DIAS = 90;
function despacharEntreno_(body, u) {
  if (esControl_(u) || esPersonal_(u) || esRRHH_(u)) return { ok: false, error: 'sin_permiso' };
  const personal = personalLimpio_().filter(p => !fueraDeVentas_(p.rol) && String(p.estado) === 'Activo');
  const ve = visibilidad_(u, personal);
  if (body.action === 'entreno_datos') {
    if (!esSupervision_(u) && !esSupervisor_(u)) return { ok: false, error: 'sin_permiso' };
    const desde = Utilities.formatDate(new Date(Date.now() - ENTRENO_DIAS * 864e5), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    const regs = leerP_(hojaContratos_(HOJA_ENTRENO, COL_ENTRENO), COL_ENTRENO) // leerP_ ya devuelve la fecha como «yyyy-MM-dd»
      .filter(r => ve(String(r.asesor)) && String(r.fecha) >= desde)
      .map(r => ({ fecha: String(r.fecha), asesor: r.asesor, evaluador: r.evaluador, modo: r.modo, objecion: r.objecion, puntaje: Number(r.puntaje) || 0, maximo: Number(r.maximo) || 1, detalle: r.detalle }));
    const gente = personal.filter(p => ve(p.nombre) && ['Supervisor', 'Director Comercial General'].indexOf(p.rol) < 0).map(p => ({ nombre: p.nombre, rol: p.rol }));
    return { ok: true, registros: regs, personal: gente };
  }
  if (body.action === 'entreno_guardar') {
    const lista = (Array.isArray(body.registros) ? body.registros : [body]).slice(0, 50), filas = [], ahora = new Date();
    let n = 0;
    lista.forEach(r => {
      const modo = r && r.modo === 'vivo' ? 'vivo' : 'duelo';
      // Practicar: siempre a nombre de quien practica. En vivo: lo evalúa un jefe sobre alguien de su equipo.
      const asesor = modo === 'vivo' && esSupervision_(u) && r.asesor ? String(r.asesor) : u.nombre;
      if (!ve(asesor)) return;
      const max = Math.max(1, Math.min(30, Number(r.maximo) || 1)), pts = Math.max(0, Math.min(max, Number(r.puntaje) || 0));
      const cuando = r.cuando ? new Date(r.cuando) : ahora;
      const fecha = isNaN(cuando) || cuando > ahora ? ahora : cuando;
      filas.push([Utilities.getUuid(), fecha, asesor, modo === 'vivo' ? u.nombre : '', modo, String(r.objecion || '').slice(0, 40), pts, max, String(r.detalle || '').slice(0, 60)]);
      n++;
    });
    if (filas.length) {
      const lk = LockService.getScriptLock(); lk.waitLock(20000);
      try { const sh = hojaContratos_(HOJA_ENTRENO, COL_ENTRENO), h = asegurarColumnas_(sh, COL_ENTRENO);
        const orden = filas.map(f => h.map(c => { const k = COL_ENTRENO.indexOf(c); return k > -1 ? f[k] : ''; }));
        sh.getRange(sh.getLastRow() + 1, 1, orden.length, h.length).setValues(filasSeguras_(orden)); } finally { lk.releaseLock(); }
    }
    return { ok: true, guardados: n };
  }
  return { ok: false, error: 'accion_invalida' };
}

function hojaContratos_(nombre, cols) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(nombre);
  if (!sh) { sh = ss.insertSheet(nombre); sh.getRange(1, 1, 1, cols.length).setValues([cols]); sh.setFrozenRows(1); }
  asegurarColumnas_(sh, cols);
  return sh;
}
function esGerente_(u) { return u.rol === 'Gerente Comercial'; }
function esControl_(u) { return u.rol === ROL_CONTROL; }
function esSupervisor_(u) { return u.rol === ROL_SUPERVISOR || u.rol === ROL_DIRECTOR; } // observadores: solo lectura
function esDirector_(u) { return u.rol === ROL_DIRECTOR; }

// ── Pactador (v2.38) ──────────────────────────────────────────────
function esPactador_(u) { return !!u && u.rol === ROL_PACTADOR; }
function accionPactadorOk_(body) {
  const a = String(body.action || ''), tabla = body.tabla || HOJAS.agenda;
  if (ACCIONES_PACTADOR.indexOf(a) > -1) return true;
  if (tabla === HOJAS.leads) return ['add', 'update', 'delete'].indexOf(a) > -1;
  return tabla === HOJAS.agenda && a === 'add'; // solo crear la entrevista pactada; después la maneja el vendedor
}
// Entrevista activa de un lead (la misma regla que usa el CRM para bloquear el lead)
function entrevistaActivaDeLead_(leadId) {
  return leerHoja_(HOJAS.agenda).find(a => String(a.lead_id || '') === String(leadId) && a.estado !== 'cancelado' && ['seguimiento', 'descartado'].indexOf(String(a.resultado)) < 0) || null;
}
/** Revisa y completa la entrevista que agenda un Pactador. Modifica «datos» (quién la pactó, teléfono, estado inicial). */
function validarPactada_(datos, u) {
  const lead = leerHoja_(HOJAS.leads).find(l => String(l.id) === String(datos.lead_id || ''));
  if (!lead || !datos.lead_id || String(lead.asignado_a) !== String(u.nombre)) return { ok: false, error: 'sin_permiso' };
  const destino = personalLimpio_().find(p => String(p.nombre) === String(datos.asesor || ''));
  if (!destino || String(destino.estado) !== 'Activo' || ROLES_RECIBEN_PACTADAS.indexOf(destino.rol) < 0) return { ok: false, error: 'asesor_invalido' };
  if (entrevistaActivaDeLead_(lead.id)) return { ok: false, error: 'ya_pactada' };
  Object.assign(datos, { pactado_por: u.nombre, telefono: String(lead.telefono || '').replace(/^'/, ''), estado: 'pendiente', resultado: '',
    nro_contrato: '', monto: '', codigo_plan: '', aviso_venta: '', legajo_url: '' });
  return { ok: true };
}
function avisarEntrevistaPactada_(a, quien) {
  const lugar = a.lugar === 'Domicilio' ? 'Domicilio' + (a.domicilio ? ' · ' + a.domicilio : '') : a.lugar === 'Virtual' ? 'Virtual' : 'En agencia';
  const html = `📅 <b>Te pactaron una entrevista</b>\n\n<b>${esc_(a.cliente)}</b>\n🗓 ${esc_(fechaCorta_(a.fecha))} · ${esc_(String(a.hora || '').replace(/^'/, ''))} hs\n📍 ${esc_(lugar)}` +
    (a.vehiculo ? `\n🚗 ${esc_(a.vehiculo)}` : '') + (a.telefono ? `\n📞 ${esc_(a.telefono)}` : '') + (a.notas ? `\n📝 ${esc_(a.notas)}` : '') +
    `\n\n<i>Pactada por ${esc_(quien.nombre)}</i>`;
  enviarA_([a.asesor], html, HUB_URL + 'crm.html?tab=agenda', 'Abrir mi agenda');
}
// Lo que recibe el Pactador: sus leads, de la agenda solo lo justo para saber qué lead ya tiene entrevista,
// y del personal solo a quién le puede pactar (sin teléfonos ni nada más).
function armarDatosPactador_(u) {
  const leads = leerHoja_(HOJAS.leads).filter(l => String(l.asignado_a) === String(u.nombre));
  const ids = new Set(leads.map(l => String(l.id)));
  const agenda = leerHoja_(HOJAS.agenda).filter(a => a.lead_id && ids.has(String(a.lead_id)))
    .map(a => ({ id: a.id, lead_id: a.lead_id, cliente: a.cliente, fecha: a.fecha, hora: a.hora, asesor: a.asesor, estado: a.estado, resultado: a.resultado, pactado_por: a.pactado_por }));
  const personal = personalLimpio_().filter(p => String(p.estado) === 'Activo' && (p.nombre === u.nombre || ROLES_RECIBEN_PACTADAS.indexOf(p.rol) > -1))
    .map(p => ({ nombre: p.nombre, rol: p.rol, estado: p.estado, reporta_a: p.reporta_a }));
  const out = { ok: true, agenda, leads, personal: personal.map(fichaPersona_), flota: leerHoja_(HOJAS.flota), usuario: fichaPersona_(u), servidor: new Date().toISOString(), solicitudes: [], metas: [], padrinos_saludar: 0 };
  try { out.plantillas = JSON.parse(PropertiesService.getScriptProperties().getProperty('PLANTILLAS') || 'null'); } catch (e) { out.plantillas = null; }
  if (EXP_TOKEN_ && EXP_TOKEN_ - Date.now() < RENOVAR_TOKEN_DIAS * 86400000) out.token_nuevo = firmarToken_(u.nombre, Date.now() + DIAS_TOKEN * 86400000, SELLO_TOKEN_);
  return out;
}
function veTodoContratos_(u) { return esGerente_(u) || esControl_(u) || esSupervisor_(u); }
// Personas a las que este usuario puede asignar o ver: él mismo y quienes le reportan (gerente: todos los activos)
function ambitoContratos_(u, personal) {
  if (veTodoContratos_(u)) return personal.filter(p => String(p.estado) === 'Activo' && !fueraDeVentas_(p.rol)).map(p => String(p.nombre));
  return [String(u.nombre)].concat(personal.filter(p => String(p.reporta_a) === String(u.nombre) && String(p.estado) === 'Activo').map(p => String(p.nombre)));
}
function nuevoIdContrato_() { return 'C' + Utilities.getUuid().replace(/-/g, '').slice(0, 10); }
function limpiarNumero_(v) { return String(v == null ? '' : v).replace(/^'/, '').trim().replace(/\s+/g, '').slice(0, 20); }
function hoyContrato_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'); }

// Convierte "1001-1050, 1062 1063" en una lista de números. Los rangos solo valen si son numéricos y no pasan del tope.
function expandirNumeros_(texto) {
  const out = [], vistos = {}; let problemas = [];
  String(texto || '').split(/[\s,;\n]+/).forEach(tk => {
    tk = limpiarNumero_(tk); if (!tk) return;
    const m = tk.match(/^(\d+)-(\d+)$/);
    if (m && Number(m[2]) >= Number(m[1])) {
      const a = Number(m[1]), b = Number(m[2]), ancho = m[1].length;
      if (b - a >= MAX_CONTRATOS_LOTE) { problemas.push(tk + ' (rango demasiado grande)'); return; }
      for (let n = a; n <= b; n++) { const s = String(n).padStart(ancho, '0'); if (!vistos[s]) { vistos[s] = 1; out.push(s); } }
      return;
    }
    if (!/^\d{1,15}$/.test(tk)) { problemas.push(tk + ' (el número de contrato tiene solo cifras)'); return; }
    if (!vistos[tk]) { vistos[tk] = 1; out.push(tk); }
  });
  return { numeros: out, problemas: problemas };
}

function leerContratos_() { return leerHoja_(HOJA_CONTRATOS).map(r => { r.numero = limpiarNumero_(r.numero); return r; }); }
function registrarLogContratos_(lista) {
  if (!lista.length) return;
  const sh = hojaContratos_(HOJA_CONTRATOS_LOG, COL_CONTRATOS_LOG);
  const ahora = new Date();
  sh.getRange(sh.getLastRow() + 1, 1, lista.length, COL_CONTRATOS_LOG.length).setValues(filasSeguras_(lista.map(l => [ahora, "'" + l.contrato, l.usuario, l.accion, l.detalle || ''])));
}
function celdaContrato_(h, v) {
  if (v === undefined || v === null) return '';
  if (v instanceof Date || typeof v === 'number') return v;
  let s = String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  if (['numero', 'fecha_asignacion', 'fecha_estado', 'sellado_ref'].indexOf(h) > -1 && s !== '' && s[0] !== "'") s = "'" + s;
  return s;
}

function despacharContratos_(body, u) {
  const a = body.action;
  if (a === 'contratos_datos') return contratosDatos_(u);
  if (a === 'contratos_precios') return { ok: true, precios: leerPrecios_() };
  if (a === 'contratos_verificar') return contratosVerificar_(body, u);
  if (esControl_(u) || esSupervisor_(u)) return { ok: false, error: 'sin_permiso' }; // solo lectura
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    if (a === 'contratos_cargar') return contratosCargar_(body, u);
    if (a === 'contratos_asignar') return contratosAsignar_(body, u);
    if (a === 'contratos_estado') return contratosEstado_(body, u);
    if (a === 'contratos_importar') return contratosImportar_(body, u);
    if (a === 'contratos_vincular') return contratosVincular_(body, u);
    if (a === 'contratos_precios_cargar') return contratosPreciosCargar_(body, u);
    if (a === 'contratos_eliminar') return contratosEliminar_(body, u);
    if (a === 'contratos_sellado_revisar') return contratosSelladoRevisar_(body, u);
    return { ok: false, error: 'accion_invalida' };
  } finally { lock.releaseLock(); }
}

function contratosDatos_(u) {
  const personal = personalLimpio_(), ambito = ambitoContratos_(u, personal);
  const todos = leerContratos_();
  const visibles = veTodoContratos_(u) ? todos : todos.filter(c => ambito.indexOf(String(c.responsable)) > -1);
  const gente = personal.filter(p => String(p.estado) === 'Activo').map(p => ({ nombre: p.nombre, rol: p.rol, reporta_a: p.reporta_a }));
  return { ok: true, usuario: { nombre: u.nombre, rol: u.rol }, contratos: visibles, personal: gente, ambito: ambito, estados: ESTADOS_CONTRATO, precios: leerPrecios_(), servidor: new Date().toISOString() };
}

// Gerencia carga los números disponibles (en gerencia, todavía sin repartir).
function contratosCargar_(body, u) {
  if (!esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  const ex = expandirNumeros_(body.numeros);
  if (!ex.numeros.length) return { ok: false, error: 'sin_numeros', problemas: ex.problemas };
  if (ex.numeros.length > MAX_CONTRATOS_LOTE) return { ok: false, error: 'demasiados' };
  const sh = hojaContratos_(HOJA_CONTRATOS, COL_CONTRATOS), h = asegurarColumnas_(sh, COL_CONTRATOS);
  const existentes = {}; leerContratos_().forEach(c => { existentes[c.numero] = 1; });
  const nuevos = ex.numeros.filter(n => !existentes[n]), repetidos = ex.numeros.filter(n => existentes[n]);
  const ahora = new Date(), hoy = hoyContrato_();
  if (nuevos.length) {
    const filas = nuevos.map((n, i) => h.map(col => celdaContrato_(col, ({ id: nuevoIdContrato_(), numero: n, estado: 'Disponible', responsable: '', fecha_estado: hoy, actualizado: ahora })[col])));
    sh.getRange(sh.getLastRow() + 1, 1, filas.length, h.length).setValues(filasSeguras_(filas));
    registrarLogContratos_(nuevos.map(n => ({ contrato: n, usuario: u.nombre, accion: 'cargado', detalle: 'Disponible en gerencia' })));
  }
  return { ok: true, cargados: nuevos.length, repetidos: repetidos, problemas: ex.problemas };
}

// Aplica cambios a filas existentes (por id) y registra el log.
function actualizarContratos_(cambios, u, accion, detalleFn) {
  const sh = hojaContratos_(HOJA_CONTRATOS, COL_CONTRATOS), h = asegurarColumnas_(sh, COL_CONTRATOS);
  const datos = sh.getDataRange().getValues(), iId = h.indexOf('id'), logs = [];
  const pos = {}; for (let i = 1; i < datos.length; i++) pos[String(datos[i][iId])] = i;
  cambios.forEach(cb => {
    const i = pos[cb.id]; if (i === undefined) return;
    const fila = datos[i];
    Object.keys(cb.campos).forEach(k => { const j = h.indexOf(k); if (j > -1) fila[j] = celdaContrato_(k, cb.campos[k]); });
    fila[h.indexOf('actualizado')] = new Date();
    sh.getRange(i + 1, 1, 1, h.length).setValues(filasSeguras_([fila]));
    logs.push({ contrato: cb.numero, usuario: u.nombre, accion: accion, detalle: detalleFn(cb) });
  });
  registrarLogContratos_(logs);
}

// Asignar (o reasignar / devolver a gerencia). Gerencia: a cualquiera. Jefe o referente: a sí mismo o a quien le reporta.
function contratosAsignar_(body, u) {
  if (SUPERVISION_CONTRATOS_.indexOf(u.rol) < 0) return { ok: false, error: 'sin_permiso' };
  const personal = personalLimpio_(), ambito = ambitoContratos_(u, personal);
  const dest = String(body.responsable || '').trim();
  const devolver = dest === '';
  if (!devolver && ambito.indexOf(dest) < 0) return { ok: false, error: 'destino_fuera_de_alcance' };
  const ids = (body.ids || []).map(String), todos = leerContratos_(), mapa = {}; todos.forEach(c => { mapa[String(c.id)] = c; });
  const cambios = [], omitidos = [], hoy = hoyContrato_();
  ids.forEach(id => {
    const c = mapa[id]; if (!c) { omitidos.push({ id: id, motivo: 'no_existe' }); return; }
    const mio = esGerente_(u) || ambito.indexOf(String(c.responsable)) > -1;
    if (!mio) { omitidos.push({ numero: c.numero, motivo: 'no_es_de_su_equipo' }); return; }
    if (['Disponible', 'Vacío'].indexOf(String(c.estado)) < 0) { omitidos.push({ numero: c.numero, motivo: 'ya_en_proceso' }); return; }
    if (devolver) cambios.push({ id: id, numero: c.numero, campos: { estado: 'Disponible', responsable: '', fecha_asignacion: '', asignado_por: '', fecha_estado: hoy }, desde: c.responsable });
    else cambios.push({ id: id, numero: c.numero, campos: { estado: 'Vacío', responsable: dest, fecha_asignacion: hoy, asignado_por: u.nombre, fecha_estado: hoy }, desde: c.responsable });
  });
  if (devolver && !esGerente_(u)) { /* un jefe puede devolver a gerencia lo suyo */ }
  actualizarContratos_(cambios, u, devolver ? 'devuelto' : 'asignado', cb => devolver ? ('Vuelve a gerencia (tenía ' + (cb.desde || 'gerencia') + ')') : ((cb.desde ? cb.desde + ' → ' : '') + dest));
  return { ok: true, cambiados: cambios.length, omitidos: omitidos };
}

const SUPERVISION_CONTRATOS_ = ['Gerente Comercial', 'Jefe de Ventas', 'Referente'];
const SIGUIENTE_CONTRATO_ = { 'Vacío': 'Completo', 'Completo': 'Cargado', 'Cargado': 'Recibido', 'Recibido': 'Rendido', 'Rendido': ESTADO_ENVIADO };

// Cambio de estado. El responsable avanza Vacío → Completo → Cargado. Rendido, retrocesos y anulación son de supervisión
// (Rendido pide el sellado: forma y referencia). Anulado solo gerencia.
function contratosEstado_(body, u) {
  const nuevo = String(body.estado || '');
  if (ESTADOS_CONTRATO.indexOf(nuevo) < 0 || nuevo === 'Disponible') return { ok: false, error: 'estado_invalido' };
  const personal = personalLimpio_(), ambito = ambitoContratos_(u, personal), supervisa = SUPERVISION_CONTRATOS_.indexOf(u.rol) > -1;
  const ids = (body.ids || []).map(String), todos = leerContratos_(), mapa = {}; todos.forEach(c => { mapa[String(c.id)] = c; });
  const s = body.sellado || {};
  // Volver de «Enviado a casa central» a Rendido (corrección de gerencia): conserva el sellado ya cargado
  const desdeEnviado = nuevo === 'Rendido' && ids.length > 0 && ids.every(id => mapa[id] && String(mapa[id].estado) === ESTADO_ENVIADO);
  if (nuevo === 'Rendido' && !desdeEnviado) {
    if (!esGerente_(u)) return { ok: false, error: 'sin_permiso' };
    if (FORMAS_SELLADO.indexOf(String(s.forma)) < 0) return { ok: false, error: 'falta_forma_sellado' };
    if (String(s.referencia || '').trim().length < 3) return { ok: false, error: 'falta_referencia_sellado' };
  }
  if (nuevo === 'Rendido' && desdeEnviado && !esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  if ((nuevo === 'Anulado' || nuevo === ESTADO_ENVIADO) && !esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  if (nuevo === 'Recibido' && !supervisa) return { ok: false, error: 'sin_permiso' };
  const cambios = [], omitidos = [], hoy = hoyContrato_();
  ids.forEach(id => {
    const c = mapa[id]; if (!c) { omitidos.push({ id: id, motivo: 'no_existe' }); return; }
    const mio = String(c.responsable) === String(u.nombre), delEquipo = ambito.indexOf(String(c.responsable)) > -1;
    if (!(esGerente_(u) || (supervisa && delEquipo) || mio)) { omitidos.push({ numero: c.numero, motivo: 'no_es_suyo' }); return; }
    const actual = String(c.estado);
    if (actual === 'Rendido' && !esGerente_(u)) { omitidos.push({ numero: c.numero, motivo: 'ya_rendido' }); return; }
    if (actual === ESTADO_ENVIADO && !esGerente_(u)) { omitidos.push({ numero: c.numero, motivo: 'ya_enviado' }); return; }
    if (nuevo === ESTADO_ENVIADO && actual !== 'Rendido') { omitidos.push({ numero: c.numero, motivo: 'debe_estar_rendido' }); return; }
    if (actual === 'Anulado' && !esGerente_(u)) { omitidos.push({ numero: c.numero, motivo: 'anulado' }); return; }
    if (actual === 'Disponible' && nuevo !== 'Anulado') { omitidos.push({ numero: c.numero, motivo: 'primero_asignar' }); return; }
    const avanza = SIGUIENTE_CONTRATO_[actual] === nuevo;
    const libre = esGerente_(u) || (supervisa && delEquipo);          // correcciones: retroceder o saltear
    if (!avanza && !libre) { omitidos.push({ numero: c.numero, motivo: 'transicion_no_permitida' }); return; }
    if (nuevo === 'Rendido' && ['Completo', 'Cargado'].indexOf(actual) < 0 && !esGerente_(u)) { omitidos.push({ numero: c.numero, motivo: 'debe_estar_completo_o_cargado' }); return; }
    const campos = { estado: nuevo, fecha_estado: hoy };
    if (body.cliente !== undefined && ids.length === 1) campos.cliente = String(body.cliente).slice(0, 80);
    if (body.notas !== undefined && ids.length === 1) campos.notas = String(body.notas).slice(0, 200);
    if (nuevo === 'Rendido' && actual !== ESTADO_ENVIADO) { campos.sellado_forma = s.forma; campos.sellado_ref = String(s.referencia).trim().slice(0, 80); campos.sellado_monto = s.monto === '' || s.monto == null ? (Number(c.sellado_debido) || '') : Number(String(s.monto).replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.')) || ''; }
    if (nuevo === 'Vacío') { campos.sellado_forma = ''; campos.sellado_ref = ''; campos.sellado_monto = ''; }
    cambios.push({ id: id, numero: c.numero, campos: campos, desde: actual });
  });
  actualizarContratos_(cambios, u, 'estado', cb => cb.desde + ' → ' + nuevo + (nuevo === 'Rendido' && !desdeEnviado ? ' · sellado ' + s.forma + ' ' + String(s.referencia).trim() : ''));
  return { ok: true, cambiados: cambios.length, omitidos: omitidos };
}

// Carga masiva de lo que ya está repartido (solo gerencia). Una línea por contrato: numero;responsable;estado[;cliente]
// Si el contrato ya existe, se actualiza; si no, se crea.
function contratosImportar_(body, u) {
  if (!esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  const personal = personalLimpio_(), activos = {}; personal.filter(p => String(p.estado) === 'Activo').forEach(p => { activos[String(p.nombre).toLowerCase()] = String(p.nombre); });
  const lineas = String(body.texto || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lineas.length > MAX_CONTRATOS_LOTE) return { ok: false, error: 'demasiados' };
  const sh = hojaContratos_(HOJA_CONTRATOS, COL_CONTRATOS), h = asegurarColumnas_(sh, COL_CONTRATOS);
  const existentes = {}; leerContratos_().forEach(c => { existentes[c.numero] = c; });
  const errores = [], nuevasFilas = [], cambios = [], logs = [], hoy = hoyContrato_(), ahora = new Date(), vistos = {};
  lineas.forEach((l, n) => {
    const p = l.split(/[;\t]/).map(x => x.trim());
    const num = limpiarNumero_(p[0]), resp = p[1] || '', est = (p[2] || '').trim(), cli = (p[3] || '').slice(0, 80);
    if (!/^\d{1,15}$/.test(num)) { errores.push({ linea: n + 1, texto: l, motivo: l.indexOf(';') < 0 && l.indexOf('\t') < 0 ? 'faltan los ; entre número, responsable y estado (ej. 64765;Daniel Arancibia;Vacío)' : 'el número de contrato tiene solo cifras' }); return; }
    if (vistos[num]) { errores.push({ linea: n + 1, texto: l, motivo: 'número repetido en la lista' }); return; }
    vistos[num] = 1;
    const coincide = est ? ESTADOS_CONTRATO.find(e => e.toLowerCase() === est.toLowerCase().replace('vacio', 'vacío')) : null;
    if (est && !coincide) { errores.push({ linea: n + 1, texto: l, motivo: 'estado inválido' }); return; }
    const estado = coincide || (resp ? 'Vacío' : 'Disponible');
    const responsable = resp ? activos[resp.toLowerCase()] : '';
    if (resp && !responsable) { errores.push({ linea: n + 1, texto: l, motivo: 'responsable no encontrado en Personal' }); return; }
    if (estado !== 'Disponible' && estado !== 'Anulado' && !responsable) { errores.push({ linea: n + 1, texto: l, motivo: 'falta el responsable' }); return; }
    const campos = { estado: estado, responsable: estado === 'Disponible' || estado === 'Anulado' ? '' : responsable, fecha_asignacion: responsable ? hoy : '', asignado_por: responsable ? u.nombre : '', cliente: cli, fecha_estado: hoy, sellado_forma: estado === 'Rendido' ? 'Carga inicial' : '' };
    const ex = existentes[num];
    if (ex) { cambios.push({ id: String(ex.id), numero: num, campos: campos, desde: ex.estado }); }
    else {
      nuevasFilas.push(h.map(col => celdaContrato_(col, Object.assign({ id: nuevoIdContrato_(), numero: num, actualizado: ahora }, campos)[col])));
      logs.push({ contrato: num, usuario: u.nombre, accion: 'importado', detalle: estado + (responsable ? ' · ' + responsable : '') });
    }
  });
  if (nuevasFilas.length) sh.getRange(sh.getLastRow() + 1, 1, nuevasFilas.length, h.length).setValues(filasSeguras_(nuevasFilas));
  registrarLogContratos_(logs);
  actualizarContratos_(cambios, u, 'importado', cb => (cb.desde || '—') + ' → ' + cb.campos.estado + (cb.campos.responsable ? ' · ' + cb.campos.responsable : ''));
  return { ok: true, creados: nuevasFilas.length, actualizados: cambios.length, errores: errores };
}


// Venta cerrada en el CRM: el N.º de contrato cargado marca el contrato como Completo (si estaba Vacío y es de quien vende).
// Nunca pisa estados más avanzados. Si el número se corrigió, el anterior vuelve a Vacío (solo si estaba Completo por esa misma venta).
// Devuelve ok:true con un "resultado" para que el CRM avise; no lanza error por números mal tipeados.
// Mismo cliente aunque cambien mayúsculas, tildes, espacios o el orden («Pérez Juan» = «juan perez»)
function mismoCliente_(a, b) {
  const n = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ');
  return n(a) !== '' && n(a) === n(b);
}
// Qué pasa si una venta usa este contrato: libre (vacío), mismo (ya es de este cliente o no tiene cliente) o usado (otro cliente)
function estadoContratoVenta_(c, cliente) {
  if (c.estado === 'Vacío') return 'libre';
  if (!String(c.cliente || '').trim() || mismoCliente_(c.cliente, cliente)) return 'mismo';
  return 'usado';
}
// Consulta previa del CRM antes de guardar una venta (no cambia nada)
function contratosVerificar_(body, u) {
  const numero = limpiarNumero_(body.numero), cliente = String(body.cliente || '').slice(0, 80);
  if (!numero) return { ok: true, resultado: 'sin_numero' };
  const c = leerContratos_().filter(x => String(x.numero) === String(numero))[0];
  if (!c) return { ok: true, resultado: 'no_existe', numero: numero };
  if (c.estado === 'Anulado') return { ok: true, resultado: 'anulado', numero: numero };
  if (c.estado === 'Disponible') return { ok: true, resultado: 'sin_asignar', numero: numero };
  const e = estadoContratoVenta_(c, cliente);
  return e === 'usado' ? { ok: true, resultado: 'usado', numero: numero, cliente: esGerente_(u) || ambitoContratos_(u, personalLimpio_()).indexOf(String(c.responsable)) > -1 ? c.cliente : 'otro cliente', estado: c.estado } : { ok: true, resultado: 'libre', numero: numero };
}
function contratosVincular_(body, u) {
  const numero = limpiarNumero_(body.numero), anterior = limpiarNumero_(body.anterior), cliente = String(body.cliente || '').slice(0, 80);
  let asesor = String(body.asesor || u.nombre); const codigo = String(body.codigo || '').trim().toUpperCase();
  if (!numero) return { ok: true, resultado: 'sin_numero' };
  const plan = codigo ? leerPrecios_().filter(p => String(p.codigo).toUpperCase() === codigo)[0] : null;
  if (codigo && !plan) return { ok: true, resultado: 'codigo_invalido', codigo: codigo, numero: numero };
  const personal = personalLimpio_(), ambito = ambitoContratos_(u, personal), todos = leerContratos_();
  if (!esGerente_(u) && ambito.indexOf(asesor) < 0) asesor = String(u.nombre);
  const hallar = n => todos.filter(c => String(c.numero) === String(n))[0];
  const c = hallar(numero);
  const res = { ok: true, numero: numero, revertido: false };
  const cambios = [];
  if (anterior && anterior !== numero) {
    const a = hallar(anterior), mioA = a && (esGerente_(u) || String(a.responsable) === u.nombre || String(a.responsable) === asesor || ambito.indexOf(String(a.responsable)) > -1);
    if (a && mioA && a.estado === 'Completo' && mismoCliente_(a.cliente, cliente)) { cambios.push({ id: a.id, numero: a.numero, campos: { estado: 'Vacío', fecha_estado: hoyContrato_(), cliente: '', plan_codigo: '', plan_cuota: '', sellado_debido: '' }, desde: 'Completo' }); res.revertido = anterior; }
  }
  if (!c) res.resultado = 'no_existe';
  else if (!(esGerente_(u) || String(c.responsable) === u.nombre || String(c.responsable) === asesor || ambito.indexOf(String(c.responsable)) > -1)) res.resultado = 'no_es_suyo';
  else if (c.estado === 'Anulado') res.resultado = 'anulado';
  else if (c.estado === 'Disponible') res.resultado = 'sin_asignar';
  else if (estadoContratoVenta_(c, cliente) === 'usado') { res.resultado = 'usado'; res.cliente = c.cliente; res.estado = c.estado; }
  else {
    // Vacío → Completo. Si ya estaba Completo o más avanzado (marcado por gerencia, sin cliente o con el mismo), se mantiene el estado y se completan los datos
    const nuevoEstado = c.estado === 'Vacío' ? 'Completo' : c.estado;
    const campos = { estado: nuevoEstado, fecha_estado: c.estado === 'Vacío' ? hoyContrato_() : c.fecha_estado, cliente: String(c.cliente || '').trim() ? c.cliente : cliente };
    if (plan) { campos.plan_codigo = plan.codigo; campos.plan_cuota = Number(plan.cuota) || ''; campos.sellado_debido = Number(plan.sellado) || ''; res.sellado = campos.sellado_debido; res.cuota = campos.plan_cuota; }
    cambios.push({ id: c.id, numero: c.numero, campos: campos, desde: c.estado }); res.resultado = 'completado'; res.estado = nuevoEstado;
  }
  if (cambios.length) actualizarContratos_(cambios, u, 'venta_crm', cb => cb.desde + ' → ' + cb.campos.estado + ' (venta en el CRM' + (cliente ? ': ' + cliente : '') + ')');
  return res;
}


// ── Lista de precios (planes) ────────────────────────────────────────────────
// Hoja "Precios": codigo, vehiculo, apertura (cuota en que se abre carpeta; informativo), cuota (adelanto mensual), sellado, pago_1_y_2 (informativo).
function leerPrecios_() { return leerHoja_(HOJA_PRECIOS).map(r => ({ codigo: String(r.codigo), vehiculo: r.vehiculo, apertura: r.apertura, cuota: Number(r.cuota) || 0, sellado: Number(r.sellado) || 0, pago_1_y_2: Number(r.pago_1_y_2) || 0 })); }
function montoPrecio_(v) {
  let t = String(v == null ? '' : v).replace(/[^\d.,-]/g, '');
  if (!t) return NaN;
  if (t.indexOf(',') > -1) t = t.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t); return isFinite(n) && n >= 0 ? n : NaN;
}
// texto: un plan por renglón "codigo;vehiculo;apertura;cuota;sellado;pago" (o separado por tabulaciones o por comas con espacio, como al copiar de Excel o Word)
// modo 'reemplazar': el listado nuevo reemplaza al anterior (solo si no hay errores). modo 'actualizar': agrega o cambia solo esos códigos.
function contratosPreciosCargar_(body, u) {
  if (!esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  const modo = body.modo === 'reemplazar' ? 'reemplazar' : 'actualizar';
  const lineas = String(body.texto || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lineas.length) return { ok: false, error: 'sin_datos' };
  if (lineas.length > 500) return { ok: false, error: 'demasiados' };
  const filas = [], errores = [], vistos = {};
  lineas.forEach((l, i) => {
    const c = (l.indexOf('\t') > -1 ? l.split('\t') : l.indexOf(';') > -1 ? l.split(';') : l.split(/,\s+/)).map(x => x.trim());
    if (i === 0 && /^c[oó]digo$/i.test(c[0])) return;
    const codigo = String(c[0] || '').toUpperCase().replace(/\s+/g, '');
    const cuota = montoPrecio_(c[3]), sellado = montoPrecio_(c[4]);
    let pago = c[5] === undefined || c[5] === '' ? NaN : montoPrecio_(c[5]);
    if (!/^[A-Z0-9._-]{1,20}$/.test(codigo)) { errores.push({ linea: i + 1, texto: l.slice(0, 60), motivo: 'código no válido' }); return; }
    if (vistos[codigo]) { errores.push({ linea: i + 1, texto: l.slice(0, 60), motivo: 'código repetido en la lista' }); return; }
    if (isNaN(cuota)) { errores.push({ linea: i + 1, texto: l.slice(0, 60), motivo: 'falta el valor de cuota' }); return; }
    if (isNaN(sellado)) { errores.push({ linea: i + 1, texto: l.slice(0, 60), motivo: 'falta el sellado' }); return; }
    if (isNaN(pago)) pago = cuota + sellado;
    vistos[codigo] = 1;
    filas.push([codigo, String(c[1] || '').slice(0, 80), String(c[2] || '').replace(/[^\d]/g, ''), cuota, sellado, pago, new Date()]);
  });
  if (modo === 'reemplazar' && errores.length) return { ok: false, error: 'hay_errores', errores: errores };
  if (!filas.length) return { ok: false, error: 'sin_datos', errores: errores };
  const sh = hojaContratos_(HOJA_PRECIOS, COL_PRECIOS), h = asegurarColumnas_(sh, COL_PRECIOS);
  let creados = 0, actualizados = 0;
  if (modo === 'reemplazar') {
    for (let r = sh.getLastRow(); r >= 2; r--) sh.deleteRow(r);
    filas.forEach(f => sh.appendRow(filaSegura_(f))); creados = filas.length;
  } else {
    const datos = sh.getDataRange().getValues(), pos = {}; for (let i = 1; i < datos.length; i++) pos[String(datos[i][h.indexOf('codigo')]).toUpperCase()] = i + 1;
    filas.forEach(f => { if (pos[f[0]]) { sh.getRange(pos[f[0]], 1, 1, COL_PRECIOS.length).setValues(filasSeguras_([f])); actualizados++; } else { sh.appendRow(filaSegura_(f)); creados++; } });
  }
  registrarLogContratos_([{ contrato: '(precios)', usuario: u.nombre, accion: 'precios', detalle: modo + ': ' + creados + ' nuevos, ' + actualizados + ' actualizados' }]);
  return { ok: true, modo: modo, creados: creados, actualizados: actualizados, errores: errores, total: leerPrecios_().length };
}


// Revisa el sellado (y la cuota) "a rendir" de los contratos en la calle contra la lista de precios vigente.
// Sirve cuando la lista tenía un valor mal cargado: los contratos ya completados guardaron el valor viejo.
// Sin "aplicar" solo muestra las diferencias; con "aplicar" las corrige y lo deja en el log. Nunca toca Rendido ni Anulado.
function contratosSelladoRevisar_(body, u) {
  if (!esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  const precios = {}; leerPrecios_().forEach(p => { precios[String(p.codigo).toUpperCase()] = p; });
  const difs = [], sinPrecio = [];
  leerContratos_().forEach(c => {
    if (['Completo', 'Cargado', 'Recibido'].indexOf(String(c.estado)) < 0) return;
    const cod = String(c.plan_codigo || '').toUpperCase(); if (!cod) return;
    const p = precios[cod]; if (!p) { sinPrecio.push({ numero: c.numero, plan: cod, cliente: c.cliente || '' }); return; }
    const sAntes = Number(c.sellado_debido) || 0, qAntes = Number(c.plan_cuota) || 0;
    if (sAntes === p.sellado && qAntes === p.cuota) return;
    difs.push({ id: String(c.id), numero: c.numero, cliente: c.cliente || '', responsable: c.responsable || '', estado: c.estado, plan: cod,
      sellado_antes: sAntes, sellado_nuevo: p.sellado, cuota_antes: qAntes, cuota_nueva: p.cuota });
  });
  const total = l => l.reduce((a, d) => a + d, 0);
  const res = { ok: true, diferencias: difs, sin_precio: sinPrecio, aplicados: 0,
    total_antes: total(difs.map(d => d.sellado_antes)), total_nuevo: total(difs.map(d => d.sellado_nuevo)) };
  if (body.aplicar && difs.length) {
    const solo = (body.ids || []).map(String), elegidos = solo.length ? difs.filter(d => solo.indexOf(d.id) > -1) : difs;
    actualizarContratos_(elegidos.map(d => ({ id: d.id, numero: d.numero, campos: { sellado_debido: d.sellado_nuevo || '', plan_cuota: d.cuota_nueva || '' }, d: d })), u, 'sellado_corregido',
      cb => 'Plan ' + cb.d.plan + ': sellado ' + cb.d.sellado_antes + ' → ' + cb.d.sellado_nuevo + (cb.d.cuota_antes !== cb.d.cuota_nueva ? ' · cuota ' + cb.d.cuota_antes + ' → ' + cb.d.cuota_nueva : '') + ' (según lista de precios)');
    res.aplicados = elegidos.length;
  }
  return res;
}


// Quita de la hoja contratos cargados por error. Solo gerencia, y solo si están en gerencia (Disponible) o Anulados: nunca uno que esté en la calle o rendido.
function contratosEliminar_(body, u) {
  if (!esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  const ids = (body.ids || []).map(String), sh = hojaContratos_(HOJA_CONTRATOS, COL_CONTRATOS), h = asegurarColumnas_(sh, COL_CONTRATOS);
  const datos = sh.getDataRange().getValues(), iId = h.indexOf('id'), iE = h.indexOf('estado'), iN = h.indexOf('numero'), iR = h.indexOf('responsable');
  const borrar = [], omitidos = [], logs = [];
  for (let i = 1; i < datos.length; i++) {
    if (ids.indexOf(String(datos[i][iId])) < 0) continue;
    const num = limpiarNumero_(datos[i][iN]), est = String(datos[i][iE]);
    if (['Disponible', 'Anulado'].indexOf(est) < 0 || String(datos[i][iR])) { omitidos.push({ numero: num, motivo: 'solo_disponible_o_anulado' }); continue; }
    borrar.push(i + 1); logs.push({ contrato: num, usuario: u.nombre, accion: 'eliminado', detalle: 'quitado del listado (' + est + ')' });
  }
  borrar.sort((a, b) => b - a).forEach(r => sh.deleteRow(r));
  registrarLogContratos_(logs);
  return { ok: true, eliminados: borrar.length, omitidos: omitidos };
}


// =====================================================================
//  ASISTENCIA — ingreso y egreso del personal que cobra por horas
//  La hora la pone el SERVIDOR (no el teléfono), así no se puede adelantar ni atrasar.
//  Cada persona marca «Ingreso» y «Salida»; puede haber más de un turno por día.
//  Gerencia ve a todos, corrige olvidos (queda registrado quién y por qué) y exporta la semana en PDF.
//  Rol «Personal»: solo entra a esta herramienta.
// =====================================================================
const HOJA_ASISTENCIA = 'Asistencia';
const COL_ASISTENCIA = ['id', 'nombre', 'fecha', 'entrada', 'salida', 'minutos', 'entrada_ts', 'salida_ts', 'nota', 'editado_por', 'actualizado', 'entrada_geo', 'salida_geo'];
const ROL_PERSONAL = 'Personal';
const ROL_RRHH = 'RRHH';           // Recursos Humanos: ve los registros de todos y exporta el PDF; no marca ni corrige
const MAX_TURNO_HORAS = 16;   // una salida marcada más tarde que esto queda señalada para revisar
const SEDE_RADIO_M = 150;     // a más de esto de la agencia, la marca queda «fuera de la agencia»
function esPersonal_(u) { return u.rol === ROL_PERSONAL; }
function esRRHH_(u) { return u.rol === ROL_RRHH; }
function fueraDeVentas_(rol) { return rol === ROL_PERSONAL || rol === ROL_RRHH || rol === ROL_GESTORIA; }
function veTodaAsistencia_(u) { return esGerente_(u) || esSupervisor_(u) || esRRHH_(u); }

// Ubicación: «lat,lon,precisión» (precisión en metros). «sin_ubicacion» si el teléfono no la pudo dar.
function geoTexto_(g) {
  if (!g || typeof g !== 'object') return 'sin_ubicacion';
  const lat = Number(g.lat), lon = Number(g.lon), acc = Math.round(Number(g.acc) || 0);
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) return 'sin_ubicacion';
  return lat.toFixed(6) + ',' + lon.toFixed(6) + ',' + acc;
}
function geoLeer_(t) { const p = String(t || '').split(',').map(Number); return p.length >= 2 && isFinite(p[0]) && isFinite(p[1]) ? { lat: p[0], lon: p[1], acc: p[2] || 0 } : null; }
function metrosEntre_(a, b) {
  const R = 6371000, r = (x) => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon);
  const h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.pow(Math.sin(dLon / 2), 2);
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
// Sede de la agencia (la fija gerencia desde su teléfono, parado en la agencia)
function sedeAsistencia_() { const t = PropertiesService.getScriptProperties().getProperty('ASIST_SEDE'); return t ? geoLeer_(t) : null; }
// Resumen de la ubicación de una marca: dónde, a qué distancia de la agencia y si está dentro del radio
function geoResumen_(t, sede) {
  if (!t) return null;                                   // turno cargado a mano o anterior a la ubicación
  if (t === 'sin_ubicacion') return { estado: 'sin' };
  const g = geoLeer_(t); if (!g) return null;
  const o = { estado: 'ok', lat: g.lat, lon: g.lon, acc: g.acc };
  if (sede) { o.dist = metrosEntre_(sede, g); o.estado = o.dist <= SEDE_RADIO_M + Math.min(g.acc, 100) ? 'sede' : 'fuera'; }
  return o;
}

function hojaAsistencia_() { return hojaContratos_(HOJA_ASISTENCIA, COL_ASISTENCIA); }
function tzA_() { return Session.getScriptTimeZone(); }
function diaA_(d) { return Utilities.formatDate(d, tzA_(), 'yyyy-MM-dd'); }
function horaA_(d) { return Utilities.formatDate(d, tzA_(), 'HH:mm'); }
function textoA_(v) { return String(v == null ? '' : v).replace(/^'/, ''); }
function celdaA_(h, v) {
  if (v === undefined || v === null) return '';
  if (v instanceof Date || typeof v === 'number') return v;
  let s = String(v); if (/^[=+\-@]/.test(s)) s = "'" + s;
  if (['fecha', 'entrada', 'salida'].indexOf(h) > -1 && s !== '' && s[0] !== "'") s = "'" + s;
  return s;
}
function leerAsistencia_() {
  const sh = hojaAsistencia_();
  const datos = sh.getDataRange().getValues(); if (datos.length < 2) return [];
  const h = datos[0].map(x => String(x).trim().toLowerCase());
  const out = [];
  for (let i = 1; i < datos.length; i++) {
    const f = datos[i]; if (!f.some(c => c !== '' && c !== null)) continue;
    const o = { _fila: i + 1 };
    h.forEach((k, j) => {
      let v = f[j];
      if (v instanceof Date) v = (k === 'entrada_ts' || k === 'salida_ts' || k === 'actualizado') ? v.toISOString() : (k === 'fecha' ? diaA_(v) : horaA_(v));
      o[k] = typeof v === 'string' ? textoA_(v) : v;
    });
    o.minutos = Number(o.minutos) || 0;
    out.push(o);
  }
  return out;
}
function publicoA_(r) { const o = Object.assign({}, r); delete o._fila; return o; }
function escribirFilaA_(sh, fila, r) {
  const h = asegurarColumnas_(sh, COL_ASISTENCIA);
  sh.getRange(fila, 1, 1, h.length).setValues(filasSeguras_([h.map(k => celdaA_(k, r[k]))]));
}
// Minutos entre dos horas del mismo turno («08:00» → «12:30»); si la salida es menor, el turno pasó la medianoche
function minutosEntre_(ent, sal) {
  const m = (t) => { const p = String(t).split(':'); return Number(p[0]) * 60 + Number(p[1]); };
  if (!/^\d{1,2}:\d{2}$/.test(ent || '') || !/^\d{1,2}:\d{2}$/.test(sal || '')) return 0;
  let d = m(sal) - m(ent); if (d < 0) d += 1440; return d;
}
function lunesDe_(iso) {
  const p = String(iso).split('-').map(Number); const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  const dow = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}
function sumarDias_(iso, n) { const p = String(iso).split('-').map(Number); const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)); return d.toISOString().slice(0, 10); }

function despacharAsistencia_(body, u) {
  const a = body.action;
  if (a === 'asistencia_datos') return asistenciaDatos_(body, u);
  if (esSupervisor_(u) || esRRHH_(u)) return { ok: false, error: 'sin_permiso' }; // solo lectura
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    if (a === 'asistencia_marcar') return asistenciaMarcar_(body, u);
    if (a === 'asistencia_corregir') return asistenciaCorregir_(body, u);
    if (a === 'asistencia_sede') return asistenciaSede_(body, u);
    return { ok: false, error: 'accion_invalida' };
  } finally { lock.releaseLock(); }
}

// Período del informe que contiene la fecha «ref»: semana (lunes a domingo), quincena (1-15 y 16-fin de mes) o mes
function periodoA_(tipo, ref) {
  const p = ref.split('-').map(Number), finMes = new Date(Date.UTC(p[0], p[1], 0)).getUTCDate();
  const iso = (d) => p[0] + '-' + String(p[1]).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  if (tipo === 'mes') return { desde: iso(1), hasta: iso(finMes) };
  if (tipo === 'quincena') return p[2] <= 15 ? { desde: iso(1), hasta: iso(15) } : { desde: iso(16), hasta: iso(finMes) };
  const l = lunesDe_(ref); return { desde: l, hasta: sumarDias_(l, 6) };
}
function asistenciaDatos_(body, u) {
  const todos = leerAsistencia_();
  const hoy = diaA_(new Date());
  const esFecha = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x || '');
  const periodo = ['semana', 'quincena', 'mes', 'rango'].indexOf(body.periodo) > -1 ? body.periodo : 'semana';
  const ref = esFecha(body.desde) ? body.desde : hoy;
  let desde, hasta;
  if (periodo === 'rango') {
    // Días elegidos a mano (por ejemplo, del 15 al 20): exactamente esos días, hasta 93 días
    if (!esFecha(body.desde) || !esFecha(body.hasta) || body.desde > body.hasta) return { ok: false, error: 'rango_invalido' };
    if (body.hasta > sumarDias_(body.desde, 92)) return { ok: false, error: 'rango_largo' };
    desde = body.desde; hasta = body.hasta;
  } else { const rango = periodoA_(periodo, ref); desde = rango.desde; hasta = rango.hasta; }
  const sede = sedeAsistencia_();
  const conGeo = (r) => { const o = publicoA_(r); o.geo_in = geoResumen_(r.entrada_geo, sede); o.geo_out = geoResumen_(r.salida_geo, sede); delete o.entrada_geo; delete o.salida_geo; return o; };
  let quien = String(u.nombre);
  if (veTodaAsistencia_(u) && body.nombre) quien = String(body.nombre);
  if (esRRHH_(u) && quien === String(u.nombre)) { // RRHH no marca horas: arranca viendo a la primera persona del personal
    const primero = personalLimpio_().filter(p => String(p.estado) === 'Activo' && p.rol === ROL_PERSONAL)[0];
    if (primero) quien = String(primero.nombre);
  }
  const mios = todos.filter(r => String(r.nombre) === quien);
  const abierto = mios.filter(r => r.entrada_ts && !r.salida_ts).pop() || null;
  const semana = mios.filter(r => r.fecha >= desde && r.fecha <= hasta).sort((x, y) => (x.fecha + x.entrada).localeCompare(y.fecha + y.entrada));
  const out = { ok: true, ahora: new Date().toISOString(), hoy: hoy, periodo: periodo, desde: desde, hasta: hasta, nombre: quien, abierto: abierto ? conGeo(abierto) : null, semana: semana.map(conGeo), sede: sede ? { lat: sede.lat, lon: sede.lon, radio: SEDE_RADIO_M } : null };
  if (veTodaAsistencia_(u)) {
    const personal = personalLimpio_().filter(p => String(p.estado) === 'Activo');
    const conRegistros = {}; todos.forEach(r => { conRegistros[r.nombre] = 1; });
    out.personas = personal.filter(p => p.rol === ROL_PERSONAL || conRegistros[p.nombre]).map(p => p.nombre);
    if (out.personas.indexOf(quien) < 0 && !esRRHH_(u)) out.personas.unshift(quien);
    // quién está adentro ahora
    out.adentro = todos.filter(r => r.entrada_ts && !r.salida_ts).map(r => ({ nombre: r.nombre, desde: r.entrada, fecha: r.fecha }));
  }
  return out;
}

function asistenciaMarcar_(body, u) {
  const tipo = body.tipo === 'salida' ? 'salida' : body.tipo === 'entrada' ? 'entrada' : '';
  if (!tipo) return { ok: false, error: 'tipo_invalido' };
  const sh = hojaAsistencia_();
  const mios = leerAsistencia_().filter(r => String(r.nombre) === String(u.nombre));
  const abierto = mios.filter(r => r.entrada_ts && !r.salida_ts).pop();
  const ahora = new Date();
  if (tipo === 'entrada') {
    if (abierto) return { ok: false, error: 'ya_adentro', abierto: publicoA_(abierto) };
    const r = { id: 'A' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), nombre: u.nombre, fecha: diaA_(ahora), entrada: horaA_(ahora), salida: '', minutos: '', entrada_ts: ahora, salida_ts: '', nota: '', editado_por: '', actualizado: ahora, entrada_geo: geoTexto_(body.geo), salida_geo: '' };
    const h = asegurarColumnas_(sh, COL_ASISTENCIA);
    sh.appendRow(filaSegura_(h.map(k => celdaA_(k, r[k]))));
    return { ok: true, registro: { id: r.id, nombre: r.nombre, fecha: r.fecha, entrada: r.entrada, salida: '', minutos: 0, entrada_ts: ahora.toISOString() } };
  }
  if (!abierto) return { ok: false, error: 'sin_entrada' };
  const ini = new Date(abierto.entrada_ts);
  const min = Math.max(0, Math.round((ahora - ini) / 60000));
  const r = Object.assign({}, abierto, { salida: horaA_(ahora), salida_ts: ahora, minutos: min, actualizado: ahora, entrada_ts: ini, salida_geo: geoTexto_(body.geo) });
  if (min > MAX_TURNO_HORAS * 60) r.nota = (r.nota ? r.nota + ' · ' : '') + 'Revisar: la salida se marcó ' + Math.round(min / 60) + ' h después del ingreso';
  escribirFilaA_(sh, abierto._fila, r);
  const pub = publicoA_(r); pub.salida_ts = ahora.toISOString(); pub.entrada_ts = ini.toISOString();
  return { ok: true, registro: pub, revisar: min > MAX_TURNO_HORAS * 60 };
}

// Solo gerencia: fijar la ubicación de la agencia (parado en la agencia, desde el teléfono)
function asistenciaSede_(body, u) {
  if (!esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  const t = geoTexto_(body.geo); if (t === 'sin_ubicacion') return { ok: false, error: 'falta_ubicacion' };
  if (geoLeer_(t).acc > 120) return { ok: false, error: 'ubicacion_imprecisa' };
  PropertiesService.getScriptProperties().setProperty('ASIST_SEDE', t);
  return { ok: true, sede: geoLeer_(t) };
}

// Solo gerencia: corregir un turno (olvido de marcar), cargar uno a mano o anularlo. Siempre con motivo.
function asistenciaCorregir_(body, u) {
  if (!esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  const motivo = String(body.motivo || '').trim().slice(0, 200);
  if (!motivo) return { ok: false, error: 'falta_motivo' };
  const sh = hojaAsistencia_();
  const todos = leerAsistencia_();
  const ahora = new Date();
  const hora = (v) => /^\d{1,2}:\d{2}$/.test(String(v || '')) ? String(v).padStart(5, '0') : '';
  const firma = u.nombre + ' (' + Utilities.formatDate(ahora, tzA_(), 'dd/MM HH:mm') + '): ' + motivo;
  if (body.borrar) {
    const r = todos.find(x => x.id === body.id); if (!r) return { ok: false, error: 'no_encontrado' };
    archivarEliminado_(HOJA_ASISTENCIA, Object.assign(publicoA_(r), { cliente: r.nombre + ' ' + r.fecha }), u);
    sh.deleteRow(r._fila);
    return { ok: true, borrado: r.id };
  }
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(body.fecha || '') ? body.fecha : '';
  const ent = hora(body.entrada), sal = hora(body.salida);
  if (!ent) return { ok: false, error: 'falta_entrada' };
  if (body.id) {
    const r = todos.find(x => x.id === body.id); if (!r) return { ok: false, error: 'no_encontrado' };
    const nuevo = Object.assign({}, r, { fecha: fecha || r.fecha, entrada: ent, salida: sal, minutos: sal ? minutosEntre_(ent, sal) : '', nota: (r.nota ? r.nota + ' · ' : '') + 'Corregido por ' + firma, editado_por: u.nombre, actualizado: ahora });
    if (sal && !r.salida_ts) nuevo.salida_ts = ahora; // se cierra el turno abierto
    if (r.entrada_ts) nuevo.entrada_ts = new Date(r.entrada_ts);
    if (nuevo.salida_ts && !(nuevo.salida_ts instanceof Date)) nuevo.salida_ts = new Date(nuevo.salida_ts);
    escribirFilaA_(sh, r._fila, nuevo);
    return { ok: true };
  }
  const nombre = String(body.nombre || '');
  if (!nombre || !personalLimpio_().some(p => p.nombre === nombre)) return { ok: false, error: 'persona_invalida' };
  if (!fecha) return { ok: false, error: 'falta_fecha' };
  if (!sal) return { ok: false, error: 'falta_salida' };
  const r = { id: 'A' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), nombre, fecha, entrada: ent, salida: sal, minutos: minutosEntre_(ent, sal), entrada_ts: ahora, salida_ts: ahora, nota: 'Cargado a mano por ' + firma, editado_por: u.nombre, actualizado: ahora };
  const h = asegurarColumnas_(sh, COL_ASISTENCIA);
  sh.appendRow(filaSegura_(h.map(k => celdaA_(k, r[k]))));
  return { ok: true, id: r.id };
}

// =====================================================================
//  PADRINOS X5 — club de referidos y fidelización (v2.7)
//  Cada cliente con plan puede ser «padrino»: recibe un código y suma puntos cuando alguien
//  que él recomienda avanza (entrevista, firma, cuota 3, retiro). Los puntos se calculan en la app;
//  acá se guardan los padrinos, los referidos y cada cambio de estado (con quién y cuándo).
//  Al cargar un referido se crea el lead en el CRM (origen «Referido») y se avisa al asesor.
//  Reglas: cuota 3, retiro y baja los confirma supervisión (gerente, jefe, referente).
//  Rol «Supervisor»: solo lectura. Rol «Control» y «Personal»: sin acceso.
// =====================================================================
const HOJA_PADRINOS = 'Padrinos';
const HOJA_REFERIDOS = 'Referidos';
const HOJA_PADRINOS_LOG = 'PadrinosLog';
const COL_PADRINOS = ['id', 'codigo', 'nombre', 'telefono', 'cumple', 'nro_contrato', 'asesor', 'cuotas_al_dia', 'retiro', 'fecha_retiro', 'resena', 'estado', 'alta', 'notas', 'actualizado', 'llave', 'fecha_resena', 'contactos', 'ultimo_contacto'];
// Contacto del asesor con sus padrinos: solo para pedir referidos, cada DIAS_SALUDO_PADRINO días (saludo, anticipo, consulta o festejo)
const DIAS_SALUDO_PADRINO = 60;
const COL_REFERIDOS = ['id', 'padrino_id', 'padrino_codigo', 'cliente', 'telefono', 'interes', 'sistema', 'asesor', 'estado', 'nro_contrato', 'lead_id', 'alta', 'fecha_entrevista', 'fecha_firma', 'fecha_cuota3', 'fecha_retiro', 'fecha_baja', 'notas', 'actualizado', 'cargado_por'];
const COL_PADRINOS_LOG = ['fecha', 'usuario', 'accion', 'detalle'];
const ESTADOS_REFERIDO = ['camino', 'entrevista', 'firmo', 'cuota3', 'retiro'];
const ESTADOS_SOLO_SUPERVISION = ['cuota3', 'retiro', 'baja'];
const SISTEMAS_PLAN = ['10 adelantos', '5 adelantos', 'Entrega programada'];

function hojaPadrinos_() { return hojaContratos_(HOJA_PADRINOS, COL_PADRINOS); }
function hojaReferidos_() { return hojaContratos_(HOJA_REFERIDOS, COL_REFERIDOS); }
function hoyP_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function txtP_(v) { return String(v == null ? '' : v).replace(/^'/, '').trim(); }
// Teléfono argentino normalizado a 10 dígitos (sin 54, 9, 0 ni 15), igual que el botón de WhatsApp del CRM
function telP_(v) {
  let d = txtP_(v).replace(/\D/g, '');
  if (d.indexOf('54') === 0 && d.length > 10) { d = d.slice(2); if (d.charAt(0) === '9') d = d.slice(1); }
  if (d.charAt(0) === '0') d = d.slice(1);
  if (d.length === 12) d = d.replace(/^(\d{2,4})15(\d{6,8})$/, '$1$2');
  return d;
}
function celdaP_(h, v) {
  if (v === undefined || v === null) return '';
  if (v instanceof Date || typeof v === 'number' || typeof v === 'boolean') return v;
  let s = String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  if (['telefono', 'cumple', 'nro_contrato', 'codigo', 'alta'].indexOf(h) > -1 || h.indexOf('fecha_') === 0) { if (s !== '' && s[0] !== "'") s = "'" + s; }
  return s;
}
function leerP_(sh, cols) {
  asegurarColumnas_(sh, cols);
  const datos = sh.getDataRange().getValues(); if (datos.length < 2) return [];
  const h = datos[0].map(x => String(x).trim().toLowerCase()), tz = Session.getScriptTimeZone();
  const out = [];
  for (let i = 1; i < datos.length; i++) {
    const f = datos[i]; if (!f.some(c => c !== '' && c !== null)) continue;
    const o = { _fila: i + 1 };
    h.forEach((k, j) => {
      if (!k) return;
      let v = f[j];
      if (v instanceof Date) v = k === 'actualizado' ? v.toISOString() : Utilities.formatDate(v, tz, 'yyyy-MM-dd');
      o[k] = typeof v === 'string' ? txtP_(v) : v;
    });
    out.push(o);
  }
  return out;
}
function escribirP_(sh, cols, fila, obj) {
  const h = asegurarColumnas_(sh, cols);
  const vals = h.map(k => k === 'actualizado' ? new Date() : celdaP_(k, obj[k]));
  if (fila > 0) sh.getRange(fila, 1, 1, h.length).setValues(filasSeguras_([vals])); else sh.appendRow(filaSegura_(vals));
}
function publicoP_(o) { const c = Object.assign({}, o); delete c._fila; return c; }
function logP_(u, accion, detalle) {
  try { hojaContratos_(HOJA_PADRINOS_LOG, COL_PADRINOS_LOG).appendRow(filaSegura_([new Date(), u.nombre, accion, detalle])); } catch (e) {}
}
function nuevoCodigoPadrino_(existentes) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I para que se dicte sin errores
  for (let n = 0; n < 50; n++) {
    let c = 'X5-'; for (let i = 0; i < 5; i++) c += abc.charAt(Math.floor(Math.random() * abc.length));
    if (existentes.indexOf(c) < 0) return c;
  }
  throw new Error('sin_codigo');
}

function despacharPadrinos_(body, u) {
  if (esControl_(u) || esPersonal_(u)) return { ok: false, error: 'sin_permiso' };
  const a = body.action;
  if (a === 'padrinos_datos') return padrinosDatos_(u);
  if (esSupervisor_(u)) return { ok: false, error: 'sin_permiso' }; // solo lectura
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  const avisos = [];
  try {
    if (a === 'padrinos_guardar') return padrinosGuardar_(body, u);
    if (a === 'padrinos_contacto') return padrinosContacto_(body, u);
    if (a === 'referidos_guardar') return referidosGuardar_(body, u, avisos);
    if (a === 'referidos_estado') return referidosEstado_(body, u);
    if (a === 'padrinos_eliminar') return padrinosEliminar_(body, u);
    if (a === 'padrinos_canje') return canjeResolver_(body, u);
    return { ok: false, error: 'accion_invalida' };
  } finally {
    lock.releaseLock();
    avisos.forEach(fn => { try { fn(); } catch (e) { console.warn('Aviso no enviado: ' + e); } });
  }
}

function padrinosDatos_(u) {
  const personal = personalLimpio_().filter(p => !fueraDeVentas_(p.rol));
  const ve = visibilidad_(u, personal);
  const padrinos = leerP_(hojaPadrinos_(), COL_PADRINOS);
  const referidos = leerP_(hojaReferidos_(), COL_REFERIDOS);
  // Un asesor ve los padrinos que atiende él o su equipo, y todos los referidos de esos padrinos (para que el puntaje sea completo)
  const visibles = padrinos.filter(p => ve(p.asesor));
  const sinLlave = visibles.filter(p => !p.llave);
  if (sinLlave.length) { const sh = hojaPadrinos_(); sinLlave.forEach(p => { p.llave = nuevaLlave_(); escribirP_(sh, COL_PADRINOS, p._fila, p); }); }
  const ids = visibles.map(p => String(p.id));
  return {
    ok: true, usuario: { nombre: u.nombre, rol: u.rol },
    padrinos: visibles.map(publicoP_),
    referidos: referidos.filter(r => ids.indexOf(String(r.padrino_id)) > -1 || ve(r.asesor)).map(publicoP_),
    canjes: leerP_(hojaCanjes_(), COL_CANJES).filter(c => ids.indexOf(String(c.padrino_id)) > -1).map(publicoP_),
    personal: personal.filter(p => String(p.estado) === 'Activo').map(p => ({ nombre: p.nombre, rol: p.rol })),
    sistemas: SISTEMAS_PLAN, canjes_desde: CANJES_DESDE, servidor: new Date().toISOString()
  };
}

function padrinosGuardar_(body, u) {
  const d = body.data || {}, sup = esSupervision_(u);
  const sh = hojaPadrinos_(), todos = leerP_(sh, COL_PADRINOS);
  const nombre = txtP_(d.nombre), tel = telP_(d.telefono);
  if (!nombre) return { ok: false, error: 'falta_nombre' };
  if (tel.length < 8) return { ok: false, error: 'falta_telefono' };
  const asesor = txtP_(d.asesor) || u.nombre;
  if (!sup && asesor !== u.nombre) return { ok: false, error: 'sin_permiso' };
  let p = d.id ? todos.find(x => String(x.id) === String(d.id)) : null;
  if (d.id && !p) return { ok: false, error: 'no_encontrado' };
  if (p && !sup && p.asesor !== u.nombre) return { ok: false, error: 'sin_permiso' };
  const dup = todos.find(x => telP_(x.telefono) === tel && (!p || String(x.id) !== String(p.id)) && x.estado !== 'baja');
  if (dup) return { ok: false, error: 'padrino_existe', detalle: dup.nombre + ' · ' + dup.codigo };
  const nuevo = !p;
  if (!nuevo && !p.llave) p.llave = nuevaLlave_();
  if (nuevo) p = { id: 'P' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), codigo: nuevoCodigoPadrino_(todos.map(x => x.codigo)), alta: hoyP_(), estado: 'activo', cuotas_al_dia: 0, retiro: '', resena: '', llave: nuevaLlave_(), _fila: -1 };
  Object.assign(p, { nombre: nombre, telefono: tel, cumple: txtP_(d.cumple), nro_contrato: txtP_(d.nro_contrato), asesor: asesor, notas: txtP_(d.notas).slice(0, 500) });
  // Lo que suma puntos lo carga supervisión
  if (sup) {
    if (d.cuotas_al_dia !== undefined) p.cuotas_al_dia = Math.max(0, Math.min(300, parseInt(d.cuotas_al_dia, 10) || 0));
    if (d.retiro !== undefined) { const r = d.retiro === true || d.retiro === 'si'; if (r && p.retiro !== 'si') p.fecha_retiro = hoyP_(); if (!r) p.fecha_retiro = ''; p.retiro = r ? 'si' : ''; }
    if (d.resena !== undefined) { const rs = (d.resena === true || d.resena === 'si'); if (rs && p.resena !== 'si') p.fecha_resena = hoyP_(); if (!rs) p.fecha_resena = ''; p.resena = rs ? 'si' : ''; }
    if (d.estado === 'baja' || d.estado === 'activo') p.estado = d.estado;
  }
  escribirP_(sh, COL_PADRINOS, p._fila, p);
  logP_(u, nuevo ? 'alta_padrino' : 'edicion_padrino', p.codigo + ' · ' + p.nombre);
  return { ok: true, padrino: publicoP_(p) };
}

function referidosGuardar_(body, u, avisos) {
  const d = body.data || {};
  const padrinos = leerP_(hojaPadrinos_(), COL_PADRINOS);
  const pad = padrinos.find(x => String(x.id) === String(d.padrino_id));
  if (!pad || pad.estado === 'baja') return { ok: false, error: 'padrino_invalido' };
  const asesor = txtP_(d.asesor) || pad.asesor || u.nombre;
  if (!esSupervision_(u) && asesor !== u.nombre) return { ok: false, error: 'sin_permiso' };
  return altaReferido_(pad, d, asesor, { nombre: u.nombre, desdeTarjeta: false }, avisos);
}

// Alta de un referido (desde el Hub o desde la tarjeta del padrino): crea el lead en el CRM y la fila en «Referidos»
function altaReferido_(pad, d, asesor, quien, avisos) {
  const cliente = txtP_(d.cliente).slice(0, 80), tel = telP_(d.telefono);
  if (!cliente) return { ok: false, error: 'falta_nombre' };
  if (tel.length < 10 || tel.length > 11) return { ok: false, error: 'falta_telefono' };
  if (tel === telP_(pad.telefono)) return { ok: false, error: 'autorreferido' };
  const sistema = SISTEMAS_PLAN.indexOf(d.sistema) > -1 ? d.sistema : '';
  const shR = hojaReferidos_(), refs = leerP_(shR, COL_REFERIDOS);
  // Un referido, un padrino: el primero que lo trae
  const ya = refs.find(r => telP_(r.telefono) === tel && r.estado !== 'baja');
  if (ya) return { ok: false, error: 'referido_existe', detalle: quien.desdeTarjeta ? '' : ya.cliente + ' (padrino ' + ya.padrino_codigo + ')' };
  // Si ya estaba cargado como lead en el CRM, no suma (regla de duplicados)
  const leadPrevio = leerHoja_(HOJAS.leads).find(l => telP_(l.telefono) === tel);
  if (leadPrevio) return { ok: false, error: 'lead_existe', detalle: quien.desdeTarjeta ? '' : leadPrevio.cliente + ' · ' + (leadPrevio.asignado_a || '') };
  const interes = txtP_(d.interes).slice(0, 60), notas = txtP_(d.notas).slice(0, 300);
  // Lo que carga el padrino entra con plazo de contacto (2 h dentro del horario comercial); lo que carga el asesor, como lead propio
  const plazo = quien.desdeTarjeta ? plazoReferido_(new Date()) : null;
  const shL = obtenerHoja_(HOJAS.leads), hL = asegurarColumnas_(shL, COLUMNAS[HOJAS.leads]);
  const lead = { id: String(Date.now()), cliente: cliente, telefono: tel, interes: interes || (sistema ? 'Plan ' + sistema : ''), origen: 'Referido',
    asignado_a: asesor, fecha_asignacion: plazo ? plazo.fecha : hoyP_(), hora_limite: plazo ? plazo.hora : '', estado: 'pendiente', resultado: '', hora_contacto: '',
    notas: ('Referido por ' + pad.nombre + ' (padrino ' + pad.codigo + ')' + (quien.desdeTarjeta ? ' · lo cargó el padrino desde su tarjeta' : '') + (notas ? ' · ' + notas : '')).slice(0, 500) };
  shL.appendRow(filaSegura_(hL.map(h => valorParaCelda_(h, h === 'actualizado' ? new Date() : lead[h]))));
  if (asesor !== quien.nombre) avisos.push(() => avisarLeadAsignado_(lead, { nombre: quien.desdeTarjeta ? 'el padrino ' + pad.nombre + ' desde su tarjeta' : quien.nombre }));
  const r = { id: 'R' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), padrino_id: pad.id, padrino_codigo: pad.codigo, cliente: cliente, telefono: tel,
    interes: interes, sistema: sistema, asesor: asesor, estado: 'camino', nro_contrato: '', lead_id: lead.id, alta: hoyP_(), notas: notas, cargado_por: quien.desdeTarjeta ? 'padrino' : quien.nombre };
  escribirP_(shR, COL_REFERIDOS, -1, r);
  logP_({ nombre: quien.desdeTarjeta ? 'Padrino ' + pad.codigo : quien.nombre }, 'alta_referido', cliente + ' → padrino ' + pad.codigo + (quien.desdeTarjeta ? ' (desde la tarjeta)' : ''));
  return { ok: true, referido: r, lead_id: lead.id };
}
// Plazo para contactar un referido que cargó el padrino: 2 h; fuera de 9 a 20 h, a las 11 del día hábil siguiente
function plazoReferido_(ahora) {
  const tz = Session.getScriptTimeZone(), f = (d, p) => Utilities.formatDate(d, tz, p);
  let lim = new Date(ahora.getTime() + 2 * 3600000);
  const h = Number(f(ahora, 'HH'));
  if (h >= 18 || h < 9) {
    lim = new Date(ahora.getTime() + (h >= 18 ? 86400000 : 0));
    while (['6', '7'].indexOf(f(lim, 'u')) > -1) lim = new Date(lim.getTime() + 86400000);
    return { fecha: f(lim, 'yyyy-MM-dd'), hora: '11:00' };
  }
  return { fecha: f(lim, 'yyyy-MM-dd'), hora: f(lim, 'HH:mm') };
}
// El cliente carga un referido desde su tarjeta (sin sesión: con su código y su llave). Máximo 5 por día.
function paseReferido_(body, avisos) {
  const codigo = txtP_(body.c).toUpperCase(), llave = txtP_(body.k);
  if (!codigo || llave.length < 20) return { ok: false, error: 'pase_invalido' };
  const pad = leerP_(hojaPadrinos_(), COL_PADRINOS).find(x => x.codigo === codigo);
  if (!pad || !pad.llave || !iguales_(String(pad.llave), llave)) return { ok: false, error: 'pase_invalido' };
  if (pad.estado === 'baja') return { ok: false, error: 'pase_baja' };
  if (!body.acepta) return { ok: false, error: 'falta_consentimiento' };
  const cache = CacheService.getScriptCache(), clave = 'pref_' + pad.codigo + '_' + hoyP_(), n = Number(cache.get(clave) || 0);
  if (n >= 5) return { ok: false, error: 'demasiados' };
  const r = altaReferido_(pad, { cliente: body.cliente, telefono: body.telefono, interes: body.interes, notas: body.notas }, pad.asesor, { nombre: '', desdeTarjeta: true }, avisos);
  if (r.ok) cache.put(clave, String(n + 1), 21600);
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}

function referidosEstado_(body, u) {
  const sh = hojaReferidos_(), refs = leerP_(sh, COL_REFERIDOS);
  const r = refs.find(x => String(x.id) === String(body.id));
  if (!r) return { ok: false, error: 'no_encontrado' };
  const nuevo = String(body.estado || ''), sup = esSupervision_(u);
  if (ESTADOS_REFERIDO.indexOf(nuevo) < 0 && nuevo !== 'baja') return { ok: false, error: 'estado_invalido' };
  if (ESTADOS_SOLO_SUPERVISION.indexOf(nuevo) > -1 && !sup) return { ok: false, error: 'solo_supervision' };
  if (!sup && r.asesor !== u.nombre) return { ok: false, error: 'sin_permiso' };
  if (r.estado === 'baja') return { ok: false, error: 'referido_baja' };
  if (nuevo !== 'baja') {
    const iA = ESTADOS_REFERIDO.indexOf(r.estado), iN = ESTADOS_REFERIDO.indexOf(nuevo);
    if (iN !== iA + 1 && !(sup && body.corregir)) return { ok: false, error: 'orden_invalido' }; // se avanza de a un paso
  } else if (ESTADOS_REFERIDO.indexOf(r.estado) >= 3) return { ok: false, error: 'baja_tarde' }; // pasada la cuota 3 los puntos ya están ganados
  if (body.sistema && SISTEMAS_PLAN.indexOf(body.sistema) > -1) r.sistema = body.sistema;
  if (body.nro_contrato) r.nro_contrato = txtP_(body.nro_contrato).slice(0, 20);
  if (nuevo === 'firmo' && !r.sistema) return { ok: false, error: 'falta_sistema' };
  const campoFecha = { entrevista: 'fecha_entrevista', firmo: 'fecha_firma', cuota3: 'fecha_cuota3', retiro: 'fecha_retiro', baja: 'fecha_baja' }[nuevo];
  const antes = r.estado;
  r.estado = nuevo; if (campoFecha) r[campoFecha] = hoyP_();
  escribirP_(sh, COL_REFERIDOS, r._fila, r);
  logP_(u, 'estado_referido', r.cliente + ': ' + antes + ' → ' + nuevo + (r.nro_contrato ? ' · contrato ' + r.nro_contrato : ''));
  return { ok: true, referido: publicoP_(r) };
}

function nuevaLlave_() { return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8); }

// Lo que ve el cliente en su tarjeta: sus datos de puntos y sus referidos solo con nombre de pila. Nada de teléfonos ni datos de otros.
function paseCliente_(codigo, llave) {
  codigo = txtP_(codigo).toUpperCase(); llave = txtP_(llave);
  if (!codigo || llave.length < 20) return { ok: false, error: 'pase_invalido' };
  const p = leerP_(hojaPadrinos_(), COL_PADRINOS).find(x => x.codigo === codigo);
  if (!p || !p.llave || !iguales_(String(p.llave), llave)) return { ok: false, error: 'pase_invalido' };
  if (p.estado === 'baja') return { ok: false, error: 'pase_baja' };
  const refs = leerP_(hojaReferidos_(), COL_REFERIDOS).filter(r => String(r.padrino_id) === String(p.id));
  const pila = (n) => String(n || '').trim().split(/\s+/)[0] || 'Referido';
  const ase = leerHoja_(HOJAS.personal).find(x => mismoNombre_(x.nombre, p.asesor) && String(x.estado) === 'Activo');
  const telAse = ase ? telP_(ase.telefono) : '';
  return {
    ok: true,
    padrino: { id: p.id, codigo: p.codigo, nombre: p.nombre, cumple: p.cumple, alta: p.alta, cuotas_al_dia: p.cuotas_al_dia, retiro: p.retiro, fecha_retiro: p.fecha_retiro, resena: p.resena, fecha_resena: p.fecha_resena, estado: p.estado, asesor: p.asesor, asesor_tel: telAse.length === 10 ? telAse : '' },
    referidos: refs.map(r => ({ padrino_id: r.padrino_id, cliente: pila(r.cliente), sistema: r.sistema, estado: r.estado, alta: r.alta, fecha_entrevista: r.fecha_entrevista, fecha_firma: r.fecha_firma, fecha_cuota3: r.fecha_cuota3, fecha_retiro: r.fecha_retiro })),
    canjes: leerP_(hojaCanjes_(), COL_CANJES).filter(c => String(c.padrino_id) === String(p.id)).map(c => ({ id: c.id, padrino_id: c.padrino_id, premio: c.premio, puntos: Number(c.puntos) || 0, estado: c.estado, fecha: c.fecha, fecha_resuelto: c.fecha_resuelto })),
    canjes_desde: CANJES_DESDE,
    servidor: new Date().toISOString()
  };
}

// ── Padrinos: sincronización con el CRM ─────────────────────────────
// Cuando una entrevista del CRM es de un referido (por lead_id o, si no, por nombre y asesor), avanza su estado:
// entrevista realizada → «Entrevista»; venta cerrada con N.º de contrato → «Firmó» (con contrato y sistema según el plan). Nunca retrocede.
function sincronizarReferidoAgenda_(a) {
  const realizada = String(a.estado) === 'realizado', venta = String(a.resultado) === 'venta' && txtP_(a.nro_contrato);
  if (!realizada && !venta) return;
  const ss = SpreadsheetApp.getActiveSpreadsheet(); if (!ss.getSheetByName(HOJA_REFERIDOS)) return;
  const sh = hojaReferidos_(), refs = leerP_(sh, COL_REFERIDOS).filter(r => r.estado !== 'baja');
  let r = a.lead_id ? refs.find(x => String(x.lead_id) === String(txtP_(a.lead_id))) : null;
  if (r && String(r.asesor) !== String(a.asesor)) { // solo si el lead es suyo o se lo pactaron a su nombre
    const lead = leerHoja_(HOJAS.leads).find(l => String(l.id) === String(r.lead_id)), de = lead ? String(lead.asignado_a) : '';
    if (!de || (de !== String(a.asesor) && de !== String(a.pactado_por || ''))) return;
  }
  if (!r) r = refs.find(x => ESTADOS_REFERIDO.indexOf(x.estado) < 2 && String(x.asesor) === String(a.asesor) && mismoCliente_(x.cliente, a.cliente));
  if (!r) return;
  const i = ESTADOS_REFERIDO.indexOf(r.estado), hoy = hoyP_(), antes = r.estado;
  if (venta && i < 2) {
    const plan = leerPrecios_().filter(p => String(p.codigo).toUpperCase() === txtP_(a.codigo_plan).toUpperCase())[0];
    const ap = plan ? parseInt(plan.apertura, 10) : NaN;
    if (!r.sistema && (ap === 10 || ap === 5)) r.sistema = ap === 10 ? '10 adelantos' : '5 adelantos';
    if (!r.fecha_entrevista) r.fecha_entrevista = hoy;
    r.estado = 'firmo'; r.fecha_firma = hoy; r.nro_contrato = txtP_(a.nro_contrato).slice(0, 20);
  } else if (realizada && i < 1) { r.estado = 'entrevista'; r.fecha_entrevista = hoy; }
  if (r.estado === antes) return;
  escribirP_(sh, COL_REFERIDOS, r._fila, r);
  logP_({ nombre: 'CRM' }, 'estado_referido', r.cliente + ': ' + antes + ' → ' + r.estado + ' (desde el CRM' + (r.nro_contrato ? ', contrato ' + r.nro_contrato : '') + ')');
}

// ── Padrinos: eliminar (solo Gerente Comercial; copia en «Eliminados») ──
function padrinosEliminar_(body, u) {
  if (!esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  const shP = hojaPadrinos_(), pads = leerP_(shP, COL_PADRINOS), p = pads.find(x => String(x.id) === String(body.id));
  if (!p) return { ok: true, ya_no_existe: true };
  const shR = hojaReferidos_(), refs = leerP_(shR, COL_REFERIDOS).filter(r => String(r.padrino_id) === String(p.id));
  const shC = hojaCanjes_(), canjes = leerP_(shC, COL_CANJES).filter(c => String(c.padrino_id) === String(p.id));
  archivarEliminado_('Padrinos', Object.assign(publicoP_(p), { cliente: p.nombre, llave: '' }), u);
  refs.forEach(r => archivarEliminado_('Referidos', publicoP_(r), u));
  canjes.forEach(c => archivarEliminado_('Canjes', Object.assign(publicoP_(c), { cliente: p.nombre }), u));
  refs.map(r => r._fila).sort((a, b) => b - a).forEach(f => shR.deleteRow(f));
  canjes.map(c => c._fila).sort((a, b) => b - a).forEach(f => shC.deleteRow(f));
  shP.deleteRow(p._fila);
  logP_(u, 'eliminar_padrino', p.codigo + ' · ' + p.nombre + ' (' + refs.length + ' referidos)');
  return { ok: true, referidos: refs.length };
}

// ── Padrinos: canjes ──────────────────────────────────────────────
// Se habilitan desde esta fecha (3 meses del lanzamiento). Cambiar acá y en padrinos-core.js.
const CANJES_DESDE = '2027-02-18';
const HOJA_CANJES = 'Canjes';
const COL_CANJES = ['id', 'padrino_id', 'padrino_codigo', 'premio_id', 'premio', 'puntos', 'estado', 'fecha', 'resuelto_por', 'fecha_resuelto', 'notas', 'actualizado'];
const MAX_CANJES_PENDIENTES = 3;
function hojaCanjes_() { return hojaContratos_(HOJA_CANJES, COL_CANJES); }
// El cliente pide un premio desde su tarjeta. Gerencia lo aprueba en el Hub, donde ve si le alcanzan los puntos.
function paseCanje_(body) {
  const codigo = txtP_(body.c).toUpperCase(), llave = txtP_(body.k);
  const pad = leerP_(hojaPadrinos_(), COL_PADRINOS).find(x => x.codigo === codigo);
  if (!pad || !pad.llave || !iguales_(String(pad.llave), llave)) return { ok: false, error: 'pase_invalido' };
  if (pad.estado === 'baja') return { ok: false, error: 'pase_baja' };
  if (hoyP_() < CANJES_DESDE) return { ok: false, error: 'canjes_no_habilitados' };
  // El premio y sus puntos salen del catálogo del servidor, nunca de lo que manda la tarjeta (no se puede pedir un premio por menos puntos)
  const motor = motorPadrinos_(), def = motor.PREMIOS.find(x => x.id === txtP_(body.premio_id));
  if (!def) return { ok: false, error: 'premio_invalido' };
  const premio = def.t, puntos = def.p;
  const sh = hojaCanjes_(), todos = leerP_(sh, COL_CANJES), pend = todos.filter(c => String(c.padrino_id) === String(pad.id) && c.estado === 'pendiente');
  if (pend.length >= MAX_CANJES_PENDIENTES) return { ok: false, error: 'demasiados_pendientes' };
  // Mismo cálculo que ve el cliente en su tarjeta: puntos disponibles, nivel y requisitos del premio
  const calc = motor.calcular(pad, leerP_(hojaReferidos_(), COL_REFERIDOS), todos, hoyP_());
  const no = motor.motivoNoCanje(def, calc, pad, CANJES_DESDE, hoyP_());
  const faltaRequisito = (def.req === 'retiro' && pad.retiro !== 'si') || (def.req === 'padrino' && calc.li < 1);
  if (no) return { ok: false, error: faltaRequisito ? 'premio_no_disponible' : 'sin_puntos', motivo: no };
  const c = { id: 'K' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), padrino_id: pad.id, padrino_codigo: pad.codigo, premio_id: def.id, premio: premio, puntos: puntos, estado: 'pendiente', fecha: hoyP_(), notas: '' };
  escribirP_(sh, COL_CANJES, -1, c);
  logP_({ nombre: 'Padrino ' + pad.codigo }, 'pedido_canje', premio + ' · ' + puntos + ' pts');
  try { enviarA_([pad.asesor].concat(gerentes_()).filter((v, i, a) => v && a.indexOf(v) === i), '🎁 <b>Pedido de canje · Padrinos X5</b>\n\n<b>' + esc_(pad.nombre) + '</b> (' + esc_(pad.codigo) + ')\n' + esc_(premio) + ' · ' + puntos + ' puntos', HUB_URL + 'padrinos.html', 'Ver en el Hub'); } catch (e) {}
  return { ok: true };
}
// ══ Motor de puntos de Padrinos X5 ══════════════════════════════════
// COPIA EXACTA de padrinos-core.js (lo que ve el cliente en su tarjeta). Si cambiás reglas o premios allá, copialos acá:
// la prueba apps-script/test/padrinos.test.js avisa si las dos copias no coinciden.
function motorPadrinos_() {
  const window = {};
// ── inicio de la copia ──
  'use strict';
  const R = {
    entrevista: 10, firma: 100, cuota3: 50, retiroRef: 100, bienvenida: 20, racha: 30, rachaCada: 6, retiroPropio: 150, cumple: 50, resena: 20,
    mult: { '10 adelantos': 1, '5 adelantos': 1.5, 'Entrega programada': 2 },
    niveles: [{ n: 'Cliente X5', min: 0, x: 1 }, { n: 'Padrino', min: 1, x: 1 }, { n: 'Padrino Oro', min: 3, x: 1.25 }, { n: 'Embajador X5', min: 6, x: 1.5 }],
    mesesVence: 12, avisoVenceDias: 30,
    canjesDesde: '2027-02-18'   // igual que CANJES_DESDE en Code.gs
  };
  // req: null (todos) · 'retiro' (ya retiró su vehículo) · 'padrino' (nivel Padrino o más)
  const PREMIOS = [
    { id: 'gangas', t: 'Voucher de Gangas Club', d: 'En un comercio aliado', p: 50, req: null },
    { id: 'lavado', t: 'Lavado completo', d: 'Para quien ya retiró su vehículo', p: 80, req: 'retiro' },
    { id: 'kit', t: 'Kit de seguridad', d: 'Matafuego, balizas y botiquín · quien ya retiró', p: 120, req: 'retiro' },
    { id: 'cuota', t: 'Bonificación en una cuota', d: 'Desde nivel Padrino', p: 150, req: 'padrino' },
    { id: 'sellado', t: 'Sellado bonificado', d: 'Si contrata otro plan', p: 200, req: null },
    { id: 'polarizado', t: 'Polarizado', d: 'Para quien ya retiró su vehículo', p: 250, req: 'retiro' }
  ];
  const EST = ['camino', 'entrevista', 'firmo', 'cuota3', 'retiro'];
  const EST_TXT = { camino: 'En camino', entrevista: 'Entrevista', firmo: 'Firmó', cuota3: 'Cuota 3', retiro: 'Retiró', baja: 'Baja' };
  const CANJE_TXT = { pendiente: 'Pedido · esperando aprobación', aprobado: 'Aprobado · coordiná la entrega con tu asesor', entregado: 'Entregado', rechazado: 'Rechazado · se devolvieron los puntos' };
  const CANJE_CUENTA = ['pendiente', 'aprobado', 'entregado'];

  const z = (x) => String(x).padStart(2, '0');
  const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
  const limpia = (v) => String(v || '').replace(/[<>"'&`]/g, '');
  const iso = (v) => limpia(v).split('T')[0];
  const fechaLarga = (v) => { const s = iso(v).split('-'); return s.length === 3 ? `${s[2]}/${s[1]}/${s[0]}` : limpia(v); };
  const fechaCorta = (v) => { const s = iso(v).split('-'); return s.length === 3 ? `${s[2]}/${s[1]}` : limpia(v); };
  const masMeses = (f, n) => { const [a, m, d] = iso(f).split('-').map(Number); const x = new Date(Date.UTC(a, m - 1 + n, d)); return x.toISOString().slice(0, 10); };
  const masDias = (f, n) => { const [a, m, d] = iso(f).split('-').map(Number); return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10); };
  function multNivel(k) { let x = 1; R.niveles.forEach(l => { if (k >= l.min) x = l.x; }); return x; }
  function cumples(alta, cumple, hoy) {
    if (!cumple || !/^\d{4}-\d{2}-\d{2}/.test(cumple)) return [];
    const md = cumple.slice(5, 10), desde = iso(alta) || hoy, out = [];
    for (let a = Number(desde.slice(0, 4)); a <= Number(hoy.slice(0, 4)); a++) { const f = a + '-' + md; if (f >= desde && f <= hoy) out.push(f); }
    return out;
  }

  /* p = padrino; referidos y canjes = listas completas (se filtran los suyos); hoy opcional (YYYY-MM-DD).
     Devuelve { refs (con _pts y _pend), ok, av, pe, own, li, ganados, canjeados, vencidos, porVencer {pts, fecha}, movimientos } */
  function calcular(p, referidos, canjes, hoy) {
    hoy = hoy || hoyISO();
    const mesCumple = p.cumple && /^\d{4}-\d{2}/.test(p.cumple) ? p.cumple.slice(5, 7) : '';
    const movs = [];
    const sumar = (fecha, pts, motivo, ref, sinDoble) => {
      fecha = iso(fecha) || iso(p.alta) || hoy;
      const doble = !sinDoble && mesCumple && fecha.slice(5, 7) === mesCumple;
      const m = { fecha, pts: doble ? pts * 2 : pts, motivo: motivo + (doble ? ' (doble por cumpleaños)' : ''), doble };
      movs.push(m); if (ref) ref._pts += m.pts; return m;
    };
    const refs = (referidos || []).filter(r => String(r.padrino_id) === String(p.id));
    const ok = refs.filter(r => EST.indexOf(r.estado) >= 3).sort((a, b) => String(a.fecha_cuota3 || a.alta).localeCompare(String(b.fecha_cuota3 || b.alta)));
    let pe = 0;
    refs.forEach(r => {
      r._pts = 0; r._pend = 0; if (r.estado === 'baja') return;
      const i = EST.indexOf(r.estado), m = R.mult[r.sistema] || 1, k = ok.indexOf(r), L = multNivel(k >= 0 ? k : ok.length);
      const nom = String(r.cliente || 'Referido').split(/\s+/)[0];
      if (i >= 1) sumar(r.fecha_entrevista || r.alta, R.entrevista, 'Entrevista de ' + nom, r);
      if (i === 2) r._pend += Math.round(R.firma * m * L);
      if (i >= 3) sumar(r.fecha_cuota3 || r.alta, Math.round((R.firma + R.cuota3) * m * L), 'Plan de ' + nom + ' (cuota 3)', r);
      if (i >= 4) sumar(r.fecha_retiro || r.alta, R.retiroRef, 'Retiro de ' + nom, r);
      pe += r._pend;
    });
    const cuotas = Number(p.cuotas_al_dia) || 0, rachas = Math.floor(cuotas / R.rachaCada);
    const own = [];
    const fila = (t, d, v, extra) => own.push(Object.assign({ t, d, v }, extra || {}));
    let m = sumar(p.alta, R.bienvenida, 'Bienvenida'); fila('Bienvenida', 'Alta el ' + fechaLarga(p.alta), m.pts);
    let vR = 0; if (rachas) { m = sumar(hoy, rachas * R.racha, 'Cuotas al día', null, true); vR = m.pts; }
    fila('Cuotas al día', cuotas + ' seguidas · faltan ' + (R.rachaCada - cuotas % R.rachaCada) + ' para el próximo premio', vR);
    let vRet = 0; if (p.retiro === 'si') { m = sumar(p.fecha_retiro || hoy, R.retiroPropio, 'Retiro del vehículo'); vRet = m.pts; }
    fila('Retiro del vehículo', p.retiro === 'si' ? 'Retirado el ' + fechaLarga(p.fecha_retiro) + ' · un nivel más' : 'Al retirar: +150 y un nivel más', vRet);
    const cs = cumples(p.alta, p.cumple, hoy); cs.forEach(f => sumar(f, R.cumple, 'Regalo de cumpleaños', null, true));
    fila('Cumpleaños', p.cumple ? fechaCorta(p.cumple) + (mesCumple ? ' · ese mes tus puntos valen doble' : '') : 'Sin fecha cargada', cs.length * R.cumple);
    let vRes = 0; if (p.resena === 'si') { m = sumar(p.fecha_resena || p.alta, R.resena, 'Reseña en Google'); vRes = m.pts; }
    fila('Reseña en Google', p.resena === 'si' ? 'Cargada' : 'Con foto de la entrega', vRes);

    // Canjes: los pedidos, aprobados y entregados descuentan; los rechazados no
    const susCanjes = (canjes || []).filter(c => String(c.padrino_id) === String(p.id));
    const canjeados = susCanjes.filter(c => CANJE_CUENTA.indexOf(c.estado) > -1).reduce((t, c) => t + (Number(c.puntos) || 0), 0);
    // Vencimiento: los canjes consumen primero los puntos más viejos; lo que queda y tiene más de 12 meses, vence
    const lotes = movs.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).map(x => ({ fecha: x.fecha, resto: x.pts }));
    let porConsumir = canjeados;
    lotes.forEach(l => { const u = Math.min(l.resto, porConsumir); l.resto -= u; porConsumir -= u; });
    let av = 0, vencidos = 0, pvPts = 0, pvFecha = '';
    const limiteAviso = masDias(hoy, R.avisoVenceDias);
    lotes.forEach(l => {
      if (!l.resto) return;
      const vence = masMeses(l.fecha, R.mesesVence);
      if (vence <= hoy) { vencidos += l.resto; return; }
      av += l.resto;
      if (vence <= limiteAviso) { pvPts += l.resto; if (!pvFecha || vence < pvFecha) pvFecha = vence; }
    });
    const ganados = movs.reduce((t, x) => t + x.pts, 0);
    let li = 0; R.niveles.forEach((l, i) => { if (ok.length >= l.min) li = i; });
    if (p.retiro === 'si') li = Math.min(li + 1, R.niveles.length - 1);
    return { refs, ok: ok.length, av: Math.max(0, av), pe, own, li, ganados, canjeados, vencidos, deficit: porConsumir, porVencer: { pts: pvPts, fecha: pvFecha }, movimientos: movs, canjes: susCanjes };
  }
  /* ¿Puede pedir este premio? Devuelve '' si puede, o el motivo */
  function motivoNoCanje(premio, c, p, desde, hoy) {
    hoy = hoy || hoyISO(); desde = desde || R.canjesDesde;
    if (hoy < desde) return 'Los canjes se habilitan el ' + fechaLarga(desde);
    if (premio.req === 'retiro' && p.retiro !== 'si') return 'Disponible cuando retires tu vehículo';
    if (premio.req === 'padrino' && c.li < 1) return 'Disponible desde nivel Padrino';
    if (c.av < premio.p) return 'Te faltan ' + (premio.p - c.av) + ' puntos';
    return '';
  }
  window.Padrinos = { R, PREMIOS, EST, EST_TXT, CANJE_TXT, calcular, motivoNoCanje, multNivel, fechaLarga, fechaCorta };
// ── fin de la copia ──
  return window.Padrinos;
}

// Gerencia aprueba, rechaza o marca entregado un canje
function canjeResolver_(body, u) {
  if (!esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  const accion = String(body.estado || '');
  if (['aprobado', 'rechazado', 'entregado'].indexOf(accion) < 0) return { ok: false, error: 'estado_invalido' };
  const sh = hojaCanjes_(), c = leerP_(sh, COL_CANJES).find(x => String(x.id) === String(body.id));
  if (!c) return { ok: false, error: 'no_encontrado' };
  const permitido = { pendiente: ['aprobado', 'rechazado'], aprobado: ['entregado', 'rechazado'] }[c.estado] || [];
  if (permitido.indexOf(accion) < 0) return { ok: false, error: 'orden_invalido' };
  c.estado = accion; c.resuelto_por = u.nombre; c.fecha_resuelto = hoyP_(); if (body.notas) c.notas = txtP_(body.notas).slice(0, 200);
  escribirP_(sh, COL_CANJES, c._fila, c);
  logP_(u, 'canje_' + accion, c.padrino_codigo + ' · ' + c.premio + ' · ' + c.puntos + ' pts');
  return { ok: true, canje: publicoP_(c) };
}


// ══════════════════════════════════════════════════════════════════
//  REASIGNACIÓN AL PASAR A INACTIVO (v2.13)
//  Cuando en «Personal» alguien deja de estar Activo, lo que tenía en curso pasa a su jefe inmediato
//  (reporta_a; si el jefe tampoco está activo, sube un nivel; si no hay nadie, al Gerente Comercial):
//   - Leads abiertos (pendiente, esperando horario, entrevista pactada, en seguimiento; nunca ventas).
//   - Entrevistas pendientes o realizadas «en seguimiento» (las ventas cerradas quedan con quien vendió).
//   - Padrinos activos y referidos que todavía no firmaron.
//  Deja una nota en cada registro y avisa al jefe por Telegram. Corre sola cada 10 minutos (revisarTelegram).
// ══════════════════════════════════════════════════════════════════
const ESTADOS_LEAD_ABIERTOS = ['pendiente', 'esperando_horario', 'entrevista_pactada', 'en_seguimiento'];

function destinoInactivo_(nombre, gente) {
  const por = {}; gente.forEach(p => { por[p.nombre] = p; });
  let actual = por[nombre]; const vistos = {};
  while (actual && actual.reporta_a && !vistos[actual.reporta_a]) {
    vistos[actual.reporta_a] = true;
    const jefe = por[actual.reporta_a];
    if (jefe && String(jefe.estado) === 'Activo') return jefe.nombre;
    actual = jefe;
  }
  const g = gente.find(p => String(p.estado) === 'Activo' && p.rol === 'Gerente Comercial');
  return g ? g.nombre : '';
}

function reasignarInactivos_() {
  asegurarColumnas_(obtenerHoja_(HOJAS.personal), ['telefono']);
  const gente = leerHoja_(HOJAS.personal);
  const destino = {};
  gente.forEach(p => { if (p.nombre && p.estado && String(p.estado) !== 'Activo') { const d = destinoInactivo_(p.nombre, gente); if (d && d !== p.nombre) destino[p.nombre] = d; } });
  const total = { leads: 0, entrevistas: 0, padrinos: 0, referidos: 0 };
  if (!Object.keys(destino).length) return total;
  const marca = '[' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM') + ' reasignado: ';
  const resumen = {}; // jefe → { inactivo → { leads, entrevistas, padrinos, referidos } }
  const sumar = (jefe, de, k) => { resumen[jefe] = resumen[jefe] || {}; const r = resumen[jefe][de] = resumen[jefe][de] || { leads: 0, entrevistas: 0, padrinos: 0, referidos: 0 }; r[k]++; total[k]++; };
  const limpio = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();

  const pasar = (nombreHoja, colPersona, abierto, tipo) => {
    const sheet = obtenerHoja_(nombreHoja);
    const headers = asegurarColumnas_(sheet, COLUMNAS[nombreHoja]);
    const data = sheet.getDataRange().getValues();
    const iP = headers.indexOf(colPersona), iN = headers.indexOf('notas'), iA = headers.indexOf('actualizado');
    for (let r = 1; r < data.length; r++) {
      const quien = limpio(data[r][iP]), jefe = destino[quien];
      if (!jefe) continue;
      const fila = {}; headers.forEach((h, i) => { fila[h] = limpio(data[r][i]); });
      if (!abierto(fila)) continue;
      sheet.getRange(r + 1, iP + 1).setValue(celdaSegura_(jefe));
      if (iN > -1) sheet.getRange(r + 1, iN + 1).setValue(celdaSegura_((fila.notas ? fila.notas + ' ' : '') + marca + quien + ' quedó inactivo]'));
      if (iA > -1) sheet.getRange(r + 1, iA + 1).setValue(new Date());
      sumar(jefe, quien, tipo);
    }
  };
  pasar(HOJAS.leads, 'asignado_a', l => ESTADOS_LEAD_ABIERTOS.indexOf(l.estado || 'pendiente') > -1 && l.resultado !== 'venta', 'leads');
  pasar(HOJAS.agenda, 'asesor', a => (a.estado || 'pendiente') === 'pendiente' || (a.estado === 'realizado' && a.resultado === 'seguimiento'), 'entrevistas');

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSheetByName(HOJA_PADRINOS)) {
    const shP = hojaPadrinos_();
    leerP_(shP, COL_PADRINOS).forEach(p => {
      const jefe = destino[limpio(p.asesor)]; if (!jefe || p.estado === 'baja') return;
      const de = limpio(p.asesor); p.asesor = jefe; escribirP_(shP, COL_PADRINOS, p._fila, p); sumar(jefe, de, 'padrinos');
      logP_({ nombre: 'Hub' }, 'reasignar_padrino', p.codigo + ': ' + de + ' (inactivo) → ' + jefe);
    });
  }
  if (ss.getSheetByName(HOJA_REFERIDOS)) {
    const shR = hojaReferidos_();
    leerP_(shR, COL_REFERIDOS).forEach(r => {
      const jefe = destino[limpio(r.asesor)]; if (!jefe || ['camino', 'entrevista'].indexOf(r.estado) < 0) return;
      const de = limpio(r.asesor); r.asesor = jefe; escribirP_(shR, COL_REFERIDOS, r._fila, r); sumar(jefe, de, 'referidos');
      logP_({ nombre: 'Hub' }, 'reasignar_referido', r.cliente + ': ' + de + ' (inactivo) → ' + jefe);
    });
  }

  Object.keys(resumen).forEach(jefe => {
    const partes = Object.keys(resumen[jefe]).map(de => {
      const r = resumen[jefe][de], det = [];
      if (r.leads) det.push(r.leads + (r.leads === 1 ? ' lead' : ' leads'));
      if (r.entrevistas) det.push(r.entrevistas + (r.entrevistas === 1 ? ' entrevista' : ' entrevistas'));
      if (r.padrinos) det.push(r.padrinos + (r.padrinos === 1 ? ' padrino' : ' padrinos'));
      if (r.referidos) det.push(r.referidos + (r.referidos === 1 ? ' referido' : ' referidos'));
      return '👤 <b>' + esc_(de) + '</b>: ' + det.join(', ');
    });
    const html = '🔁 <b>Te pasaron trabajo de un asesor inactivo</b>\n\n' + partes.join('\n') + '\n\nQuedaron a tu nombre en el Hub. Reasignalos a quien corresponda.';
    try { enviarA_([jefe], html, HUB_URL + 'crm.html?tab=leads', 'Abrir el Hub'); } catch (e) { console.warn('aviso reasignación: ' + e); }
  });
  console.log('Reasignación por inactivos: ' + JSON.stringify(total));
  return total;
}

// Ejecutar a mano desde Apps Script si no querés esperar los 10 minutos
// (si el Hub está ocupado con otra tarea, espera hasta 1 minuto y después corre igual: mover registros dos veces no hace daño)
function reasignarInactivos() {
  const lock = LockService.getScriptLock(), tengo = lock.tryLock(60000);
  if (!tengo) console.warn('El Hub estaba ocupado; corro la reasignación igual.');
  try { console.log('Resultado: ' + JSON.stringify(reasignarInactivos_())); } finally { if (tengo) lock.releaseLock(); }
}

// =====================================================================
//  RADAR DE USADOS · v2.14
//  Reservas compartidas entre negociadores, retoques de fotos (tapar
//  patentes, carteles y logos), contactos de proveedores y stock propio.
//  Hojas (se crean solas): «RadarReservas», «RadarRetoques», «RadarProveedores».
//  Stock propio: hoja «StockPropio» de esta planilla, o de otra planilla
//  indicando su ID en Propiedades del script → STOCK_PROPIO_ID
//  (y opcionalmente STOCK_PROPIO_HOJA con el nombre de la pestaña).
//  Ver docs/MANUAL-RADAR-RESERVAS.md
// =====================================================================
const RADAR = { reservas: 'RadarReservas', retoques: 'RadarRetoques', proveedores: 'RadarProveedores', propio: 'StockPropio' };
const RADAR_COLS = {
  RadarReservas: ['id', 'auto_id', 'auto', 'agencia', 'precio_x5', 'url', 'negociador', 'cliente', 'telefono', 'notas', 'estado', 'creada', 'vence', 'extendida',
    'proveedor_aviso', 'proveedor_aviso_por', 'cerrada', 'cerrada_por', 'aviso_vence'],
  RadarRetoques: ['id', 'auto_id', 'agencia', 'cajas', 'por', 'fecha'],
  RadarProveedores: ['id', 'nombre', 'whatsapp', 'contacto', 'web'],
  StockPropio: ['id', 'marca', 'modelo', 'version', 'anio', 'km', 'combustible', 'caja', 'color', 'precio', 'moneda', 'fotos', 'estado', 'ubicacion', 'notas', 'alta']
};
// Nombres alternativos de columnas de la planilla de stock propio (se aceptan sin tildes y en minúscula)
const ALIAS_PROPIO = { 'año': 'anio', 'ano': 'anio', 'kilometros': 'km', 'kilómetros': 'km', 'kms': 'km', 'precio venta': 'precio', 'precio de venta': 'precio', 'transmision': 'caja', 'transmisión': 'caja',
  'patente': 'patente', 'dominio': 'patente', 'imagenes': 'fotos', 'imágenes': 'fotos', 'fotos (urls)': 'fotos', 'versión': 'version', 'situacion': 'estado', 'situación': 'estado', 'observaciones': 'notas' };
// Fechas con hora de las reservas: se leen completas (no solo el día)
['creada', 'vence', 'cerrada', 'proveedor_aviso', 'aviso_vence', 'fecha'].forEach(c => { if (CAMPOS_MARCA_TIEMPO.indexOf(c) < 0) CAMPOS_MARCA_TIEMPO.push(c); });
const RESERVA_HORAS_DEF = 48;
const RESERVA_ACTIVA = 'Activa';

const radarHoras_ = () => Number(PropertiesService.getScriptProperties().getProperty('RESERVA_HORAS')) || RESERVA_HORAS_DEF;
function radarHoja_(n) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(); let sh = ss.getSheetByName(n);
  if (!sh) { sh = ss.insertSheet(n); sh.getRange(1, 1, 1, RADAR_COLS[n].length).setValues([RADAR_COLS[n]]); sh.setFrozenRows(1); }
  asegurarColumnas_(sh, RADAR_COLS[n]); return sh;
}
function radarLeer_(n) { radarHoja_(n); return leerHoja_(n); }
const radarReservaActiva_ = (r, ahora) => r.estado === RESERVA_ACTIVA && (!r.vence || new Date(r.vence) > ahora);
const iso_ = (d) => (d instanceof Date ? d : new Date(d)).toISOString();
const textoHora_ = (d) => Utilities.formatDate(new Date(d), Session.getScriptTimeZone(), 'dd/MM HH:mm');
const waLink_ = (tel, texto) => { const n = String(tel || '').replace(/^'/, '').replace(/\D/g, ''); return n ? 'https://wa.me/' + (n.length <= 10 ? '549' + n : n) + '?text=' + encodeURIComponent(texto) : ''; };

function despacharRadar_(body, u) {
  const a = body.action;
  if (esControl_(u) || esPersonal_(u)) return { ok: false, error: 'sin_permiso' };
  if (a === 'radar_datos') return radarDatos_(u);
  if (esSupervisor_(u) && !esDirector_(u)) return { ok: false, error: 'sin_permiso' }; // el Supervisor solo mira
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  const avisos = [];
  try {
    if (a === 'radar_reservar') return radarReservar_(body, u, avisos);
    if (a === 'radar_liberar' || a === 'radar_vendida') return radarCerrar_(body, u, a === 'radar_vendida' ? 'Vendida' : 'Liberada', avisos);
    if (a === 'radar_extender') return radarExtender_(body, u);
    if (a === 'radar_aviso_proveedor') return radarAvisoProveedor_(body, u);
    if (a === 'radar_retoque') return radarRetoque_(body, u);
    if (a === 'radar_proveedor_guardar') return radarProveedorGuardar_(body, u);
    return { ok: false, error: 'accion_invalida' };
  } finally {
    lock.releaseLock();
    avisos.forEach(fn => { try { fn(); } catch (e) { console.warn('Aviso no enviado: ' + e); } });
  }
}

// En el Radar supervisan (ven clientes de todas las reservas, liberan, extienden, avisan a la agencia y tapan fotos):
// Gerente, Jefe de Ventas, Referente y el Director Comercial General
function radarSupervisa_(u) { return esSupervision_(u) || esDirector_(u); }
function puedeReservar_(u) { return ROLES_RESERVA.indexOf(u.rol) > -1; }
function radarDatos_(u) {
  const ahora = new Date(), sup = radarSupervisa_(u) || esSupervisor_(u), semana = ahora.getTime() - 7 * 864e5;
  const reservas = radarLeer_(RADAR.reservas).filter(r => radarReservaActiva_(r, ahora) || (r.estado === 'Vendida' && new Date(r.cerrada).getTime() > semana))
    .map(r => {
      const mia = r.negociador === u.nombre, x = { id: r.id, auto_id: r.auto_id, auto: r.auto, estado: r.estado === RESERVA_ACTIVA ? 'Activa' : r.estado, negociador: r.negociador, vence: r.vence, creada: r.creada, mia,
        proveedor_aviso: r.proveedor_aviso || '', puedeCerrar: mia || radarSupervisa_(u) };
      if (mia || sup) Object.assign(x, { cliente: r.cliente, telefono: String(r.telefono || '').replace(/^'/, ''), notas: r.notas, agencia: r.agencia, precio_x5: r.precio_x5, url: r.url, extendida: r.extendida });
      return x;
    });
  const retoques = {};
  radarLeer_(RADAR.retoques).forEach(r => { try { retoques[r.id] = JSON.parse(r.cajas || '[]'); } catch (e) {} });
  const proveedores = radarLeer_(RADAR.proveedores).map(p => sup ? { id: p.id, nombre: p.nombre, whatsapp: String(p.whatsapp || '').replace(/^'/, ''), contacto: p.contacto, web: p.web } : { id: p.id, nombre: p.nombre });
  return { ok: true, usuario: { nombre: u.nombre, rol: u.rol }, supervisa: radarSupervisa_(u), gerente: esGerente_(u), reserva: puedeReservar_(u), horas: radarHoras_(), reservas, retoques, proveedores, propio: stockPropio_(), servidor: iso_(ahora) };
}

// Stock propio: misma planilla (pestaña StockPropio) u otra (STOCK_PROPIO_ID). Lee por encabezado, acepta nombres alternativos.
function stockPropio_() {
  const props = PropertiesService.getScriptProperties();
  let sheet = null;
  try {
    const idExt = props.getProperty('STOCK_PROPIO_ID');
    if (idExt) { const libro = SpreadsheetApp.openById(idExt); const n = props.getProperty('STOCK_PROPIO_HOJA'); sheet = n ? libro.getSheetByName(n) : libro.getSheets()[0]; }
    else sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RADAR.propio);
  } catch (e) { console.warn('Stock propio: ' + e); return []; }
  if (!sheet) return [];
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];
  const norm = (h) => { const k = String(h).trim().toLowerCase(); return ALIAS_PROPIO[k] || k.normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  const H = data[0].map(norm), tz = Session.getScriptTimeZone();
  return data.slice(1).filter(f => f.some(c => c !== '' && c !== null)).map((f, i) => {
    const o = {}; H.forEach((h, j) => o[h] = normalizar_(f[j], tz, h));
    const fotos = String(o.fotos || '').split(/[\s|,;]+/).filter(x => /^https?:\/\//.test(x));
    const precio = Number(String(o.precio || '').replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')) || null;
    return { id: 'propio-' + (o.id || (i + 1)), propio: true, agencia: 'propio', tipo: 'auto', marca: String(o.marca || ''), modelo: String(o.modelo || ''), version: String(o.version || ''),
      anio: Number(o.anio) || null, km: o.km === '' || o.km == null ? null : Number(String(o.km).replace(/\D/g, '')), combustible: String(o.combustible || ''), caja: String(o.caja || ''), color: String(o.color || ''),
      precio, moneda: /usd|u\$s|dolar/i.test(String(o.moneda)) ? 'USD' : 'ARS', fotos, estado: String(o.estado || 'Disponible'), ubicacion: String(o.ubicacion || ''), notas: String(o.notas || ''), alta: o.alta ? String(o.alta) : '' };
  }).filter(a => a.marca && a.modelo && !/vendid|baja/i.test(a.estado));
}

function radarReservar_(body, u, avisos) {
  if (!puedeReservar_(u)) return { ok: false, error: 'sin_permiso_reserva' };
  const au = body.auto || {};
  if (!au.id) return { ok: false, error: 'falta_auto' };
  const cliente = String(body.cliente || '').trim();
  if (!cliente) return { ok: false, error: 'falta_cliente' };
  const sheet = radarHoja_(RADAR.reservas), ahora = new Date();
  const existente = leerHoja_(RADAR.reservas).find(r => String(r.auto_id) === String(au.id) && (radarReservaActiva_(r, ahora) || r.estado === 'Vendida'));
  if (existente) return { ok: false, error: existente.estado === 'Vendida' ? 'ya_vendido' : 'ya_reservado', por: existente.negociador, vence: existente.vence };
  const headers = asegurarColumnas_(sheet, RADAR_COLS[RADAR.reservas]);
  const vence = new Date(ahora.getTime() + radarHoras_() * 3600e3);
  const r = { id: Utilities.getUuid(), auto_id: au.id, auto: String(au.desc || '').slice(0, 120), agencia: String(au.agencia || ''), precio_x5: Number(au.precio_x5) || '', url: String(au.url || ''),
    negociador: u.nombre, cliente: cliente.slice(0, 80), telefono: String(body.telefono || '').replace(/[^\d+]/g, ''), notas: String(body.notas || '').slice(0, 300), estado: RESERVA_ACTIVA,
    creada: iso_(ahora), vence: iso_(vence), extendida: '', proveedor_aviso: au.agencia === 'propio' ? 'propio' : '', proveedor_aviso_por: '', cerrada: '', cerrada_por: '', aviso_vence: '' };
  sheet.appendRow(filaSegura_(headers.map(h => valorParaCelda_(h === 'telefono' ? 'telefono' : h, r[h]))));
  avisos.push(() => avisarReserva_(r, 'nueva'));
  return { ok: true, reserva: { id: r.id, auto_id: r.auto_id, vence: r.vence, estado: 'Activa', mia: true } };
}

function radarFila_(id) {
  const sheet = radarHoja_(RADAR.reservas), headers = asegurarColumnas_(sheet, RADAR_COLS[RADAR.reservas]), n = buscarFila_(sheet, id);
  if (n < 0) return null;
  const rango = sheet.getRange(n, 1, 1, headers.length), fila = rango.getValues()[0], r = {};
  headers.forEach((h, i) => r[h] = fila[i] instanceof Date ? iso_(fila[i]) : fila[i]);
  return { r, guardar: () => rango.setValues(filasSeguras_([headers.map(h => valorParaCelda_(h, r[h]))])) };
}

function radarCerrar_(body, u, estado, avisos) {
  const f = radarFila_(body.id);
  if (!f) return { ok: false, error: 'no_encontrado' };
  if (f.r.negociador !== u.nombre && !radarSupervisa_(u)) return { ok: false, error: 'sin_permiso' };
  if (f.r.estado !== RESERVA_ACTIVA) return { ok: false, error: 'no_activa' };
  Object.assign(f.r, { estado, cerrada: iso_(new Date()), cerrada_por: u.nombre });
  f.guardar();
  avisos.push(() => avisarReserva_(f.r, estado === 'Vendida' ? 'vendida' : 'liberada', u));
  return { ok: true };
}

// El negociador puede extender una vez; supervisión, las veces que haga falta
function radarExtender_(body, u) {
  const f = radarFila_(body.id);
  if (!f) return { ok: false, error: 'no_encontrado' };
  const sup = radarSupervisa_(u);
  if (f.r.negociador !== u.nombre && !sup) return { ok: false, error: 'sin_permiso' };
  if (!radarReservaActiva_(f.r, new Date())) return { ok: false, error: 'no_activa' };
  if (f.r.extendida && !sup) return { ok: false, error: 'ya_extendida' };
  f.r.vence = iso_(new Date(new Date(f.r.vence).getTime() + radarHoras_() * 3600e3));
  f.r.extendida = (Number(f.r.extendida) || 0) + 1; f.r.aviso_vence = '';
  f.guardar();
  return { ok: true, vence: f.r.vence };
}

function radarAvisoProveedor_(body, u) {
  if (!radarSupervisa_(u)) return { ok: false, error: 'sin_permiso' };
  const f = radarFila_(body.id);
  if (!f) return { ok: false, error: 'no_encontrado' };
  Object.assign(f.r, { proveedor_aviso: iso_(new Date()), proveedor_aviso_por: u.nombre });
  f.guardar();
  return { ok: true };
}

// Retoques: cajas [x, y, ancho, alto] en proporción de la foto (0 a 1). id = dirección de la foto, o «prov:ID» para todas las fotos de un proveedor
function radarRetoque_(body, u) {
  if (!radarSupervisa_(u)) return { ok: false, error: 'sin_permiso' };
  const id = String(body.foto || '');
  if (!id) return { ok: false, error: 'falta_foto' };
  const cajas = (Array.isArray(body.cajas) ? body.cajas : []).slice(0, 12)
    .map(c => c.slice(0, 4).map(v => Math.max(0, Math.min(1, Math.round(Number(v) * 1000) / 1000))).concat(['pat', 'cartel', 'logo'].indexOf(c[4]) >= 0 ? [c[4]] : []))
    .filter(c => c[2] > 0.005 && c[3] > 0.005); // tipo: pat → placa X5, cartel → cartel rojo X5, logo → desenfocado
  const sheet = radarHoja_(RADAR.retoques), headers = asegurarColumnas_(sheet, RADAR_COLS[RADAR.retoques]), n = buscarFila_(sheet, id);
  const fila = headers.map(h => valorParaCelda_(h, { id, auto_id: body.auto_id || '', agencia: body.agencia || '', cajas: JSON.stringify(cajas), por: u.nombre, fecha: iso_(new Date()) }[h]));
  if (n > 0) sheet.getRange(n, 1, 1, headers.length).setValues(filasSeguras_([fila])); else sheet.appendRow(filaSegura_(fila));
  return { ok: true, cajas };
}

function radarProveedorGuardar_(body, u) {
  if (!esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  const p = body.proveedor || {};
  if (!p.id) return { ok: false, error: 'falta_id' };
  const sheet = radarHoja_(RADAR.proveedores), headers = asegurarColumnas_(sheet, RADAR_COLS[RADAR.proveedores]), n = buscarFila_(sheet, p.id);
  const fila = headers.map(h => valorParaCelda_(h === 'whatsapp' ? 'telefono' : h, h === 'whatsapp' ? String(p.whatsapp || '').replace(/[^\d+]/g, '') : p[h]));
  if (n > 0) sheet.getRange(n, 1, 1, headers.length).setValues(filasSeguras_([fila])); else sheet.appendRow(filaSegura_(fila));
  return { ok: true };
}

/** Lectura pública sin datos personales: qué autos están reservados o vendidos (para la página de stock propio y otras plataformas). */
function radarEstadoPublico_() {
  const ahora = new Date(), semana = ahora.getTime() - 7 * 864e5, L = radarLeer_(RADAR.reservas);
  return { ok: true, reservados: L.filter(r => radarReservaActiva_(r, ahora)).map(r => String(r.auto_id)),
    vendidos: L.filter(r => r.estado === 'Vendida' && new Date(r.cerrada).getTime() > semana).map(r => String(r.auto_id)), servidor: iso_(ahora) };
}

function mensajeProveedor_(r, tipo) {
  const hasta = r.vence ? textoHora_(r.vence) : '';
  if (tipo === 'liberada' || tipo === 'vencida') return `Hola, les escribimos de X5 Argentina. Liberamos la reserva de la unidad ${r.auto}${r.url ? ' (' + r.url + ')' : ''}. ¡Gracias!`;
  if (tipo === 'vendida') return `Hola, les escribimos de X5 Argentina. Confirmamos la operación de la unidad ${r.auto}${r.url ? ' (' + r.url + ')' : ''}. Coordinamos los pasos para avanzar. ¡Gracias!`;
  return `Hola, les escribimos de X5 Argentina. Queremos reservar la unidad ${r.auto}${r.url ? ' (' + r.url + ')' : ''} hasta el ${hasta}. ¿Nos confirman que queda separada? ¡Gracias!`;
}

/** Aviso por Telegram a gerencia y al jefe del negociador, con el botón para escribirle al proveedor por WhatsApp. */
function avisarReserva_(r, tipo, quien) {
  const titulo = { nueva: '🔒 <b>Reserva nueva</b>', liberada: '🔓 <b>Reserva liberada</b>', vendida: '🎉 <b>Unidad vendida</b>', vencida: '⌛ <b>Reserva vencida</b>' }[tipo];
  const prov = r.agencia === 'propio' ? null : radarLeer_(RADAR.proveedores).find(p => String(p.id) === String(r.agencia));
  const nomProv = r.agencia === 'propio' ? 'Stock propio' : (prov && prov.nombre) || r.agencia;
  let html = `${titulo}\n\n🚗 <b>${esc_(r.auto)}</b>\n🏢 ${esc_(nomProv)}${r.precio_x5 ? '\n💰 Precio X5 ' + esc_(moneda_(r.precio_x5)) : ''}\n👤 ${esc_(r.negociador)} · cliente ${esc_(r.cliente)}`;
  if (tipo === 'nueva') html += `\n⏰ Vence: <b>${esc_(textoHora_(r.vence))}</b>`;
  if (quien && quien.nombre !== r.negociador) html += `\n<i>Por ${esc_(quien.nombre)}</i>`;
  let boton = null, txtBoton = null;
  if (r.agencia !== 'propio') {
    const wa = prov && prov.whatsapp ? waLink_(prov.whatsapp, mensajeProveedor_(r, tipo)) : '';
    if (wa) { boton = wa; txtBoton = tipo === 'nueva' ? '💬 Avisar al proveedor' : '💬 Escribir al proveedor'; }
    else if (r.url) { boton = r.url; txtBoton = '🌐 Abrir la publicación'; html += '\n\n<i>Falta el WhatsApp de este proveedor (cargalo en el Radar → Proveedores).</i>'; }
    if (tipo === 'nueva') html += '\n\nAvisá al proveedor y marcá «Proveedor avisado» en el Radar.';
  }
  const destino = gerentes_().concat(supervisoresDe_(r.negociador));
  enviarA_(destino, html, boton || (HUB_URL + 'radar/index.html'), txtBoton || 'Abrir el Radar');
  if (tipo === 'vencida') enviarA_([r.negociador], `⌛ <b>Venció tu reserva</b>\n\n🚗 ${esc_(r.auto)} · ${esc_(r.cliente)}\nSi el cliente sigue interesado, reservala de nuevo desde el Radar.`, HUB_URL + 'radar/index.html', 'Abrir el Radar');
}

/** Cada 10 minutos (desde revisarTelegram): avisa 2 h antes del vencimiento y marca las vencidas. */
function revisarReservas_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RADAR.reservas);
  if (!sheet || sheet.getLastRow() < 2) return;
  const headers = asegurarColumnas_(sheet, RADAR_COLS[RADAR.reservas]), data = sheet.getDataRange().getValues(), ahora = new Date();
  const c = (h) => headers.indexOf(h);
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (String(row[c('estado')]) !== RESERVA_ACTIVA || !row[c('vence')]) continue;
    const vence = new Date(row[c('vence')]);
    const r = {}; headers.forEach((h, j) => r[h] = row[j] instanceof Date ? iso_(row[j]) : row[j]);
    if (vence <= ahora) {
      sheet.getRange(i + 1, c('estado') + 1).setValue('Vencida');
      sheet.getRange(i + 1, c('cerrada') + 1).setValue(iso_(ahora));
      try { avisarReserva_(r, 'vencida'); } catch (e) { console.warn('Reserva vencida: ' + e); }
    } else if (!row[c('aviso_vence')] && vence - ahora <= 2 * 3600e3) {
      sheet.getRange(i + 1, c('aviso_vence') + 1).setValue(iso_(ahora));
      enviarA_([r.negociador], `⏰ <b>Tu reserva vence en menos de 2 horas</b>\n\n🚗 ${esc_(r.auto)} · ${esc_(r.cliente)}\nVence: ${esc_(textoHora_(r.vence))}. Podés extenderla una vez desde el Radar.`, HUB_URL + 'radar/index.html', 'Abrir el Radar');
    }
  }
}


/* ══ Datos protegidos (v2.23) ══════════════════════════════════════════
   Propiedades del script (Configuración del proyecto → Propiedades del script):
   - X5_DATA_KEY: clave de los datos cifrados del Radar (la misma que el secreto X5_DATA_KEY de GitHub).
   - ARMADOR_REGLAS: reglas del Armador del equipo (JSON). Gerencia las cambia desde el Armador.        */
function datosProtegidos_(body, usuario) {
  const props = PropertiesService.getScriptProperties();
  if (body.action === 'clave_datos') {
    const k = String(props.getProperty('X5_DATA_KEY') || '').trim();
    return k ? { ok: true, clave: k } : { ok: false, error: 'sin_clave' };
  }
  if (body.action === 'armador_reglas') {
    let r = null;
    try { r = JSON.parse(props.getProperty('ARMADOR_REGLAS') || 'null'); } catch (e) { r = null; }
    return { ok: true, reglas: r && typeof r === 'object' ? r : null };
  }
  // armador_reglas_guardar: solo el gerente comercial
  if (String(usuario.rol) !== 'Gerente Comercial') return { ok: false, error: 'sin_permiso' };
  const r = body.reglas;
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { ok: false, error: 'datos_invalidos' };
  const limpio = {};
  Object.keys(r).slice(0, 40).forEach(k => {
    if (!/^[a-zA-Z0-9_]{1,30}$/.test(k)) return;
    const v = r[k];
    if (typeof v === 'number' && isFinite(v)) limpio[k] = v;
    else if (typeof v === 'string') limpio[k] = v.slice(0, 2000);
  });
  props.setProperty('ARMADOR_REGLAS', JSON.stringify(limpio));
  return { ok: true };
}


/* ══ Metas del mes (v2.24) ═════════════════════════════════════════════
   Hoja «Metas»: una fila por mes y asesor con la cantidad de ventas a lograr.
   La carga el gerente comercial (para todos) o el jefe de ventas / referente (para quienes le reportan). */
const HOJA_METAS = 'Metas';
const COL_METAS = ['mes', 'asesor', 'meta', 'por', 'actualizado'];
function leerMetas_(ve) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA_METAS);
  if (!sh) return [];
  const tz = Session.getScriptTimeZone(), hoy = new Date();
  const meses = [Utilities.formatDate(hoy, tz, 'yyyy-MM-dd').slice(0, 7), Utilities.formatDate(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 15), tz, 'yyyy-MM-dd').slice(0, 7)];
  return leerP_(sh, COL_METAS)
    .map(m => ({ mes: /^\d{4}-\d{2}/.test(txtP_(m.mes)) ? txtP_(m.mes).slice(0, 7) : String(m.mes).slice(0, 7), asesor: String(m.asesor), meta: Number(m.meta) || 0 }))
    .filter(m => meses.indexOf(m.mes) > -1 && ve(m.asesor));
}
function guardarMetas_(body, u) {
  const gerente = esGerente_(u), jefe = u.rol === 'Jefe de Ventas' || u.rol === 'Referente';
  if (!gerente && !jefe) return { ok: false, error: 'sin_permiso' };
  const mes = String(body.mes || '');
  if (!/^\d{4}-\d{2}$/.test(mes)) return { ok: false, error: 'datos_invalidos' };
  const personal = personalLimpio_().filter(p => !fueraDeVentas_(p.rol) && String(p.estado) === 'Activo');
  const puede = (n) => personal.some(p => p.nombre === n && (gerente || p.reporta_a === u.nombre));
  const metas = body.metas && typeof body.metas === 'object' ? body.metas : {};
  const lk = LockService.getScriptLock(); lk.waitLock(20000);
  try {
    const sh = hojaContratos_(HOJA_METAS, COL_METAS), h = asegurarColumnas_(sh, COL_METAS);
    const datos = sh.getDataRange().getValues(), ahora = new Date(), fuera = [];
    let n = 0;
    Object.keys(metas).slice(0, 200).forEach(asesor => {
      if (!puede(asesor)) { fuera.push(asesor); return; }
      const v = Math.max(0, Math.min(999, Math.round(Number(metas[asesor]) || 0)));
      const ix = datos.findIndex((f, i) => i > 0 && txtP_(f[h.indexOf('mes')]).slice(0, 7) === mes && String(f[h.indexOf('asesor')]) === asesor);
      const valores = h.map(c => ({ mes: "'" + mes, // con apóstrofo: Sheets no lo convierte en fecha
        asesor: asesor, meta: v, por: u.nombre, actualizado: ahora })[c] ?? '');
      if (ix > 0) sh.getRange(ix + 1, 1, 1, h.length).setValues(filasSeguras_([valores]));
      else { sh.appendRow(filaSegura_(valores)); datos.push(valores); }
      n++;
    });
    return { ok: true, guardadas: n, fuera_de_alcance: fuera };
  } finally { lk.releaseLock(); }
}


/* ══ Saludo a los padrinos (v2.25) ═════════════════════════════════════
   El asesor le escribe a cada padrino suyo cada DIAS_SALUDO_PADRINO días, solo para pedir referidos.
   Las consultas del plan las atiende la ejecutiva de cuentas. */
function diasDesde_(f) {
  const t = String(f || '').slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  return Math.floor((new Date(hoyP_() + 'T12:00:00') - new Date(t + 'T12:00:00')) / 864e5);
}
function padrinosParaSaludar_(u) {
  if (!u) return [];
  return leerP_(hojaPadrinos_(), COL_PADRINOS).filter(p => p.asesor === u.nombre && p.estado !== 'baja' && telP_(p.telefono).length >= 8
    && (diasDesde_(p.ultimo_contacto || p.alta) || 0) >= DIAS_SALUDO_PADRINO);
}
function padrinosContacto_(body, u) {
  const sh = hojaPadrinos_(), p = leerP_(sh, COL_PADRINOS).find(x => String(x.id) === String(body.id));
  if (!p) return { ok: false, error: 'no_encontrado' };
  if (p.asesor !== u.nombre && !esSupervision_(u)) return { ok: false, error: 'sin_permiso' };
  p.contactos = (parseInt(p.contactos, 10) || 0) + 1;
  p.ultimo_contacto = hoyP_();
  escribirP_(sh, COL_PADRINOS, p._fila, p);
  logP_(u, 'saludo_padrino', p.codigo + ' · ' + String(body.tipo || '').slice(0, 20));
  return { ok: true, padrino: publicoP_(p) };
}


/* ══ Mensajes de WhatsApp del equipo (v2.26) ═══════════════════════════
   Gerencia los edita desde el CRM (Métricas). Si no hay, el CRM usa los de base. */
const CLAVES_PLANTILLAS = ['primer_contacto', 'confirmar_entrevista', 'seguimiento', 'cierre_mes', 'no_telefono'];
function guardarPlantillas_(body, u) {
  if (!esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  const p = body.plantillas && typeof body.plantillas === 'object' ? body.plantillas : {}, limpio = {};
  CLAVES_PLANTILLAS.forEach(k => { const v = String(p[k] == null ? '' : p[k]).trim(); if (v) limpio[k] = v.slice(0, 1000); });
  PropertiesService.getScriptProperties().setProperty('PLANTILLAS', JSON.stringify(limpio));
  return { ok: true, plantillas: limpio };
}

/* ══ Resumen del día por Telegram (v2.26) ══════════════════════════════
   Una vez por día, a partir de las 8 (lunes a sábado), a cada persona con Telegram vinculado:
   sus entrevistas de hoy, leads vencidos y a contactar, padrinos para saludar y su meta del mes.
   Gerencia, jefes y referentes reciben además el resumen de su equipo. */
const HORA_RESUMEN = 8;
function enviarResumenDiario_() {
  const tz = Session.getScriptTimeZone(), ahora = new Date(), props = PropertiesService.getScriptProperties();
  const hoy = Utilities.formatDate(ahora, tz, 'yyyy-MM-dd');
  if (Utilities.formatDate(ahora, tz, 'u') === '7' || Number(Utilities.formatDate(ahora, tz, 'HH')) < HORA_RESUMEN) return;
  if (props.getProperty('RESUMEN_DIA') === hoy) return;
  props.setProperty('RESUMEN_DIA', hoy);
  const f10 = (v) => v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v == null ? '' : v).replace(/^'/, '').slice(0, 10);
  const h5 = (v) => v instanceof Date ? Utilities.formatDate(v, tz, 'HH:mm') : String(v == null ? '' : v).replace(/^'/, '').slice(0, 5);
  const mes = hoy.slice(0, 7);
  const personal = personalLimpio_().filter(p => String(p.estado) === 'Activo' && !fueraDeVentas_(p.rol) && p.rol !== ROL_CONTROL);
  const agenda = leerHoja_(HOJAS.agenda), leads = leerHoja_(HOJAS.leads);
  let metas = []; try { metas = leerMetas_(() => true).filter(m => m.mes === mes); } catch (e) {}
  let padrinos = []; try { padrinos = leerP_(hojaPadrinos_(), COL_PADRINOS); } catch (e) {}
  const de = (n) => {
    const ent = agenda.filter(a => a.asesor === n && f10(a.fecha) === hoy && String(a.estado || 'pendiente') === 'pendiente').sort((a, b) => h5(a.hora).localeCompare(h5(b.hora)));
    const pend = leads.filter(l => l.asignado_a === n && String(l.estado) === 'pendiente');
    const venc = pend.filter(l => { const t = l.hora_limite ? fechaHora_(l.fecha_asignacion, l.hora_limite, tz) : null; return t && t < ahora; });
    const contactar = pend.filter(l => venc.indexOf(l) < 0 && f10(l.fecha_asignacion) <= hoy);
    const saludar = padrinos.filter(p => p.asesor === n && p.estado !== 'baja' && (diasDesde_(p.ultimo_contacto || p.alta) || 0) >= DIAS_SALUDO_PADRINO).length;
    const meta = metas.filter(m => m.asesor === n).reduce((s, m) => s + (Number(m.meta) || 0), 0);
    const ventas = agenda.filter(a => a.asesor === n && a.resultado === 'venta' && f10(a.fecha).slice(0, 7) === mes).length;
    return { ent, venc: venc.length, contactar: contactar.length, saludar, meta, ventas };
  };
  personal.forEach(p => {
    if (!chatDe_(p.nombre)) return;
    const yo = de(p.nombre), partes = [];
    if (yo.ent.length) partes.push(`📅 <b>${yo.ent.length} entrevista${yo.ent.length === 1 ? '' : 's'} hoy</b>\n` + yo.ent.slice(0, 6).map(a => `• ${esc_(h5(a.hora))} · ${esc_(a.cliente)}${a.lugar ? ' (' + esc_(a.lugar) + ')' : ''}`).join('\n'));
    if (yo.venc) partes.push(`⚠️ <b>${yo.venc} lead${yo.venc === 1 ? '' : 's'} vencido${yo.venc === 1 ? '' : 's'}</b> sin contactar`);
    if (yo.contactar) partes.push(`📞 ${yo.contactar} lead${yo.contactar === 1 ? '' : 's'} para contactar`);
    if (yo.saludar) partes.push(`🤝 ${yo.saludar} padrino${yo.saludar === 1 ? '' : 's'} para saludar`);
    if (yo.meta) partes.push(`🎯 Meta del mes: <b>${yo.ventas} de ${yo.meta}</b> venta${yo.meta === 1 ? '' : 's'}`);
    // Equipo (gerencia: todos; jefe o referente: quienes le reportan)
    const jefe = ROLES_SUPERVISION.indexOf(p.rol) > -1;
    const equipo = jefe ? personal.filter(x => x.nombre !== p.nombre && (p.rol === 'Gerente Comercial' || x.reporta_a === p.nombre)) : [];
    if (equipo.length) {
      const t = equipo.map(x => de(x.nombre)).reduce((s, x) => ({ ent: s.ent + x.ent.length, venc: s.venc + x.venc, meta: s.meta + x.meta, ventas: s.ventas + x.ventas }), { ent: 0, venc: 0, meta: 0, ventas: 0 });
      partes.push(`👥 <b>Tu equipo</b>\n• ${t.ent} entrevista${t.ent === 1 ? '' : 's'} hoy\n• ${t.venc} lead${t.venc === 1 ? '' : 's'} vencido${t.venc === 1 ? '' : 's'}` + (t.meta ? `\n• Meta: ${t.ventas} de ${t.meta} ventas` : ''));
    }
    if (!partes.length) return;
    const nom = String(p.nombre).split(' ')[0];
    enviarA_([p.nombre], `☀️ <b>Buen día, ${esc_(nom)}</b>\n\n` + partes.join('\n\n'), HUB_URL, 'Abrir el Hub');
  });
}


// =====================================================================
//  GESTORÍA (v2.28) — entregas y rescisiones de X5 y MotorPlan
//  Cada operación arma sus documentos en el Hub (formulario de entrega, responsabilidad civil, garantía,
//  constancia de documentación o carta de rescisión). El legajo firmado se guarda en Drive con el nombre
//  «Titular-Auto-Sucursal». Ven: Gerencia, Gestoría, Dirección y Supervisión. Editan: Gerencia y Gestoría.
//  Los datos de cada empresa (razón social, CUIT, leyenda, reclamos…) quedan en la propiedad GESTORIA_AJUSTES.
// =====================================================================
const ROL_GESTORIA = 'Gestoría';
const HOJA_GESTORIA = 'Gestoria';
const COL_GESTORIA = ['id', 'tipo', 'empresa', 'sucursal', 'fecha', 'hora', 'titular', 'dni', 'domicilio', 'iva', 'telefono',
  'unidad_tipo', 'condicion', 'marca', 'modelo', 'color', 'anio', 'km', 'chasis', 'motor', 'dominio', 'remito',
  'contrato', 'valor_nominal', 'garantia_dias', 'garantia_cubre', 'garantia_otra', 'docs', 'docs_otros', 'docs_nota', 'receptor', 'receptor_dni', 'notas',
  'legajo_url', 'legajo_fecha', 'legajo_por', 'creado_por', 'creado', 'actualizado', 'actualizado_por', 'anulada', 'anulada_por', 'anulada_motivo',
  'seguimiento', 'unidad_entregada', 'unidad_por', 'papeleria_entregada', 'papeleria_por'];
// Lo que se carga desde la pantalla (el resto lo pone el servidor)
const GESTORIA_EDITABLES = ['tipo', 'empresa', 'sucursal', 'fecha', 'hora', 'titular', 'dni', 'domicilio', 'iva', 'telefono', 'unidad_tipo', 'condicion', 'marca', 'modelo', 'color',
  'anio', 'km', 'chasis', 'motor', 'dominio', 'remito', 'contrato', 'valor_nominal', 'garantia_dias', 'garantia_cubre', 'garantia_otra', 'docs', 'docs_otros', 'docs_nota', 'receptor', 'receptor_dni', 'notas'];
// Se guardan como texto para que Sheets no los convierta en números o fechas
const GESTORIA_TEXTO = ['fecha', 'hora', 'dni', 'telefono', 'anio', 'km', 'chasis', 'motor', 'dominio', 'remito', 'contrato', 'valor_nominal', 'receptor_dni', 'garantia_dias', 'unidad_entregada', 'papeleria_entregada'];
const GESTORIA_EMPRESAS = ['x5', 'motorplan'];
const GESTORIA_CAMPOS_EMPRESA = ['nombre', 'razon', 'domicilio', 'ciudad', 'cp', 'cuit', 'leyenda', 'domicilio_legal', 'tel', 'web', 'color', 'tel_reclamos', 'mail_reclamos', 'producto', 'producto_contrato', 'articulo', 'jurisdiccion', 'plazo_docs'];
const GESTORIA_SUCURSALES = ['Mendoza'];

function esGestoria_(u) { return u.rol === ROL_GESTORIA; }
function gestoriaVe_(u) { return esGerente_(u) || esGestoria_(u) || esSupervisor_(u); }   // Supervisor y Director: solo lectura
function gestoriaEdita_(u) { return esGerente_(u) || esGestoria_(u); }
function hojaGestoria_() { return hojaContratos_(HOJA_GESTORIA, COL_GESTORIA); }

function despacharGestoria_(body, u) {
  if (!gestoriaVe_(u)) return { ok: false, error: 'sin_permiso' };
  const a = String(body.action);
  if (a === 'gestoria_datos') return gestoriaDatos_(u);
  if (a === 'gestoria_legajo_ver') return gestoriaLegajoVer_(body, u);
  if (a === 'gestoria_envio_ver') return envioVer_(body, u);
  if (!gestoriaEdita_(u)) return { ok: false, error: 'sin_permiso' };
  if (a === 'gestoria_telegram') return linkTelegram_(u.nombre);
  const avisos = []; // salen después de liberar el lock
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    if (a === 'gestoria_envio_guardar') return envioGuardar_(body, u, avisos);
    if (a === 'gestoria_envio_archivo') return envioArchivo_(body, u);
    if (a === 'gestoria_envio_quitar') return envioQuitar_(body, u);
    if (a === 'gestoria_envio_recibir') return envioRecibir_(body, u, avisos);
    if (a === 'gestoria_envio_anular') return envioAnular_(body, u);
    if (a === 'gestoria_guardar') return gestoriaGuardar_(body, u);
    if (a === 'gestoria_entregar') return gestoriaEntregar_(body, u);
    if (a === 'gestoria_anular') return gestoriaAnular_(body, u);
    if (a === 'gestoria_ajustes') return gestoriaAjustesGuardar_(body, u);
    if (a === 'gestoria_legajo') return gestoriaLegajo_(body, u);
    if (a === 'gestoria_firma_iniciar') return firmaIniciar_(body, u);
    if (a === 'gestoria_firma_codigo') return firmaCodigo_(body, u);
    if (a === 'gestoria_firma_cerrar') return firmaCerrar_(body, u);
    return { ok: false, error: 'accion_invalida' };
  } finally {
    lock.releaseLock();
    avisos.forEach(fn => { try { fn(); } catch (e) { console.warn('Aviso no enviado: ' + e); } });
  }
}

function gestoriaAjustes_() {
  let a = null;
  try { a = JSON.parse(PropertiesService.getScriptProperties().getProperty('GESTORIA_AJUSTES') || 'null'); } catch (e) {}
  a = a && typeof a === 'object' ? a : {};
  if (!a.empresas || typeof a.empresas !== 'object') a.empresas = {};
  if (!Array.isArray(a.sucursales) || !a.sucursales.length) a.sucursales = GESTORIA_SUCURSALES.slice();
  return a;
}

// Seguimiento de la entrega (v2.41): «unidad_entregada» y «papeleria_entregada» guardan la fecha; vacías = pendiente.
// Las operaciones anteriores no lo tienen: valen como entregadas si su fecha es hasta el día en que se empezó a usar.
let gestoriaCorteMem_ = ''; // una sola lectura por pedido, aunque haya muchas filas
function gestoriaCorte_() {
  if (gestoriaCorteMem_) return gestoriaCorteMem_;
  const props = PropertiesService.getScriptProperties();
  let d = props.getProperty('GESTORIA_SEGUIMIENTO_DESDE');
  if (!d) { d = hoyP_(); props.setProperty('GESTORIA_SEGUIMIENTO_DESDE', d); }
  return (gestoriaCorteMem_ = d);
}
function gestoriaSeguimiento_(o) {
  if (o.tipo === 'entrega' && o.seguimiento !== 'si') {
    const hecha = o.fecha && o.fecha.slice(0, 10) <= gestoriaCorte_() ? o.fecha.slice(0, 10) : '';
    o.unidad_entregada = hecha; o.papeleria_entregada = hecha;
  }
  return o;
}

function gestoriaFila_(r) {
  const o = {};
  COL_GESTORIA.forEach(k => { const v = r[k]; o[k] = v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss") : txtP_(v); });
  ['docs', 'garantia_cubre'].forEach(k => { o[k] = o[k] ? o[k].split(',').map(x => x.trim()).filter(Boolean) : []; });
  o.id = String(o.id);
  return gestoriaSeguimiento_(o);
}

function gestoriaDatos_(u) {
  hojaGestoria_();
  const ops = leerHoja_(HOJA_GESTORIA).map(gestoriaFila_).filter(o => o.id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.id).localeCompare(String(a.id)));
  return { ok: true, usuario: { nombre: u.nombre, rol: u.rol }, edita: gestoriaEdita_(u), seguimiento: true, operaciones: ops, envios: enviosLista_(), ajustes: gestoriaAjustes_(), servidor: new Date().toISOString() };
}

function gestoriaCelda_(k, v) {
  if (v == null) return '';
  let t = Array.isArray(v) ? v.map(x => String(x).replace(/,/g, ' ').trim()).filter(Boolean).join(',') : String(v);
  t = t.replace(/\s+/g, ' ').trim().slice(0, k === 'notas' || k === 'docs_nota' || k === 'docs_otros' ? 600 : 160);
  if (/^[=+\-@]/.test(t)) return "'" + t;
  if (GESTORIA_TEXTO.indexOf(k) > -1 && t !== '') return "'" + t;
  return t;
}

function gestoriaGuardar_(body, u) {
  const op = body.op || {};
  const tipo = String(op.tipo || ''), empresa = String(op.empresa || '');
  if (['entrega', 'rescision'].indexOf(tipo) < 0) return { ok: false, error: 'tipo_invalido' };
  if (GESTORIA_EMPRESAS.indexOf(empresa) < 0) return { ok: false, error: 'empresa_invalida' };
  if (!txtP_(op.titular)) return { ok: false, error: 'falta_titular' };
  const fecha = String(op.fecha || ''), hoy = hoyP_();
  if (fecha && !FECHA_ISO_.test(fecha)) return { ok: false, error: 'falta_fecha' };
  const sh = hojaGestoria_(), headers = asegurarColumnas_(sh, COL_GESTORIA);
  const id = String(op.id || '').trim(), ahora = new Date();
  const fila = id ? buscarFila_(sh, id) : -1;
  if (id && fila < 0) return { ok: false, error: 'no_encontrado' };
  let actual;
  const seg = { unidad_entregada: '', unidad_por: '', papeleria_entregada: '', papeleria_por: '' };
  if (fila > 0) {
    actual = sh.getRange(fila, 1, 1, headers.length).getValues()[0];
    if (txtP_(actual[headers.indexOf('anulada')])) return { ok: false, error: 'anulada' };
    const r = {}; headers.forEach((h, i) => r[h] = actual[i]);
    const antes = gestoriaFila_(r);
    Object.keys(seg).forEach(k => { seg[k] = antes[k]; });
    // Al corregir la fecha de una entrega ya hecha se corrige también la del seguimiento
    if (fecha && fecha !== antes.fecha) ['unidad_entregada', 'papeleria_entregada'].forEach(k => { if (seg[k] && seg[k] === antes.fecha) seg[k] = fecha; });
  } else {
    // «pendiente» lo manda la pantalla; sin ese dato (versión anterior guardada en el celular) decide la fecha
    const hecha = op.pendiente === false || (op.pendiente !== true && fecha && fecha <= hoy);
    if (tipo === 'entrega' && hecha) {
      seg.unidad_entregada = fecha; seg.unidad_por = u.nombre;
      if (op.falta_papeleria !== true) { seg.papeleria_entregada = fecha; seg.papeleria_por = u.nombre; }
    }
    if (tipo === 'entrega' && op.pendiente === false && !fecha) return { ok: false, error: 'falta_fecha' };
    actual = headers.map(() => '');
    actual[headers.indexOf('id')] = String(Date.now());
    actual[headers.indexOf('creado_por')] = u.nombre;
    actual[headers.indexOf('creado')] = ahora;
  }
  // Solo una entrega pendiente de retiro puede quedar sin fecha
  if (!fecha && (tipo !== 'entrega' || seg.unidad_entregada)) return { ok: false, error: 'falta_fecha' };
  if ([seg.unidad_entregada, seg.papeleria_entregada].some(f => f > hoy)) return { ok: false, error: 'fecha_futura' };
  GESTORIA_EDITABLES.forEach(k => { const i = headers.indexOf(k); if (i > -1 && Object.prototype.hasOwnProperty.call(op, k)) actual[i] = gestoriaCelda_(k, op[k]); });
  if (tipo === 'entrega') {
    actual[headers.indexOf('seguimiento')] = 'si';
    Object.keys(seg).forEach(k => { actual[headers.indexOf(k)] = gestoriaCelda_(k, seg[k]); });
  }
  actual[headers.indexOf('actualizado')] = ahora;
  actual[headers.indexOf('actualizado_por')] = u.nombre;
  if (fila > 0) sh.getRange(fila, 1, 1, headers.length).setValues(filasSeguras_([actual]));
  else sh.appendRow(filaSegura_(actual));
  const o = {}; headers.forEach((h, i) => o[h] = actual[i]);
  return { ok: true, operacion: gestoriaFila_(o) };
}

// Marca (o desmarca) el retiro del vehículo y la entrega de la papelería
function gestoriaEntregar_(body, u) {
  const que = (Array.isArray(body.que) ? body.que : []).filter(k => k === 'unidad' || k === 'papeleria');
  const deshacer = body.deshacer === true, fecha = String(body.fecha || '');
  if (!que.length) return { ok: false, error: 'faltan_datos' };
  if (!deshacer && !FECHA_ISO_.test(fecha)) return { ok: false, error: 'falta_fecha' };
  if (!deshacer && fecha > hoyP_()) return { ok: false, error: 'fecha_futura' };
  const sh = hojaGestoria_(), headers = asegurarColumnas_(sh, COL_GESTORIA), fila = buscarFila_(sh, String(body.id || '').trim());
  if (fila < 0) return { ok: false, error: 'no_encontrado' };
  const vals = sh.getRange(fila, 1, 1, headers.length).getValues()[0], r = {};
  headers.forEach((h, i) => r[h] = vals[i]);
  const o = gestoriaFila_(r);
  if (o.anulada) return { ok: false, error: 'anulada' };
  if (o.tipo !== 'entrega') return { ok: false, error: 'tipo_invalido' };
  que.forEach(k => { o[k + '_entregada'] = deshacer ? '' : fecha; o[k + '_por'] = deshacer ? '' : u.nombre; });
  // La fecha prevista pasa a ser la real, salvo que ya haya un legajo firmado con otra fecha
  if (!deshacer && que.indexOf('unidad') > -1 && (!o.legajo_url || !o.fecha)) o.fecha = fecha;
  o.seguimiento = 'si'; r.actualizado = new Date(); r.actualizado_por = u.nombre;
  ['fecha', 'seguimiento', 'unidad_entregada', 'unidad_por', 'papeleria_entregada', 'papeleria_por'].forEach(k => { r[k] = gestoriaCelda_(k, o[k]); });
  ['fecha', 'seguimiento', 'unidad_entregada', 'unidad_por', 'papeleria_entregada', 'papeleria_por', 'actualizado', 'actualizado_por'].forEach(k => sh.getRange(fila, headers.indexOf(k) + 1).setValue(celdaSegura_(r[k])));
  return { ok: true, operacion: gestoriaFila_(r) };
}

function gestoriaAnular_(body, u) {
  const id = String(body.id || '').trim(), motivo = txtP_(body.motivo).slice(0, 300);
  if (!id) return { ok: false, error: 'faltan_datos' };
  if (!motivo) return { ok: false, error: 'falta_motivo' };
  const sh = hojaGestoria_(), headers = asegurarColumnas_(sh, COL_GESTORIA), fila = buscarFila_(sh, id);
  if (fila < 0) return { ok: false, error: 'no_encontrado' };
  const put = (h, v) => sh.getRange(fila, headers.indexOf(h) + 1).setValue(celdaSegura_(v));
  put('anulada', new Date()); put('anulada_por', u.nombre); put('anulada_motivo', gestoriaCelda_('anulada_motivo', motivo));
  return { ok: true };
}

function gestoriaAjustesGuardar_(body, u) {
  const a = gestoriaAjustes_(), entrada = body.ajustes || {};
  GESTORIA_EMPRESAS.forEach(id => {
    const e = entrada.empresas && entrada.empresas[id]; if (!e || typeof e !== 'object') return;
    const dst = a.empresas[id] = a.empresas[id] || {};
    GESTORIA_CAMPOS_EMPRESA.forEach(k => { if (Object.prototype.hasOwnProperty.call(e, k)) dst[k] = String(e[k] == null ? '' : e[k]).replace(/\s+/g, ' ').trim().slice(0, k === 'leyenda' ? 900 : 160); });
    if (dst.color && !/^#[0-9a-f]{6}$/i.test(dst.color)) dst.color = '';
  });
  if (Array.isArray(entrada.sucursales)) {
    const s = entrada.sucursales.map(x => String(x).replace(/[-\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean);
    a.sucursales = s.filter((x, i) => s.indexOf(x) === i).slice(0, 20);
    if (!a.sucursales.length) a.sucursales = GESTORIA_SUCURSALES.slice();
  }
  a.actualizado = new Date().toISOString(); a.actualizado_por = u.nombre;
  PropertiesService.getScriptProperties().setProperty('GESTORIA_AJUSTES', JSON.stringify(a));
  return { ok: true, ajustes: a };
}

// Nombre del legajo: Titular-Auto-Sucursal (en una rescisión, «Rescisión» y el número si lo hay)
function gestoriaNombreLegajo_(o) {
  const limpio = (s) => txtP_(s).replace(/[\\/:*?"<>|#%&{}$!'@`=+]/g, ' ').replace(/\s+/g, ' ').trim();
  const auto = o.tipo === 'rescision' ? 'Rescisión' + (txtP_(o.contrato) ? ' ' + txtP_(o.contrato) : '') : [txtP_(o.marca), txtP_(o.modelo)].filter(Boolean).join(' ');
  return [limpio(o.titular).toUpperCase() || 'Sin titular', limpio(auto).toUpperCase() || 'Sin unidad', limpio(o.sucursal) || 'Sin sucursal'].join('-');
}
function carpetaGestoria_() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('GESTORIA_CARPETA');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const f = DriveApp.createFolder('Legajos Gestoría X5 Cuyo');
  props.setProperty('GESTORIA_CARPETA', f.getId());
  return f;
}

// Abre el PDF del legajo para el visor del Hub (sin pasar por Drive)
function gestoriaLegajoVer_(body, u) {
  const sh = hojaGestoria_(), headers = asegurarColumnas_(sh, COL_GESTORIA), fila = buscarFila_(sh, String(body.id || '').trim());
  if (fila < 0) return { ok: false, error: 'no_encontrado' };
  const url = txtP_(sh.getRange(fila, headers.indexOf('legajo_url') + 1).getValues()[0][0]), m = url.match(/\/d\/([\w-]{20,})/);
  if (!m) return { ok: false, error: 'sin_legajo' };
  let f; try { f = DriveApp.getFileById(m[1]); if (f.isTrashed()) throw new Error('papelera'); } catch (e) { return { ok: false, error: 'no_encontrado' }; }
  return { ok: true, nombre: f.getName(), descarga: gestoriaEdita_(u), pdf: Utilities.base64Encode(f.getBlob().getBytes()) };
}

function gestoriaLegajo_(body, u) {
  const id = String(body.id || '').trim(), b64 = String(body.pdf || '');
  if (!id || !b64) return { ok: false, error: 'faltan_datos' };
  const sh = hojaGestoria_(), headers = asegurarColumnas_(sh, COL_GESTORIA), fila = buscarFila_(sh, id);
  if (fila < 0) return { ok: false, error: 'no_encontrado' };
  const vals = sh.getRange(fila, 1, 1, headers.length).getValues()[0], o = {};
  headers.forEach((h, i) => o[h] = vals[i]);
  if (txtP_(o.anulada)) return { ok: false, error: 'anulada' };
  let bytes; try { bytes = Utilities.base64Decode(b64.replace(/^data:[^,]*,/, '')); } catch (e) { return { ok: false, error: 'archivo_invalido' }; }
  if (bytes.length > LEGAJO_MAX_MB * 1048576) return { ok: false, error: 'muy_grande', max_mb: LEGAJO_MAX_MB };
  if (String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== '%PDF') return { ok: false, error: 'no_es_pdf' };
  return gestoriaGuardarLegajo_(sh, headers, fila, o, bytes, u, '');
}
function gestoriaGuardarLegajo_(sh, headers, fila, o, bytes, u, extra) {
  const nombre = gestoriaNombreLegajo_(o) + '.pdf';
  const empresa = o.empresa === 'motorplan' ? 'MotorPlan' : 'X5';
  const carpeta = subcarpeta_(subcarpeta_(carpetaGestoria_(), empresa), String(txtP_(o.fecha) || hoyP_()).slice(0, 7));
  const archivo = carpeta.createFile(Utilities.newBlob(bytes, 'application/pdf', nombre));
  archivo.setDescription(`${o.tipo === 'rescision' ? 'Rescisión' : 'Entrega'} ${empresa} · ${txtP_(o.titular)} · cargado por ${u.nombre}${extra ? ' · ' + extra : ''}`);
  const previo = txtP_(o.legajo_url), mPrev = previo.match(/\/d\/([\w-]{20,})/);
  if (mPrev) { try { DriveApp.getFileById(mPrev[1]).setTrashed(true); } catch (e) {} }   // el anterior queda 30 días en la papelera
  const url = archivo.getUrl(), cuando = new Date();
  const put = (h, v) => sh.getRange(fila, headers.indexOf(h) + 1).setValue(celdaSegura_(v));
  put('legajo_url', url); put('legajo_fecha', cuando); put('legajo_por', u.nombre);
  return { ok: true, url, nombre, fecha: Utilities.formatDate(cuando, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss"), por: u.nombre, reemplazo: !!previo };
}


// ── Envío y recepción de documentación (v2.40) ────────────────────
// Cada envío dice qué va, quién lo mandó, a nombre de quién y por dónde. Lo que no se sabe queda señalado como faltante.
// Los archivos (guía, documentación digital, foto de lo recibido) van a Drive: «Legajos Gestoría X5 Cuyo / Envíos / año-mes».
const HOJA_ENVIOS = 'GestoriaEnvios';
const COL_ENVIOS = ['id', 'sentido', 'urgente', 'origen', 'destino', 'contenido', 'referencia', 'remitente', 'destinatario', 'medio', 'transporte', 'guia', 'fecha_envio', 'fecha_estimada', 'notas',
  'estado', 'recibido_por', 'recibido_fecha', 'recibido_como', 'recibido_nota', 'archivos', 'creado_por', 'creado', 'actualizado', 'actualizado_por', 'anulado_por', 'anulado_motivo', 'empresa'];
const ENVIO_EMPRESAS = ['x5', 'motorplan', 'ambas'];
const ENVIO_EDITABLES = ['sentido', 'urgente', 'origen', 'destino', 'contenido', 'referencia', 'remitente', 'destinatario', 'medio', 'transporte', 'guia', 'fecha_envio', 'fecha_estimada', 'notas', 'empresa'];
const ENVIO_SENTIDOS = ['recibimos', 'enviamos'];
const ENVIO_MEDIOS = ['encomienda', 'mano', 'digital'];
const ENVIO_TIPOS_ARCHIVO = { guia: 'Guía', documentacion: 'Documentación', recepcion: 'Recepción' };
const ENVIO_MAX_ARCHIVOS = 20;
const FECHA_ISO_ = /^\d{4}-\d{2}-\d{2}$/;

function hojaEnvios_() { return hojaContratos_(HOJA_ENVIOS, COL_ENVIOS); }
function envioAhora_() { const d = new Date(); return diaA_(d) + ' ' + horaA_(d); }
// Todo se guarda como texto: Sheets no convierte guías largas ni fechas
function envioCelda_(k, v) {
  if (k === 'archivos') return v ? "'" + v : '';
  const largo = ['contenido', 'notas', 'recibido_nota', 'anulado_motivo'].indexOf(k) > -1;
  let t = String(v == null ? '' : v);
  t = (largo ? t.replace(/[ \t]+/g, ' ') : t.replace(/\s+/g, ' ')).trim().slice(0, largo ? 1500 : 160);
  return t ? "'" + t : '';
}
function envioLeido_(r) {
  const o = {}; COL_ENVIOS.forEach(k => { o[k] = txtP_(r[k]); });
  try { o.archivos = JSON.parse(o.archivos || '[]'); } catch (e) { o.archivos = []; }
  o.urgente = o.urgente === 'si';
  if (!o.empresa) o.empresa = 'x5'; // los envíos anteriores a la v2.41 son todos de Plan X5
  return o;
}
function enviosLista_() {
  return leerHoja_(HOJA_ENVIOS).map(envioLeido_).filter(o => o.id).sort((a, b) => b.id.localeCompare(a.id)).slice(0, 1000);
}
function envioFila_(id) {
  const sh = hojaEnvios_(), headers = asegurarColumnas_(sh, COL_ENVIOS), fila = buscarFila_(sh, String(id || '').trim());
  if (fila < 0) return null;
  const vals = sh.getRange(fila, 1, 1, headers.length).getValues()[0], r = {};
  headers.forEach((h, i) => { r[h] = normalizar_(vals[i], Session.getScriptTimeZone(), h); });
  return { sh, headers, fila, e: envioLeido_(r) };
}
function envioEscribir_(x, u) {
  x.e.actualizado = envioAhora_(); x.e.actualizado_por = u.nombre;
  const fila = x.headers.map(h => COL_ENVIOS.indexOf(h) < 0 ? '' : envioCelda_(h, h === 'archivos' ? (x.e.archivos.length ? JSON.stringify(x.e.archivos) : '') : h === 'urgente' ? (x.e.urgente ? 'si' : 'no') : x.e[h]));
  if (x.fila > 0) x.sh.getRange(x.fila, 1, 1, x.headers.length).setValues(filasSeguras_([fila])); else x.sh.appendRow(filaSegura_(fila));
  return { ok: true, envio: x.e };
}
function envioFaltan_(e, adjuntos) {
  const f = [], hay = (t) => e.archivos.some(a => a.tipo === t) || (adjuntos || []).indexOf(t) > -1;
  if (!e.contenido) f.push('qué contiene');
  if (!e.remitente) f.push('quién lo mandó');
  if (!e.destinatario) f.push('a nombre de quién');
  if (!e.fecha_envio) f.push('cuándo salió');
  if (e.medio === 'digital') { if (!hay('documentacion')) f.push('los archivos'); }
  else {
    if (!e.transporte) f.push('quién lo trae');
    if (e.medio === 'encomienda' && !e.guia && !hay('guia')) f.push('la guía');
  }
  return f;
}

function envioGuardar_(body, u, avisos) {
  const d = body.envio || {}, id = String(d.id || '').trim();
  let x;
  if (id) {
    x = envioFila_(id); if (!x) return { ok: false, error: 'no_encontrado' };
    if (x.e.estado === 'anulado') return { ok: false, error: 'anulada' };
  } else {
    const sh = hojaEnvios_(); x = { sh, headers: asegurarColumnas_(sh, COL_ENVIOS), fila: 0, e: envioLeido_({ id: 'E' + Date.now(), estado: 'en_camino', creado_por: u.nombre, creado: envioAhora_() }) };
  }
  const e = Object.assign({}, x.e);
  ENVIO_EDITABLES.forEach(k => { if (Object.prototype.hasOwnProperty.call(d, k)) e[k] = k === 'urgente' ? d[k] === true : txtP_(envioCelda_(k, d[k])); });
  if (ENVIO_SENTIDOS.indexOf(e.sentido) < 0 || ENVIO_MEDIOS.indexOf(e.medio) < 0) return { ok: false, error: 'faltan_datos' };
  if (ENVIO_EMPRESAS.indexOf(e.empresa) < 0) return { ok: false, error: 'empresa_invalida' };
  if (!e.origen || !e.destino) return { ok: false, error: 'falta_lugar' };
  if ([e.fecha_envio, e.fecha_estimada].some(f => f && !FECHA_ISO_.test(f))) return { ok: false, error: 'falta_fecha' };
  // Lo que mandamos nosotros se carga completo; lo que nos mandan se puede cargar aunque falten datos
  if (e.sentido === 'enviamos' && (!e.contenido || !e.remitente || !e.destinatario || !e.fecha_envio)) return { ok: false, error: 'envio_incompleto' };
  if (e.medio === 'digital') { e.transporte = ''; e.guia = ''; e.fecha_estimada = ''; }
  x.e = e;
  const r = envioEscribir_(x, u);
  if (!id) { const adj = Array.isArray(body.adjuntos) ? body.adjuntos : []; avisos.push(() => avisarEnvio_(e, u, 'nuevo', envioFaltan_(e, adj))); }
  return r;
}

function envioArchivo_(body, u) {
  const x = envioFila_(body.id); if (!x) return { ok: false, error: 'no_encontrado' };
  if (x.e.estado === 'anulado') return { ok: false, error: 'anulada' };
  const tipo = String(body.tipo || ''); if (!Object.prototype.hasOwnProperty.call(ENVIO_TIPOS_ARCHIVO, tipo)) return { ok: false, error: 'faltan_datos' };
  if (x.e.archivos.length >= ENVIO_MAX_ARCHIVOS) return { ok: false, error: 'muchos_archivos' };
  let bytes; try { bytes = Utilities.base64Decode(String(body.datos || '').replace(/^data:[^,]*,/, '')); } catch (e) { return { ok: false, error: 'archivo_invalido' }; }
  if (bytes.length > LEGAJO_MAX_MB * 1048576) return { ok: false, error: 'muy_grande', max_mb: LEGAJO_MAX_MB };
  // El tipo se mira en el contenido, no en el nombre: solo PDF, JPG o PNG
  const b = bytes.slice(0, 4).map(n => n & 255), es = (m) => m.every((n, i) => b[i] === n);
  const f = es([0x25, 0x50, 0x44, 0x46]) ? ['application/pdf', '.pdf'] : es([0xFF, 0xD8, 0xFF]) ? ['image/jpeg', '.jpg'] : es([0x89, 0x50, 0x4E, 0x47]) ? ['image/png', '.png'] : null;
  if (!f) return { ok: false, error: 'archivo_invalido' };
  const limpio = (s, n) => txtP_(s).replace(/[\\/:*?"<>|#%{}$!'@`=+]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const original = limpio(String(body.nombre || '').replace(/\.[a-z0-9]{2,5}$/i, ''), 60);
  const dia = x.e.fecha_envio || x.e.creado.slice(0, 10);
  const nombre = [dia, limpio(x.e.origen, 30) + ' a ' + limpio(x.e.destino, 30), ENVIO_TIPOS_ARCHIVO[tipo], original].filter(Boolean).join(' - ') + f[1];
  const carpeta = subcarpeta_(subcarpeta_(carpetaGestoria_(), 'Envíos'), dia.slice(0, 7));
  const a = carpeta.createFile(Utilities.newBlob(bytes, f[0], nombre));
  a.setDescription(`Envío ${x.e.id} · cargado por ${u.nombre}`);
  x.e.archivos.push({ id: a.getId(), tipo, nombre, mime: f[0], kb: Math.max(1, Math.round(bytes.length / 1024)), por: u.nombre, fecha: envioAhora_() });
  return envioEscribir_(x, u);
}
function envioQuitar_(body, u) {
  const x = envioFila_(body.id); if (!x) return { ok: false, error: 'no_encontrado' };
  if (x.e.estado === 'anulado') return { ok: false, error: 'anulada' };
  const i = x.e.archivos.findIndex(a => a.id === String(body.archivo || '')); if (i < 0) return { ok: false, error: 'no_encontrado' };
  try { DriveApp.getFileById(x.e.archivos[i].id).setTrashed(true); } catch (e) {}   // queda 30 días en la papelera
  x.e.archivos.splice(i, 1);
  return envioEscribir_(x, u);
}
// Abre un archivo del envío. Solo los anotados en ese envío: no sirve para pedir cualquier archivo de Drive
function envioVer_(body, u) {
  const x = envioFila_(body.id), a = x && x.e.archivos.find(y => y.id === String(body.archivo || ''));
  if (!a) return { ok: false, error: 'no_encontrado' };
  let f; try { f = DriveApp.getFileById(a.id); if (f.isTrashed()) throw new Error('papelera'); } catch (e) { return { ok: false, error: 'no_encontrado' }; }
  return { ok: true, nombre: a.nombre, mime: a.mime, descarga: gestoriaEdita_(u), pdf: Utilities.base64Encode(f.getBlob().getBytes()) };
}

function envioRecibir_(body, u, avisos) {
  const x = envioFila_(body.id); if (!x) return { ok: false, error: 'no_encontrado' };
  if (x.e.estado === 'anulado') return { ok: false, error: 'anulada' };
  const como = body.como === 'diferencias' ? 'diferencias' : 'completo', nota = txtP_(envioCelda_('recibido_nota', body.nota)), quien = txtP_(envioCelda_('recibido_por', body.quien));
  const fecha = String(body.fecha || '');
  if (!quien) return { ok: false, error: 'falta_receptor' };
  if (!FECHA_ISO_.test(fecha)) return { ok: false, error: 'falta_fecha' };
  if (como === 'diferencias' && !nota) return { ok: false, error: 'falta_diferencia' };
  Object.assign(x.e, { estado: 'recibido', recibido_por: quien, recibido_fecha: fecha, recibido_como: como, recibido_nota: nota });
  const r = envioEscribir_(x, u);
  avisos.push(() => avisarEnvio_(x.e, u, 'recibido', []));
  return r;
}
function envioAnular_(body, u) {
  const x = envioFila_(body.id); if (!x) return { ok: false, error: 'no_encontrado' };
  const motivo = txtP_(envioCelda_('anulado_motivo', body.motivo)); if (!motivo) return { ok: false, error: 'falta_motivo' };
  Object.assign(x.e, { estado: 'anulado', anulado_por: u.nombre, anulado_motivo: motivo });
  return envioEscribir_(x, u);
}

// Aviso a Gerencia y Gestoría (menos a quien lo cargó)
function avisarEnvio_(e, u, que, faltan) {
  const para = personalCompleto_().filter(p => p.rol === 'Gerente Comercial' || p.rol === ROL_GESTORIA).map(p => p.nombre).filter(n => n !== u.nombre);
  const linea = (ico, t, v) => v ? `\n${ico} ${t}: <b>${esc_(v)}</b>` : '';
  const ruta = `${esc_(e.origen)} → ${esc_(e.destino)}` + linea('🏢', 'Empresa', { x5: 'Plan X5', motorplan: 'MotorPlan', ambas: 'Plan X5 y MotorPlan' }[e.empresa]);
  const html = que === 'recibido'
    ? `${e.recibido_como === 'diferencias' ? '⚠️ <b>Envío recibido con diferencias</b>' : '✅ <b>Envío recibido</b>'}\n\n${ruta}` + linea('📄', 'Contiene', e.contenido) + linea('👤', 'Recibió', e.recibido_por) + linea('📅', 'Fecha', fechaCorta_(e.recibido_fecha)) + linea('📝', 'Observación', e.recibido_nota)
    : `${e.urgente ? '🔴 <b>Envío URGENTE</b>' : '📦 <b>Envío de documentación</b>'}\n\n${ruta}` + linea('📄', 'Contiene', e.contenido) + linea('✍️', 'Lo mandó', e.remitente) + linea('👤', 'A nombre de', e.destinatario) +
      linea('🚚', 'Lo trae', e.transporte) + linea('🔢', 'Guía', e.guia) + linea('📅', 'Salió', fechaCorta_(e.fecha_envio)) + linea('⏰', 'Llega', fechaCorta_(e.fecha_estimada)) + (faltan.length ? `\n\n⚠️ Falta saber: ${esc_(faltan.join(', '))}.` : '');
  enviarA_(para, html + `\n\n<i>Cargado por ${esc_(u.nombre)}</i>`, HUB_URL + 'gestoria.html?envio=' + e.id, 'Ver el envío');
}


/* ══ Firma DOM (v2.35) ═════════════════════════════════════════════════
   Firma electrónica con respaldo para la entrega de unidades (Ley 25.506, art. 5: firma electrónica).
   No es firma digital con certificado: lo que le da peso es la prueba que se guarda de cada firma:
     1. consentimiento del firmante para firmar en pantalla;
     2. identidad: fotos del DNI (frente y dorso) y dos selfies (de frente y girando la cabeza) de cada firmante;
     3. código de 6 dígitos al mail del cliente (o verificación presencial con DNI a la vista, con el motivo);
     4. hora de inicio y de cierre puestas por el servidor, quién la tomó, dispositivo y ubicación;
     5. huella SHA-256 del PDF firmado (cualquier cambio en el archivo la cambia) y verificación pública por código;
     6. copia del PDF al mail del cliente.
   Flujo: gestoria_firma_iniciar → (gestoria_firma_codigo) → gestoria_firma_cerrar. */
const HOJA_FIRMAS = 'Firmas';
const COL_FIRMAS = ['id', 'origen', 'ref', 'tipo', 'empresa', 'titular', 'dni', 'email', 'verificacion', 'motivo_presencial', 'firmantes', 'documentos',
  'hash', 'pdf_url', 'evidencias_url', 'inicio', 'cierre', 'por', 'dispositivo', 'ubicacion', 'copia_cliente', 'controles'];
const FIRMA_VERIFICAR_URL = 'https://thedomstudioweb.github.io/Agenda-Vendedores-X5/verificar.html';
const FIRMA_SEG = 21600;          // la firma en curso vive 6 horas
const FIRMA_EVID = ['dni_frente', 'dni_dorso', 'selfie', 'selfie_mov'];
const FIRMA_IMG_MAX = 1.5 * 1048576;

// Correr una vez desde el editor al publicar la v2.35, para dar el permiso de enviar correos
const FIRMA_DOMINIO_MAIL = '@x5argentina.com';
// Casilla desde la que salen los mails (tiene que estar en «Enviar como» de Gmail).
const FIRMA_REMITENTE_PREFERIDO = 'darancibia@x5argentina.com';
// A dónde llegan las respuestas del cliente.
const FIRMA_RESPONDER_A = 'darancibia@x5argentina.com';
// const FIRMA_RESPONDER_A = 'administracion@x5argentina.com';   // ← activar cuando Administración dé el OK (y borrar la línea de arriba)
// Copia oculta del legajo firmado (solo el mail con el PDF, no el del código). Vacía = no se envía copia.
const FIRMA_COPIA_OCULTA = '';
// const FIRMA_COPIA_OCULTA = 'administracion@x5argentina.com';  // ← activar cuando Administración dé el OK (y borrar la línea de arriba)
function autorizarMail() {
  const alias = (GmailApp.getAliases() || []).filter(a => String(a).toLowerCase().endsWith(FIRMA_DOMINIO_MAIL))
    .sort((a, b) => (String(b).toLowerCase() === FIRMA_REMITENTE_PREFERIDO) - (String(a).toLowerCase() === FIRMA_REMITENTE_PREFERIDO));
  const props = PropertiesService.getScriptProperties();
  if (alias.length) { props.setProperty('FIRMA_REMITENTE', alias[0]); Logger.log('Listo: los mails de firma salen desde ' + alias[0] + (alias.length > 1 ? ' (hay otros: ' + alias.slice(1).join(', ') + ')' : '')); }
  else { props.deleteProperty && props.deleteProperty('FIRMA_REMITENTE'); Logger.log('No encontré ninguna casilla ' + FIRMA_DOMINIO_MAIL + ' en «Enviar como» de Gmail. Por ahora los mails salen de ' + Session.getEffectiveUser().getEmail() + '. Agregala en Gmail (Configuración → Cuentas → Enviar como) y volvé a ejecutar autorizarMail.'); }
  Logger.log('Quedan ' + MailApp.getRemainingDailyQuota() + ' mails hoy.');
}
function enviarMail_(m) {
  const de = PropertiesService.getScriptProperties().getProperty('FIRMA_REMITENTE');
  if (FIRMA_RESPONDER_A) m.replyTo = FIRMA_RESPONDER_A;
  if (m.conCopia && FIRMA_COPIA_OCULTA) m.bcc = FIRMA_COPIA_OCULTA;
  delete m.conCopia;
  if (de) {
    const o = { htmlBody: m.htmlBody, name: m.name, from: de, attachments: m.attachments, replyTo: m.replyTo };
    if (m.bcc) o.bcc = m.bcc;
    try { GmailApp.sendEmail(m.to, m.subject, '', o); return; }
    catch (e) { Logger.log('No pude enviar desde ' + de + ': ' + e); }
  }
  MailApp.sendEmail(m);
}
function hojaFirmas_() { return hojaContratos_(HOJA_FIRMAS, COL_FIRMAS); }
function firmaPend_(fid) { try { return JSON.parse(CacheService.getScriptCache().get('firma_' + fid) || 'null'); } catch (e) { return null; } }
function firmaGuardarPend_(fid, p) { CacheService.getScriptCache().put('firma_' + fid, JSON.stringify(p), FIRMA_SEG); }
function hex_(bytes) { return bytes.map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join(''); }
function sha256_(bytes) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes)); }
function emailValido_(e) { return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(e || '')); }
function ocultarEmail_(e) { const [a, d] = String(e).split('@'); return a.slice(0, 2) + '***@' + d; }
function firmaOp_(id) {
  const sh = hojaGestoria_(), headers = asegurarColumnas_(sh, COL_GESTORIA), fila = buscarFila_(sh, String(id || '').trim());
  if (fila < 0) return null;
  const vals = sh.getRange(fila, 1, 1, headers.length).getValues()[0], o = {}; headers.forEach((h, i) => o[h] = vals[i]);
  return { sh, headers, fila, o };
}
function firmaEmpresa_(o) { return txtP_(o.empresa) === 'motorplan' ? 'MotorPlan' : 'X5 Argentina'; }

function firmaIniciar_(body, u) {
  const op = firmaOp_(body.id); if (!op) return { ok: false, error: 'no_encontrado' };
  if (txtP_(op.o.anulada)) return { ok: false, error: 'anulada' };
  const ahora = new Date(), letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let r = ''; for (let i = 0; i < 6; i++) r += letras[Math.floor(Math.random() * letras.length)];
  const fid = 'FD-' + Utilities.formatDate(ahora, Session.getScriptTimeZone(), 'yyyy-MM-dd').replace(/-/g, '') + '-' + r;
  firmaGuardarPend_(fid, { ref: String(op.o.id), por: u.nombre, inicio: ahora.toISOString(), envios: 0, intentos: 0 });
  return { ok: true, fid, inicio: ahora.toISOString(), verificar: FIRMA_VERIFICAR_URL + '?id=' + fid };
}

const FIRMA_MAILS_DIA = 25; // códigos de firma que puede mandar cada persona cada 6 horas
// Suma uno a un contador que vence solo. Devuelve false si ya llegó al tope
function sumaTope_(clave, tope, segundos) {
  const c = CacheService.getScriptCache(), k = 'tope_' + sha256_(Utilities.newBlob(clave).getBytes()).slice(0, 40), n = Number(c.get(k) || 0);
  if (n >= tope) return false;
  c.put(k, String(n + 1), segundos); return true;
}
function firmaCodigo_(body, u) {
  const fid = String(body.fid || ''), p = firmaPend_(fid);
  if (!p) return { ok: false, error: 'firma_vencida' };
  const email = String(body.email || '').trim().toLowerCase();
  if (!emailValido_(email)) return { ok: false, error: 'email_invalido' };
  if (p.envios >= 3) return { ok: false, error: 'demasiados_envios' };
  if (!sumaTope_('mail_' + hoyP_() + '_' + u.nombre, FIRMA_MAILS_DIA, 21600)) return { ok: false, error: 'demasiados_envios' };
  const codigo = String(Math.floor(100000 + Math.random() * 900000));
  p.codigo = sha256_(Utilities.newBlob(fid + ':' + codigo).getBytes()); p.email = email; p.envios++; p.intentos = 0;
  firmaGuardarPend_(fid, p);
  const op = firmaOp_(p.ref), emp = op ? firmaEmpresa_(op.o) : 'X5 Argentina';
  enviarMail_({ to: email, name: emp, subject: `Tu código para firmar: ${codigo}`,
    htmlBody: `<p>Hola${op ? ' ' + esc_(txtP_(op.o.titular)) : ''}:</p><p>Tu código para firmar la documentación de ${emp} es:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${codigo}</p>` +
      `<p>Dáselo a la persona que te está atendiendo. Si no estás firmando nada con nosotros, ignorá este mensaje.</p><p style="color:#888;font-size:12px">Firma ${fid}</p>` });
  return { ok: true, enviado: ocultarEmail_(email) };
}

function firmaCerrar_(body, u) {
  const fid = String(body.fid || ''), p = firmaPend_(fid);
  if (!p) return { ok: false, error: 'firma_vencida' };
  if (String(body.id || '') !== p.ref) return { ok: false, error: 'faltan_datos' };
  if (body.consentimiento !== true) return { ok: false, error: 'falta_consentimiento' };
  // Identidad confirmada: por código al mail, o presencial (con el motivo)
  let verificacion, motivo = '';
  if (body.codigo) {
    if (!p.codigo) return { ok: false, error: 'codigo_incorrecto' };
    if (p.intentos >= 5) return { ok: false, error: 'demasiados_intentos' };
    if (sha256_(Utilities.newBlob(fid + ':' + String(body.codigo).trim()).getBytes()) !== p.codigo) { p.intentos++; firmaGuardarPend_(fid, p); return { ok: false, error: 'codigo_incorrecto', quedan: 5 - p.intentos }; }
    verificacion = 'codigo_mail';
  } else {
    motivo = txtP_(body.motivo_presencial).slice(0, 200);
    if (!motivo) return { ok: false, error: 'falta_verificacion' };
    verificacion = 'presencial';
  }
  // Fotos de cada firmante (JPEG)
  const firmantes = (Array.isArray(body.firmantes) ? body.firmantes : []).slice(0, 4).map(f => ({ rol: txtP_(f.rol).slice(0, 20), nombre: txtP_(f.nombre).slice(0, 80), dni: txtP_(f.dni).replace(/\D/g, '').slice(0, 9) }));
  if (!firmantes.length) return { ok: false, error: 'faltan_datos' };
  const ev = Array.isArray(body.evidencias) ? body.evidencias : [], fotos = [];
  for (let i = 0; i < firmantes.length; i++) {
    for (const k of FIRMA_EVID) {
      const t = String((ev[i] || {})[k] || ''); let b;
      try { b = Utilities.base64Decode(t.replace(/^data:[^,]*,/, '')); } catch (e) { b = []; }
      if (b.length < 1000 || b.length > FIRMA_IMG_MAX || ((b[0] + 256) % 256) !== 0xFF || ((b[1] + 256) % 256) !== 0xD8) return { ok: false, error: 'faltan_fotos', firmante: i, foto: k };
      fotos.push({ i, k, b });
    }
  }
  // PDF firmado
  let pdf; try { pdf = Utilities.base64Decode(String(body.pdf || '').replace(/^data:[^,]*,/, '')); } catch (e) { return { ok: false, error: 'archivo_invalido' }; }
  if (pdf.length > LEGAJO_MAX_MB * 1048576) return { ok: false, error: 'muy_grande', max_mb: LEGAJO_MAX_MB };
  if (String.fromCharCode(pdf[0], pdf[1], pdf[2], pdf[3]) !== '%PDF') return { ok: false, error: 'no_es_pdf' };
  const op = firmaOp_(p.ref); if (!op) return { ok: false, error: 'no_encontrado' };
  if (txtP_(op.o.anulada)) return { ok: false, error: 'anulada' };
  const hash = sha256_(pdf), cierre = new Date(), tz = Session.getScriptTimeZone();
  const leg = gestoriaGuardarLegajo_(op.sh, op.headers, op.fila, op.o, pdf, u, 'Firma DOM ' + fid + ' · SHA-256 ' + hash);
  // Fotos de respaldo: carpeta privada por firma
  const carpeta = subcarpeta_(subcarpeta_(carpetaGestoria_(), 'Respaldos de firma'), fid);
  fotos.forEach(f => carpeta.createFile(Utilities.newBlob(f.b, 'image/jpeg', `${f.i + 1}-${firmantes[f.i].rol || 'firmante'}-${f.k}.jpg`)));
  const ub = body.ubicacion, ubic = ub && isFinite(ub.lat) && isFinite(ub.lng) ? `${Number(ub.lat).toFixed(5)},${Number(ub.lng).toFixed(5)} (±${Math.round(Number(ub.precision) || 0)} m)` : '';
  const docs = (Array.isArray(body.documentos) ? body.documentos : []).map(x => txtP_(x).slice(0, 80)).slice(0, 10);
  // Copia al cliente (solo si confirmó su mail con el código)
  let copia = '';
  if (verificacion === 'codigo_mail' && p.email) {
    try {
      const emp = firmaEmpresa_(op.o);
      enviarMail_({ to: p.email, name: emp, subject: `Documentación firmada · ${emp}`,
        htmlBody: `<p>Hola ${txtP_(op.o.titular)}:</p><p>Te enviamos la copia de la documentación que firmaste hoy (${docs.join(', ')}).</p>` +
          `<p>Código de la firma: <b>${fid}</b><br>Podés comprobar en cualquier momento que este PDF no fue modificado en <a href="${FIRMA_VERIFICAR_URL}?id=${fid}">${FIRMA_VERIFICAR_URL}</a></p>`,
        attachments: [Utilities.newBlob(pdf, 'application/pdf', leg.nombre || 'Documentacion firmada.pdf')], conCopia: true });
      copia = 'mail ' + p.email;
    } catch (e) { copia = 'no enviada: ' + String(e).slice(0, 80); }
  }
  const sh = hojaFirmas_(), headers = asegurarColumnas_(sh, COL_FIRMAS);
  const fila = { id: fid, origen: 'gestoria', ref: p.ref, tipo: txtP_(op.o.tipo), empresa: txtP_(op.o.empresa), titular: txtP_(op.o.titular), dni: txtP_(op.o.dni), email: p.email || '',
    verificacion, motivo_presencial: motivo, firmantes: firmantes.map(f => `${f.nombre} (${f.rol}${f.dni ? ', DNI ' + f.dni : ''})`).join(' · '), documentos: docs.join(' · '), hash,
    pdf_url: leg.url || '', evidencias_url: carpeta.getUrl(), inicio: new Date(p.inicio), cierre, por: u.nombre, dispositivo: txtP_(body.dispositivo).slice(0, 200), ubicacion: ubic, copia_cliente: copia, controles: txtP_(body.controles).slice(0, 600) };
  sh.appendRow(filaSegura_(headers.map(k => k === 'inicio' || k === 'cierre' ? (fila[k] || '') : gestoriaCelda_(k === 'dni' ? 'dni' : 'notas', fila[k] == null ? '' : fila[k]))));
  CacheService.getScriptCache().remove('firma_' + fid);
  return { ok: true, fid, hash, cierre: Utilities.formatDate(cierre, tz, "yyyy-MM-dd'T'HH:mm:ss"), url: leg.url, nombre: leg.nombre, fecha: leg.fecha, por: leg.por, copia, verificar: FIRMA_VERIFICAR_URL + '?id=' + fid };
}

// Público: ¿existe esta firma? ¿el PDF que tengo es el mismo que se firmó? (sin datos personales completos)
function firmaVerificar_(body) {
  const cache = CacheService.getScriptCache(), k = 'firma_verif_' + Utilities.formatDate(new Date(), 'GMT', 'HH:mm'), n = Number(cache.get(k) || 0);
  if (n > 60) return { ok: false, error: 'muchos_pedidos' };
  cache.put(k, String(n + 1), 120);
  const id = String(body.id || '').trim().toUpperCase();
  if (!/^FD-\d{8}-[A-Z0-9]{6}$/.test(id)) return { ok: false, error: 'codigo_invalido' };
  hojaFirmas_();
  const r = leerHoja_(HOJA_FIRMAS).find(x => txtP_(x.id) === id);
  if (!r) return { ok: true, existe: false, id };
  const tz = Session.getScriptTimeZone(), f = (v) => v instanceof Date ? Utilities.formatDate(v, tz, 'dd/MM/yyyy HH:mm') : txtP_(v);
  const iniciales = (t) => txtP_(t).split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase() + '.').join(' ');
  const hash = txtP_(r.hash), dado = String(body.hash || '').trim().toLowerCase();
  return { ok: true, existe: true, id, empresa: txtP_(r.empresa) === 'motorplan' ? 'MotorPlan' : 'X5 Argentina', tipo: txtP_(r.tipo) === 'rescision' ? 'Rescisión' : 'Entrega de unidad',
    titular: iniciales(r.titular), documentos: txtP_(r.documentos), verificacion: txtP_(r.verificacion) === 'codigo_mail' ? 'Código enviado al mail del cliente' : 'Presencial, con DNI a la vista',
    firmado: f(r.cierre), hash, coincide: dado ? dado === hash : null };
}


/* ══ Reprogramar leads vencidos (v2.28) ════════════════════════════════
   Gerencia o el jefe le pone nueva fecha y hora límite a muchos leads pendientes de una vez
   (el CRM los reparte de a N por día y por asesor). Se borra la marca de aviso para que,
   si vuelven a vencer, avise otra vez por Telegram. */
const REPROGRAMAR_MAX = 1500;
function leadsReprogramar_(body, u) {
  if (!esSupervision_(u)) return { ok: false, error: 'sin_permiso' };
  const plan = Array.isArray(body.plan) ? body.plan.slice(0, REPROGRAMAR_MAX) : [];
  if (!plan.length) return { ok: false, error: 'sin_filas' };
  const personal = personalLimpio_().filter(p => !fueraDeVentas_(p.rol));
  const puedeVer = visibilidad_(u, personal);
  const sh = obtenerHoja_(HOJAS.leads), headers = asegurarColumnas_(sh, COLUMNAS[HOJAS.leads]);
  const data = sh.getDataRange().getValues(), c = (h) => headers.indexOf(h);
  const fila = {}; for (let i = 1; i < data.length; i++) fila[String(data[i][c('id')]).replace(/^'/, '')] = i;
  let hechos = 0; const saltados = [];
  plan.forEach(x => {
    const id = String(x && x.id || ''), i = fila[id];
    const f = String(x && x.fecha_asignacion || ''), h = String(x && x.hora_limite || '');
    if (i == null) return saltados.push({ id, motivo: 'no_encontrado' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || !/^\d{1,2}:\d{2}$/.test(h)) return saltados.push({ id, motivo: 'datos_invalidos' });
    const row = data[i];
    if (String(row[c('estado')]) !== 'pendiente') return saltados.push({ id, motivo: 'no_pendiente' });
    if (!puedeVer(String(row[c('asignado_a')]))) return saltados.push({ id, motivo: 'sin_permiso' });
    row[c('fecha_asignacion')] = valorParaCelda_('fecha_asignacion', f);
    row[c('hora_limite')] = valorParaCelda_('hora_limite', h.padStart(5, '0'));
    if (c('aviso_vencido') > -1) row[c('aviso_vencido')] = '';
    if (c('actualizado') > -1) row[c('actualizado')] = new Date();
    hechos++;
  });
  if (hechos) sh.getRange(1, 1, data.length, headers.length).setValues(filasSeguras_(data));
  return { ok: true, reprogramados: hechos, saltados };
}


/* ══ Reasignar leads en masa (v2.34) ══════════════════════════════════
   plan = [{ id, asesor }] armado en el CRM (a uno solo o repartido parejo). Solo leads abiertos que la persona ve,
   y solo hacia asesores activos de su alcance (gerencia: cualquiera). Opcional: plazo nuevo (fecha + hora límite).
   Deja la marca en las notas y manda un solo aviso por Telegram a cada asesor que recibe. */
function leadsReasignar_(body, u) {
  if (!esSupervision_(u)) return { ok: false, error: 'sin_permiso' };
  const plan = Array.isArray(body.plan) ? body.plan.slice(0, REPROGRAMAR_MAX) : [];
  if (!plan.length) return { ok: false, error: 'sin_filas' };
  const personal = personalLimpio_().filter(p => !fueraDeVentas_(p.rol));
  const puedeVer = visibilidad_(u, personal);
  const activos = {}; personal.forEach(p => { if (String(p.estado) === 'Activo' && ['Supervisor', 'Director Comercial General'].indexOf(p.rol) < 0 && puedeVer(p.nombre)) activos[p.nombre] = 1; });
  const plazo = body.plazo && /^\d{4}-\d{2}-\d{2}$/.test(String(body.plazo.fecha || '')) && /^\d{1,2}:\d{2}$/.test(String(body.plazo.hora || '')) ? body.plazo : null;
  const sh = obtenerHoja_(HOJAS.leads), headers = asegurarColumnas_(sh, COLUMNAS[HOJAS.leads]);
  const data = sh.getDataRange().getValues(), c = (h) => headers.indexOf(h);
  const fila = {}; for (let i = 1; i < data.length; i++) fila[String(data[i][c('id')]).replace(/^'/, '')] = i;
  const marca = '[' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM') + ' reasignado: ';
  const recibe = {}, saltados = []; let hechos = 0;
  plan.forEach(x => {
    const id = String(x && x.id || ''), dest = String(x && x.asesor || '').trim(), i = fila[id];
    if (i == null) return saltados.push({ id, motivo: 'no_encontrado' });
    if (!activos[dest]) return saltados.push({ id, motivo: 'destino_fuera_de_alcance' });
    const row = data[i], de = String(row[c('asignado_a')] || '').trim();
    if (ESTADOS_LEAD_ABIERTOS.indexOf(String(row[c('estado')] || 'pendiente')) < 0 || String(row[c('resultado')]) === 'venta') return saltados.push({ id, motivo: 'cerrado' });
    if (!puedeVer(de)) return saltados.push({ id, motivo: 'sin_permiso' });
    if (de === dest) return saltados.push({ id, motivo: 'mismo_asesor' });
    row[c('asignado_a')] = dest;
    if (c('notas') > -1) row[c('notas')] = (String(row[c('notas')] || '') ? String(row[c('notas')]) + ' ' : '') + marca + (de || 'sin asignar') + ' → ' + dest + ' por ' + u.nombre + ']';
    if (plazo) {
      row[c('fecha_asignacion')] = valorParaCelda_('fecha_asignacion', String(plazo.fecha));
      row[c('hora_limite')] = valorParaCelda_('hora_limite', String(plazo.hora).padStart(5, '0'));
    }
    if (c('aviso_vencido') > -1) row[c('aviso_vencido')] = '';
    if (c('actualizado') > -1) row[c('actualizado')] = new Date();
    recibe[dest] = (recibe[dest] || 0) + 1; hechos++;
  });
  if (hechos) sh.getRange(1, 1, data.length, headers.length).setValues(filasSeguras_(data));
  if (hechos && body.avisar !== false) Object.keys(recibe).forEach(n => {
    const html = '📋 <b>Te asignaron ' + recibe[n] + (recibe[n] === 1 ? ' lead' : ' leads') + '</b>\n\n' + u.nombre + ' te los pasó' + (plazo ? ', con plazo hasta el ' + Utilities.formatDate(new Date(plazo.fecha + 'T12:00:00'), Session.getScriptTimeZone(), 'dd/MM') + ' a las ' + plazo.hora : '') + '. Están en tu lista de leads.';
    try { enviarA_([n], html, HUB_URL + 'crm.html?tab=leads', 'Abrir mis leads'); } catch (e) { console.warn('aviso reasignación: ' + e); }
  });
  return { ok: true, reasignados: hechos, recibe, saltados };
}

/* ══ Solicitud online (v2.29) ══════════════════════════════════════════
   El vendedor genera un enlace único (vence a las SOL_HORAS horas) y se lo manda al cliente.
   El cliente carga sus datos (los de la Nota de Pedido), el DNI de los dos lados, el comprobante de la
   transferencia y firma la conformidad. La página arma el PDF y lo sube: queda en Drive (carpeta de
   legajos → «Solicitudes online») y el vendedor recibe el aviso para armar el contrato. */
const HOJA_SOL = 'Solicitudes online', SOL_HORAS = 72, SOL_MAX_MB = 15;
const COL_SOL = ['id', 'llave', 'creado', 'vence', 'asesor', 'entrevista_id', 'cliente', 'telefono', 'sistema', 'nro_contrato', 'codigo_plan', 'monto', 'transferencia', 'estado', 'enviada', 'archivo_id', 'archivo_url', 'datos', 'por', 'actualizado'];
const SISTEMAS_SOL = { '10': '10 anticipos', '5': '5 anticipos (negociación anticipada)', 'programado': 'Entrega programada' };
function hojaSol_() { return hojaContratos_(HOJA_SOL, COL_SOL); }
function solPublica_(x, conLlave) {
  x.sistema = String(x.sistema == null ? '' : x.sistema).replace(/^'/, '').trim();
  const o = { id: x.id, creado: x.creado, vence: x.vence, asesor: x.asesor, entrevista_id: x.entrevista_id, cliente: x.cliente, telefono: x.telefono,
    sistema: x.sistema, nro_contrato: x.nro_contrato, codigo_plan: x.codigo_plan, monto: Number(x.monto) || 0, transferencia: x.transferencia, estado: solEstado_(x), enviada: x.enviada, tiene_pdf: !!x.archivo_id };
  if (conLlave) o.llave = x.llave;
  return o;
}
function solEstado_(x) {
  if (x.estado === 'pendiente' && x.vence && new Date(x.vence) < new Date()) return 'vencida';
  return x.estado || 'pendiente';
}
function listarSolicitudes_(u) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA_SOL); if (!sh) return [];
  const ve = visibilidad_(u, personalLimpio_());
  return leerP_(sh, COL_SOL).filter(x => ve(x.asesor)).map(x => solPublica_(x, x.asesor === u.nombre)).slice(-300);
}
function despacharSolicitudes_(body, u) {
  if (esPersonal_(u) || esRRHH_(u) || esControl_(u)) return { ok: false, error: 'sin_permiso' };
  const a = body.action;
  if (a === 'solicitudes_datos') return { ok: true, solicitudes: listarSolicitudes_(u) };
  const sh = hojaSol_(), todas = leerP_(sh, COL_SOL), ve = visibilidad_(u, personalLimpio_());
  if (a === 'solicitud_crear') {
    if (esSupervisor_(u) && !esDirector_(u)) return { ok: false, error: 'solo_lectura' };
    const cliente = txtP_(body.cliente).slice(0, 80), sistema = String(body.sistema || '');
    if (!cliente) return { ok: false, error: 'falta_cliente' };
    if (!SISTEMAS_SOL[sistema]) return { ok: false, error: 'falta_sistema' };
    const codigo = txtP_(body.codigo_plan).toUpperCase().slice(0, 20);
    const plan = codigo ? leerPrecios_().filter(p => String(p.codigo).toUpperCase() === codigo)[0] : null;
    const monto = plan ? (Number(plan.cuota) || 0) + (Number(plan.sellado) || 0) : (montoPrecio_(body.monto) || 0);
    const ahora = new Date(), x = {
      id: 'S' + Utilities.formatDate(ahora, Session.getScriptTimeZone(), 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10),
      llave: Utilities.getUuid().replace(/-/g, ''), creado: ahora, vence: new Date(ahora.getTime() + SOL_HORAS * 3600000),
      asesor: u.nombre, entrevista_id: txtP_(body.entrevista_id).slice(0, 40), cliente, telefono: txtP_(body.telefono).slice(0, 25),
      sistema: "'" + sistema, nro_contrato: txtP_(body.nro_contrato).replace(/[^\w\/ -]/g, '').slice(0, 20), codigo_plan: codigo, monto, transferencia: txtP_(body.transferencia).slice(0, 400), estado: 'pendiente', por: u.nombre };
    escribirP_(sh, COL_SOL, 0, x);
    return { ok: true, solicitud: solPublica_(x, true) };
  }
  const x = todas.find(y => String(y.id) === String(body.id));
  if (!x) return { ok: false, error: 'no_encontrada' };
  if (!ve(x.asesor)) return { ok: false, error: 'sin_permiso' };
  if (a === 'solicitud_detalle') {
    let datos = {}; try { datos = JSON.parse(x.datos || '{}'); } catch (e) {}
    return { ok: true, solicitud: solPublica_(x, x.asesor === u.nombre), datos };
  }
  if (a === 'solicitud_pdf') {
    if (!x.archivo_id) return { ok: false, error: 'sin_pdf' };
    const f = DriveApp.getFileById(x.archivo_id);
    return { ok: true, nombre: f.getName(), pdf: Utilities.base64Encode(f.getBlob().getBytes()) };
  }
  if (a === 'solicitud_eliminar') {
    // Para pruebas o errores: la borra del todo (registro + PDF a la papelera de Drive)
    if (x.asesor !== u.nombre && !esGerente_(u)) return { ok: false, error: 'sin_permiso' };
    if (x.archivo_id) { try { DriveApp.getFileById(x.archivo_id).setTrashed(true); } catch (e) {} }
    sh.deleteRow(x._fila);
    return { ok: true };
  }
  if (a === 'solicitud_anular') {
    if (x.asesor !== u.nombre && !esSupervision_(u)) return { ok: false, error: 'sin_permiso' };
    if (x.estado === 'enviada') return { ok: false, error: 'ya_enviada' };
    x.estado = 'anulada'; escribirP_(sh, COL_SOL, x._fila, x);
    return { ok: true };
  }
  return { ok: false, error: 'accion_invalida' };
}
function solPorEnlace_(s, k) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA_SOL); if (!sh) return { error: 'no_encontrada' };
  const x = leerP_(sh, COL_SOL).find(y => String(y.id) === String(s || ''));
  if (!x || !k || String(x.llave) !== String(k)) return { error: 'no_encontrada' };
  const est = solEstado_(x);
  if (est !== 'pendiente') return { error: est, x };
  return { x, sh };
}
function solicitudVer_(s, k) {
  const r = solPorEnlace_(s, k);
  if (r.error) return { ok: false, error: r.error, asesor: r.x ? String(r.x.asesor).split(' ')[0] : '' };
  const x = r.x; x.sistema = String(x.sistema).replace(/^'/, '').trim();
  return { ok: true, id: x.id, cliente: x.cliente, asesor: x.asesor, asesor_corto: String(x.asesor).split(' ')[0], sistema: x.sistema, sistema_texto: SISTEMAS_SOL[x.sistema] || '',
    nro_contrato: x.nro_contrato, codigo_plan: x.codigo_plan, monto: Number(x.monto) || 0, transferencia: x.transferencia, vence: x.vence };
}
function solicitudEnviar_(body, avisos) {
  const r = solPorEnlace_(body.s, body.k);
  if (r.error) return { ok: false, error: r.error };
  const x = r.x, d = body.datos && typeof body.datos === 'object' ? body.datos : null;
  x.sistema = String(x.sistema).replace(/^'/, '').trim();
  if (!d || !txtP_(d.apellido) || !txtP_(d.nombres) || !txtP_(d.documento)) return { ok: false, error: 'faltan_datos' };
  if (!d.acepta_condiciones || !d.acepta_datos || ((x.sistema === '5' || x.sistema === 'programado') && !d.acepta_anexo)) return { ok: false, error: 'falta_aceptar' };
  let bytes; try { bytes = Utilities.base64Decode(String(body.pdf || '').replace(/^data:[^,]*,/, '')); } catch (e) { return { ok: false, error: 'archivo_invalido' }; }
  if (!bytes.length) return { ok: false, error: 'archivo_invalido' };
  if (bytes.length > SOL_MAX_MB * 1048576) return { ok: false, error: 'muy_grande', max_mb: SOL_MAX_MB };
  const tz = Session.getScriptTimeZone(), ahora = new Date();
  const nombre = `Solicitud ${x.id} - ${txtP_(d.apellido)} ${txtP_(d.nombres)} - DNI ${txtP_(d.documento)} - ${Utilities.formatDate(ahora, tz, 'yyyy-MM-dd')}.pdf`.replace(/[\\/:*?"<>|]/g, ' ');
  const carpeta = subcarpeta_(carpetaLegajos_(), 'Solicitudes online');
  const f = carpeta.createFile(Utilities.newBlob(bytes, 'application/pdf', nombre));
  const limpio = {}; Object.keys(d).slice(0, 60).forEach(k => { const v = d[k]; limpio[k] = typeof v === 'boolean' ? v : txtP_(v).slice(0, 200); });
  limpio.recibida = Utilities.formatDate(ahora, tz, 'dd/MM/yyyy HH:mm');
  x.estado = 'enviada'; x.enviada = ahora; x.archivo_id = f.getId(); x.archivo_url = f.getUrl(); x.datos = JSON.stringify(limpio);
  escribirP_(r.sh, COL_SOL, x._fila, x);
  const html = `📝 <b>Solicitud online recibida</b>\n\n👤 <b>${esc_(limpio.apellido)}, ${esc_(limpio.nombres)}</b> · DNI ${esc_(limpio.documento)}\n📦 ${esc_(SISTEMAS_SOL[x.sistema] || '')}` +
    (x.codigo_plan ? ` · plan ${esc_(x.codigo_plan)}` : '') + `\n🧾 Con DNI, comprobante de transferencia y conformidad firmada.\n\nArmá el contrato con estos datos.`;
  avisos.push(() => enviarA_([x.asesor], html, HUB_URL + 'crm.html?tab=agenda', 'Ver la solicitud'));
  avisos.push(() => enviarA_(supervisoresDe_(x.asesor), html + `\n👤 Asesor: <b>${esc_(x.asesor)}</b>`, HUB_URL + 'crm.html?tab=agenda', 'Ver la solicitud'));
  return { ok: true };
}


/* ── Hubbie: frases no entendidas ─────────────────────────────────
   Cada vez que Hubbie responde «No te entendí», guarda la frase en la hoja «Hubbie»
   (fecha, vendedor, frase, dónde: app o hub). Sirve para sumar formas de decir las cosas. */
const HOJA_HUBBIE = 'Hubbie';
const COL_HUBBIE = ['fecha', 'usuario', 'frase', 'donde'];
function anotarFraseHubbie_(body, u) {
  const frase = String(body.texto || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!frase) return { ok: true };
  const donde = String(body.donde || '') === 'hub' ? 'hub' : 'app';
  const lk = LockService.getScriptLock(); lk.waitLock(15000);
  try {
    const sh = hojaContratos_(HOJA_HUBBIE, COL_HUBBIE), h = asegurarColumnas_(sh, COL_HUBBIE);
    const fila = { fecha: new Date(), usuario: u.nombre, frase: frase, donde: donde };
    sh.appendRow(filaSegura_(h.map(c => fila[c] != null ? fila[c] : '')));
  } finally { lk.releaseLock(); }
  return { ok: true };
}


/* ── Accesos (v2.24) ──────────────────────────────────────────────
   Hoja «Accesos»: una fila por persona con su último ingreso con clave, su última actividad
   (cualquier uso del Hub con la sesión abierta) y cuántas veces ingresó con clave.
   La sesión dura 30 días y se renueva sola mientras se usa: quien no cerró sesión
   no vuelve a escribir la clave, por eso «último ingreso» puede ser viejo y «última actividad» de hoy.
   La actividad se anota como mucho cada 20 minutos por persona, para no escribir en cada pedido. */
const HOJA_ACCESOS = 'Accesos';
const COL_ACCESOS = ['nombre', 'ultimo_ingreso', 'ultima_actividad', 'ingresos'];
function registrarAcceso_(nombre, tipo) {
  try {
    const cache = CacheService.getScriptCache();
    const k = 'acceso_' + Utilities.base64EncodeWebSafe(String(nombre)).slice(0, 80);
    if (tipo !== 'ingreso' && cache.get(k)) return;
    const sh = hojaContratos_(HOJA_ACCESOS, COL_ACCESOS), h = asegurarColumnas_(sh, COL_ACCESOS);
    const vals = sh.getDataRange().getValues(), iN = h.indexOf('nombre'), ahora = new Date();
    let fila = -1;
    for (let i = 1; i < vals.length; i++) if (mismoNombre_(vals[i][iN], nombre)) { fila = i + 1; break; }
    if (fila < 0) {
      const o = { nombre: nombre, ultimo_ingreso: tipo === 'ingreso' ? ahora : '', ultima_actividad: ahora, ingresos: tipo === 'ingreso' ? 1 : 0 };
      sh.appendRow(filaSegura_(h.map(c => o[c] != null ? o[c] : '')));
    } else {
      sh.getRange(fila, h.indexOf('ultima_actividad') + 1).setValue(ahora);
      if (tipo === 'ingreso') {
        sh.getRange(fila, h.indexOf('ultimo_ingreso') + 1).setValue(ahora);
        const c = sh.getRange(fila, h.indexOf('ingresos') + 1); c.setValue((Number(c.getValues()[0][0]) || 0) + 1);
      }
    }
    cache.put(k, '1', 20 * 60);
  } catch (e) { console.warn('No se pudo anotar el acceso: ' + e); }
}


/* ══ Tarjeta digital del vendedor (v2.35) ═════════════════════════════
 * Enlace fijo por vendedor: tarjeta.html?v=<nombre-apellido>. Ese enlace va impreso en el QR de su agenda.
 * Nombre y celular salen de la hoja Personal (columna «telefono»); la foto, de la hoja «Tarjetas».
 * Si el vendedor ya no está activo, la tarjeta muestra a su jefe (reporta_a) o, si no, a gerencia.
 * Solo sale lo que va en una tarjeta de presentación: nunca rol, clave, Telegram ni datos de clientes. */
const HOJA_TARJETAS = 'Tarjetas';
const COL_TARJETAS = ['nombre', 'foto', 'actualizado', 'visitas', 'whatsapp', 'llamadas', 'contactos'];
const ROLES_SIN_TARJETA = [ROL_PERSONAL, ROL_RRHH, ROL_CONTROL, ROL_GESTORIA];

function slugNombre_(n) {
  return String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
function hojaTarjetas_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(HOJA_TARJETAS);
  if (!sh) { sh = ss.insertSheet(HOJA_TARJETAS); sh.getRange(1, 1, 1, COL_TARJETAS.length).setValues([COL_TARJETAS]); }
  return sh;
}
function filaTarjeta_(sh, nombre) {
  const datos = sh.getDataRange().getValues();
  for (let i = 1; i < datos.length; i++) if (mismoNombre_(datos[i][0], nombre)) return i + 1;
  return 0;
}
function fotosTarjetas_() {
  const out = {};
  leerHoja_(HOJA_TARJETAS).forEach(t => { if (t.nombre) out[String(t.nombre).replace(/\s+/g, ' ').trim()] = t; });
  return out;
}
function datoTarjeta_(p, fotos) {
  const tel = telP_(p.telefono), t = fotos[String(p.nombre).replace(/\s+/g, ' ').trim()] || {};
  return { nombre: String(p.nombre).replace(/\s+/g, ' ').trim(), tel: tel.length === 10 ? tel : '', foto: String(t.foto || '').indexOf('data:image/') === 0 ? t.foto : '' };
}
function puedeTarjeta_(p) { return p && esActivo_(p.estado) && ROLES_SIN_TARJETA.indexOf(p.rol) === -1; }

function tarjetaPublica_(v) {
  const slug = slugNombre_(v);
  if (!slug || slug.length > 80) return { ok: false, error: 'no_existe' };
  const cache = CacheService.getScriptCache(), k = 'tarjeta_' + slug, guardada = cache.get(k);
  if (guardada) { try { return JSON.parse(guardada); } catch (e) {} }
  const gente = leerHoja_(HOJAS.personal), fotos = fotosTarjetas_();
  const p = gente.find(x => slugNombre_(x.nombre) === slug);
  let r;
  if (puedeTarjeta_(p) && telP_(p.telefono).length === 10) {
    r = { ok: true, activo: true, vendedor: datoTarjeta_(p, fotos) };
  } else {
    // Ya no está (o no tiene celular cargado): su jefe, o si no gerencia, para que el cliente no quede sin respuesta
    const conTel = x => puedeTarjeta_(x) && telP_(x.telefono).length === 10;
    const jefe = p && p.reporta_a ? gente.find(x => mismoNombre_(x.nombre, p.reporta_a) && conTel(x)) : null;
    const otro = jefe || gente.find(x => x.rol === 'Gerente Comercial' && conTel(x)) || gente.find(x => x.rol === 'Jefe de Ventas' && conTel(x));
    r = { ok: true, activo: false, existia: !!p, reemplazo: otro ? datoTarjeta_(otro, fotos) : null };
  }
  try { const t = JSON.stringify(r); if (t.length < 95000) cache.put(k, t, 300); } catch (e) {}
  return r;
}

// Cuenta visitas y toques de botones (sin datos del cliente). Se guarda en la fila del vendedor.
function tarjetaToque_(v, que, o) {
  let col = { visita: 'visitas', whatsapp: 'whatsapp', llamar: 'llamadas', contacto: 'contactos' }[String(que)];
  if (!col) return { ok: false };
  if (String(o) === 'folleto') col += '_folleto';   // lo que trajo el folleto se cuenta aparte de la agenda
  const slug = slugNombre_(v), p = leerHoja_(HOJAS.personal).find(x => slugNombre_(x.nombre) === slug);
  if (!puedeTarjeta_(p) || !sumaTope_('tarjeta_' + slug + col, 100, 3600)) return { ok: true };
  const lk = LockService.getScriptLock();
  if (!lk.tryLock(5000)) return { ok: true };
  try {
    const sh = hojaTarjetas_(), heads = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(h => String(h).trim().toLowerCase());
    let c = heads.indexOf(col) + 1;
    if (!c) { c = heads.length + 1; sh.getRange(1, c).setValue(col); }
    let f = filaTarjeta_(sh, p.nombre);
    if (!f) { f = sh.getLastRow() + 1; sh.getRange(f, 1).setValue(celdaSegura_(String(p.nombre).replace(/\s+/g, ' ').trim())); }
    const celda = sh.getRange(f, c);
    celda.setValue((Number(celda.getValues()[0][0]) || 0) + 1);
  } finally { lk.releaseLock(); }
  return { ok: true };
}

// Lo que ve cada uno en «Mi tarjeta»; gerencia ve además a todos los vendedores activos (para imprimir los QR)
function tarjetaMia_(u) {
  const gente = leerHoja_(HOJAS.personal), fotos = fotosTarjetas_();
  const fila = p => {
    const d = datoTarjeta_(p, fotos), t = fotos[d.nombre] || {};
    return { nombre: d.nombre, slug: slugNombre_(p.nombre), tel: d.tel, foto: d.foto, rol: p.rol,
      visitas: Number(t.visitas) || 0, whatsapp: Number(t.whatsapp) || 0, llamadas: Number(t.llamadas) || 0, contactos: Number(t.contactos) || 0,
      visitas_folleto: Number(t.visitas_folleto) || 0, whatsapp_folleto: Number(t.whatsapp_folleto) || 0 };
  };
  const yo = gente.find(x => mismoNombre_(x.nombre, u.nombre));
  const out = { ok: true, yo: yo && puedeTarjeta_(yo) ? fila(yo) : null, gerencia: esGerente_(u) };
  if (esGerente_(u)) out.todos = gente.filter(puedeTarjeta_).map(fila);
  return out;
}

// Guarda la foto (JPEG chico, ya recortado en el teléfono). Cada uno la suya; gerencia, la de cualquiera.
function tarjetaFoto_(body, u) {
  const nombre = String(body.nombre || u.nombre).replace(/\s+/g, ' ').trim();
  if (!mismoNombre_(nombre, u.nombre) && !esGerente_(u)) return { ok: false, error: 'sin_permiso' };
  const p = leerHoja_(HOJAS.personal).find(x => mismoNombre_(x.nombre, nombre));
  if (!puedeTarjeta_(p)) return { ok: false, error: 'no_existe' };
  const foto = String(body.foto || '');
  if (foto && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(foto)) return { ok: false, error: 'formato' };
  if (foto.length > 48000) return { ok: false, error: 'muy_grande' };
  const sh = hojaTarjetas_();
  let f = filaTarjeta_(sh, nombre);
  if (!f) { f = sh.getLastRow() + 1; sh.getRange(f, 1).setValue(celdaSegura_(nombre)); }
  sh.getRange(f, 2, 1, 2).setValues(filasSeguras_([[foto, Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm')]]));
  CacheService.getScriptCache().remove('tarjeta_' + slugNombre_(nombre));
  return { ok: true };
}

// ── DOMino Vida: las entrevistas propias, para verlas en la agenda personal ──────────
// La llave es de solo lectura y sirve solo para esto: no abre sesión. Se corta si la persona deja de estar
// activa. Para anular todas las llaves juntas, cambiar la propiedad VIDA_SERIE del script (por ejemplo, a 2).
// Nunca salen leads, teléfonos, vehículos, montos ni notas.
function vidaFirma_(datos) {
  return firma_('vida:' + (PropertiesService.getScriptProperties().getProperty('VIDA_SERIE') || '1') + ':' + datos);
}
function vidaLlave_(nombre) {
  const datos = Utilities.base64EncodeWebSafe(Utilities.newBlob(nombre).getBytes()).replace(/=+$/, '');
  return datos + '.' + vidaFirma_(datos);
}
function vidaPersona_(llave) {
  const x = String(llave || '').split('.');
  if (x.length !== 2 || !x[0] || vidaFirma_(x[0]) !== x[1]) return null;
  const nombre = Utilities.newBlob(Utilities.base64DecodeWebSafe(x[0])).getDataAsString();
  const p = personalLimpio_().find(y => String(y.nombre) === nombre);
  return p && String(p.estado) === 'Activo' ? p : null;
}
function vidaDatos_(body) {
  const persona = vidaPersona_(body.k), esDia = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v));
  if (!persona) return { ok: false, error: 'clave' };
  if (!esDia(body.desde) || !esDia(body.hasta)) return { ok: false, error: 'fecha_invalida' };
  const items = leerHoja_(HOJAS.agenda)
    .filter(a => mismoNombre_(a.asesor, persona.nombre) && a.id && String(a.fecha) >= body.desde && String(a.fecha) <= body.hasta)
    .slice(0, 300)
    .map(a => ({
      id: String(a.id), n: 'Entrevista con ' + (String(a.cliente || '').trim() || 'cliente'), fecha: String(a.fecha), hora: String(a.hora || ''),
      dur: 60, lugar: String(a.lugar || ''), estado: a.estado === 'realizado' ? 'hecho' : a.estado === 'cancelado' ? 'cancelado' : 'activo'
    }));
  return { ok: true, items: items };
}
