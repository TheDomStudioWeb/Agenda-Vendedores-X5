/* ══════════════════════════════════════════════════════════════════
   Objeciones X5 Cuyo · contenido del Entrenador y del CRM
   Reglas reales confirmadas por gerencia (02/12/2026):
   · Al firmar se paga el anticipo y el sellado de la solicitud (con «2 juntos», los dos anticipos).
   · No hay devoluciones de señas ni reservas: nunca prometer devolución.
   · El arrepentimiento no se usa como argumento ni se promete.
   · Bonificaciones que puede ofrecer el asesor: las de la entrega básica (alistamiento, kit de seguridad,
     lavado, polarizado en 0 km, sellado sin cargo). Cualquier otra cosa, con gerencia.
   · Única fecha límite real: el cierre de mes (último día del mes en curso).
   · Sin estadísticas inventadas, sin «la más baja de Mendoza», sin bajas automáticas.
   {cierre} se reemplaza por la fecha real de cierre de mes; {dias} por los días que faltan.
   ══════════════════════════════════════════════════════════════════ */
(function () {
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  function cierreMes(hoy) {
    const d = hoy ? new Date(hoy) : new Date();
    const fin = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const dias = Math.round((new Date(fin.getFullYear(), fin.getMonth(), fin.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    return { fecha: `${DIAS[fin.getDay()]} ${fin.getDate()}/${String(fin.getMonth() + 1).padStart(2, '0')}`, dias };
  }
  function texto(t, hoy) {
    const c = cierreMes(hoy);
    return String(t).replace(/\{cierre\}/g, c.fecha).replace(/\{dias\}/g, c.dias === 0 ? 'hoy es el último día' : c.dias === 1 ? 'falta 1 día' : `faltan ${c.dias} días`);
  }

  const REGLAS = [
    { t: 'Qué se paga al firmar', d: 'El anticipo y el sellado de la solicitud. Si eligió «2 juntos», los dos anticipos y el sellado.' },
    { t: 'Devoluciones', d: 'No hay devoluciones de señas ni de reservas. Nunca prometas «si no te convence, te la devolvemos».' },
    { t: 'Arrepentimiento', d: 'No lo uses como argumento ni lo prometas.' },
    { t: 'Qué podés bonificar', d: 'Lo que ya trae la entrega básica: alistamiento, kit de seguridad, lavado, polarizado (0 km) y sellado sin cargo. Cualquier otra cosa, con gerencia.' },
    { t: 'Única fecha límite real', d: 'El cierre de mes: el último día del mes en curso ({cierre}).' },
    { t: 'Lo que no se dice', d: 'Ni «el anticipo más bajo de Mendoza», ni «tasa 0%», ni «el cupo se pierde mañana», ni fechas de entrega garantizadas. Todo monto, sujeto a aprobación crediticia.' }
  ];

  /* etapa: primer contacto · entrevista · cierre */
  const OBJ = [
    {
      id: 'dinero', corta: 'No tengo la plata', etapa: 'cierre',
      frases: ['No tengo la plata ahora.', 'Me encanta, pero hoy no tengo para arrancar.', 'Ahora estoy complicado con la plata.'],
      detras: 'Puede ser que de verdad hoy no le alcance, que el anticipo le parezca alto o que todavía no esté convencido: la plata es la excusa más fácil de decir.',
      aislar: '«¿Es por lo que hay que poner hoy para arrancar, o por el anticipo de todos los meses?»',
      no: ['«Llevate el presupuesto y volvé cuando tengas» (sin fecha ni hora).', '«Dejá una seña y si no te convence te la devolvemos» (no hay devoluciones).', 'Inventar un descuento para que cierre hoy.'],
      armas: [
        { t: 'Separar el arranque del anticipo', s: 'Te entiendo. Para arrancar se paga el primer anticipo y el sellado de la solicitud, nada más. ¿Lo que te frena es eso de hoy o el anticipo de todos los meses?' },
        { t: 'Si es el anticipo: bajarlo a su medida', s: 'Armemos el plan con un anticipo que puedas pagar tranquilo. Decime un número cómodo por mes y te muestro a qué llegás con eso.' },
        { t: 'Si es el arranque: fecha concreta', s: '¿Para cuándo tendrías el primer anticipo? Las condiciones de este mes valen hasta el {cierre}. Dejemos el día y la hora agendados.' }
      ]
    },
    {
      id: 'terceros', corta: 'Lo tengo que hablar con otra persona', etapa: 'cierre',
      frases: ['Lo tengo que hablar con mi señora.', 'Sin consultarlo con mi marido no hago nada.', 'Lo tengo que ver con mi socio.'],
      detras: 'Puede ser una decisión compartida de verdad, miedo a decidir solo o una duda propia que no dice.',
      aislar: '«Me parece perfecto que lo decidan juntos. Si dependiera solo de vos, ¿lo harías hoy?» Si dice que sí, la duda es del otro; si no, hay otra objeción.',
      no: ['«Dale, charlalo y avisame» (sin fecha).', '«Si a ella no le gusta, te devolvemos la plata» (no hay devoluciones).', 'Cuestionar a la pareja o al socio.'],
      armas: [
        { t: 'Sumarlo ahora', s: '¿Querés que lo llamemos ahora y se lo explico en dos minutos? Así no tenés que contarle los números de memoria.' },
        { t: 'Encuentro con los dos', s: 'Busquemos un momento en que estén los dos: ¿mañana a la tarde o el sábado a la mañana? Paso por tu casa o vienen a la oficina.' },
        { t: 'Resumen correcto y fecha', s: 'Te mando el resumen por WhatsApp con el anticipo y cómo funciona, y quedamos en hablar los tres el día que me digas. ¿Qué día te queda bien?' }
      ]
    },
    {
      id: 'pensar', corta: 'Necesito pensarlo', etapa: 'cierre',
      frases: ['Dejame pensarlo.', 'Es una decisión importante, lo quiero pensar tranquilo.', 'Lo pienso y te aviso.'],
      detras: 'Casi siempre hay una duda concreta que no dijo: el anticipo, el tiempo de entrega o la confianza en el sistema.',
      aislar: '«Claro. Para pensarlo bien: ¿qué es lo que te queda dando vueltas, el anticipo, el tiempo de entrega o cómo funciona el plan?»',
      no: ['«Pensalo y avisame» (el cliente se enfría y no vuelve).', '«Todos dicen que lo van a pensar y no vuelven.»', 'Presionar con un plazo que no existe.'],
      armas: [
        { t: 'Encontrar la duda real', s: 'Me parece bien que lo pienses. Para ayudarte: ¿qué parte te genera dudas, el anticipo, el tiempo de entrega o cómo funciona el plan?' },
        { t: 'Resumen y próximo paso', s: 'Hagamos esto: te resumo lo que hablamos en tres puntos y lo pensás con eso. ¿Te llamo el jueves a la tarde o preferís el viernes?' },
        { t: 'La fecha real', s: 'Tomate el tiempo que necesites. Solo tené en cuenta que estas condiciones son las de este mes, que cierra el {cierre}.' }
      ]
    },
    {
      id: 'evaluando', corta: 'Estoy evaluando otras posibilidades', etapa: 'entrevista',
      frases: ['Estoy viendo otras opciones.', 'Estoy comparando con un crédito del banco.', 'Estoy evaluando con otra concesionaria.'],
      detras: 'Está comparando de verdad. Lo que necesita es comparar con los mismos datos, y casi nadie le da los números claros.',
      aislar: '«Bárbaro que compares. ¿Contra qué lo estás comparando: un crédito, otro plan o comprar contado más adelante?»',
      no: ['Hablar mal de la competencia.', '«Somos los más baratos de Mendoza» o «el anticipo más bajo».', 'Dejarlo ir sin el resumen por escrito y sin fecha.'],
      armas: [
        { t: 'Comparar con los mismos datos', s: 'Para comparar bien mirá tres cosas: cuánto ponés para arrancar, cuánto pagás por mes y desde cuándo retirás. Te dejo las tres nuestras por escrito.' },
        { t: 'Lo que sí tenemos', s: 'Con nosotros elegís usado o 0 km, y según tu capital entrás al sistema que más te conviene. Con lo que me contaste, te digo desde qué anticipo podés retirar.' },
        { t: 'Fecha para mirarlo juntos', s: '¿Cuándo tendrías las otras propuestas? Te llamo ese día y las comparamos juntos, número por número.' }
      ]
    },
    {
      id: 'averiguando', corta: 'Estoy averiguando', etapa: 'primer contacto',
      frases: ['Estoy averiguando nomás.', 'Solo quería saber cómo funciona.', 'Por ahora estoy mirando.'],
      detras: 'Está temprano en la decisión. No es momento de forzar el cierre: es momento de calificar y dejar un próximo paso.',
      aislar: '«Perfecto, para eso estoy. ¿Para cuándo te gustaría tener el vehículo?»',
      no: ['Soltarle toda la información y dejarlo ir sin sus datos.', 'Presionarlo como si ya estuviera para firmar.', 'Mandarle precios sueltos por WhatsApp sin calificarlo.'],
      armas: [
        { t: 'Calificar sin compromiso', s: 'Hagamos una cuenta rápida con tus números, sin compromiso: ¿cuánto podrías destinar por mes?' },
        { t: 'Mostrar a qué llega', s: 'Con ese número llegás a este monto. Mirá estas opciones que tenemos dentro de tu rango.' },
        { t: 'Próximo paso concreto', s: '¿Te parece si lo hablamos con más calma? Te llamo, paso por tu casa o venís a la oficina, como te quede mejor.' }
      ]
    },
    {
      id: 'tiempo', corta: 'Es mucho tiempo', etapa: 'entrevista',
      frases: ['Es mucho tiempo.', '¿Tanto tengo que esperar?', 'Yo lo necesito antes.'],
      detras: 'Necesita el vehículo antes, o no entendió desde cuándo puede retirar.',
      aislar: '«¿Para cuándo lo necesitás?»',
      no: ['Prometer una fecha de entrega exacta.', '«En dos meses lo tenés seguro.»', 'Decirle que no hay forma de acortarlo.'],
      armas: [
        { t: 'Explicar desde cuándo retira', s: 'No tenés que esperar a terminar el plan. Con lo que me contaste, te muestro desde qué anticipo podés retirar.' },
        { t: 'Cómo acortarlo', s: 'Si sumás capital, en efectivo o con tu usado, o pagás 2 anticipos por mes, llegás antes a la entrega. Con más capital entrás a un sistema más corto.' },
        { t: 'Comparar con esperar', s: 'Si en vez de entrar hoy juntás la plata por tu cuenta, el tiempo pasa igual y sin el vehículo asegurado.' }
      ]
    },
    {
      id: 'adelantado', corta: 'No quiero pagar por adelantado', etapa: 'cierre',
      frases: ['No quiero pagar por adelantado.', 'Me da desconfianza pagar sin llevarme el auto.', 'Hay mucha estafa, no pago nada antes.'],
      detras: 'Desconfianza, o no entendió que lo que paga es el primer anticipo del plan y no un pago suelto.',
      aislar: '«Te entiendo, hay mucha estafa. ¿Qué te daría tranquilidad para arrancar?»',
      no: ['Ofrecer devolución (no hay devoluciones).', 'Ponerse a la defensiva: «¿Por qué desconfiás? Somos una empresa seria.»', 'Prometer el arrepentimiento.'],
      armas: [
        { t: 'Qué es lo que paga', s: 'Lo que pagás hoy es tu primer anticipo del plan y el sellado de la solicitud. No es un pago suelto: es tu plan empezando a funcionar.' },
        { t: 'Respaldo a la vista', s: 'Todo queda en tu contrato, con tu número de solicitud. Si querés, venís a la oficina, conocés la empresa y lo hacemos acá.' },
        { t: 'Entregas reales', s: 'Mirá las entregas de clientes de Mendoza en nuestras redes: son personas que arrancaron igual que vos.' }
      ]
    },
    {
      id: 'contado', corta: 'Quiero comprar contado (no le alcanza)', etapa: 'entrevista',
      frases: ['No me interesa financiar, quiero comprar contado.', 'Yo prefiero juntar y comprar de contado.', 'No quiero deudas, tengo una parte y junto el resto.'],
      detras: 'No le gusta deber, pero tiene una parte de la plata. Lo que tiene puede ser su capital.',
      aislar: '«¿Cuánto tenés hoy para el vehículo y cuánto te faltaría?»',
      no: ['«La financiación no tiene costo» o «es tasa 0%».', 'Menospreciar su preferencia por el contado.', 'Prometer un sistema sin calcularlo.'],
      armas: [
        { t: 'Lo que tiene es su capital', s: 'Lo que juntaste no se pierde: lo usamos como capital. Con eso entrás a un sistema más corto y solo financiás lo que te falta.' },
        { t: 'Juntar o entrar', s: 'Si juntás lo que te falta por tu cuenta, ¿cuántos meses te lleva? Con el plan, en ese tiempo ya podés estar cerca de retirar.' },
        { t: 'Respetar y dejar la puerta abierta', s: 'Si preferís esperar, te entiendo. Dejame tus datos y te llamo en unas semanas para ver cómo vas.' }
      ]
    },
    {
      id: 'firma_sin_pago', corta: 'Firmo hoy y pago otro día', etapa: 'cierre',
      frases: ['Firmo hoy y mañana te pago.', 'Dejame firmado y el lunes te transfiero.', 'Ahora no tengo la clave del banco, firmo y pago después.'],
      detras: 'Falta de plata o del medio de pago hoy, o una duda de último momento.',
      aislar: '«¿Qué te impide hacerlo hoy: el medio de pago o alguna duda?»',
      no: ['Aceptar la firma sin día y hora de pago.', '«No pasa nada, cuando puedas me pagás.»', 'Retarlo o desconfiar en voz alta.'],
      armas: [
        { t: 'Cómo funciona', s: 'La solicitud se completa con el primer anticipo y el sellado. Hagámoslo ahora así te vas con todo listo.' },
        { t: 'Resolver el medio de pago', s: '¿Con qué medio te queda más cómodo pagar? Vemos ahora mismo cuál te sirve.' },
        { t: 'Si de verdad no puede hoy', s: 'Entonces dejemos día y hora: ¿mañana a las 10 venís a la oficina o paso por tu casa? Lo agendo ahora.' }
      ]
    }
  ];

  /* Duelos: cada turno tiene 4 respuestas creíbles con puntaje 0 a 3. El orden se mezcla al mostrarlas. */
  const DUELOS = [
    { id: 'd-dinero', obj: 'dinero', cliente: 'Carlos, 38 años', ctx: 'Calificado con el Armador. Le gustó el plan y el anticipo, pero frena al hablar de arrancar.', turnos: [
      { c: 'Me cierra todo, pero hoy no tengo la plata para arrancar.', o: [
        { p: 3, t: 'Te entiendo. Para arrancar es el primer anticipo y el sellado. ¿Lo que te frena es eso de hoy o el anticipo de todos los meses?', f: 'Separaste el arranque del anticipo: ahora sabés cuál es el problema real.' },
        { p: 1, t: 'No hay problema, llevate el presupuesto y cuando tengas la plata volvés.', f: 'Amable, pero sin fecha ni hora el cliente se enfría y no vuelve.' },
        { p: 0, t: 'Dejá una seña chica hoy y si después no te convence te la devolvemos.', f: 'En X5 no hay devoluciones de señas ni reservas. Prometerlo genera un reclamo seguro.' },
        { p: 2, t: '¿Para cuándo tendrías la plata? Así lo dejamos agendado.', f: 'Bien que pedís fecha, pero no averiguaste si el problema es el arranque o el anticipo.' } ] },
      { c: 'Lo de hoy. El anticipo lo puedo pagar, pero cobro el 10.', o: [
        { p: 2, t: 'Bárbaro, te llamo el 10 para hacerlo.', f: 'Bien la fecha, pero falta hora, y no le avisaste que las condiciones cambian a fin de mes.' },
        { p: 3, t: 'Perfecto. Las condiciones de este mes valen hasta el {cierre}. ¿Querés que dejemos la solicitud lista y agendamos el pago el 10 a la mañana, o lo hacemos antes del cierre?', f: 'Usaste la única fecha real (el cierre de mes) y dejaste día y hora.' },
        { p: 0, t: 'Si no lo hacés hoy, mañana sube todo un 10%.', f: 'Porcentaje inventado: le quita credibilidad a todo lo demás.' },
        { p: 1, t: 'Bueno, cuando cobres avisame.', f: 'Le dejaste el control sin fecha: lo más probable es que no avise.' } ] }
    ] },
    { id: 'd-terceros', obj: 'terceros', cliente: 'Diego, 44 años', ctx: 'Vino solo a la oficina. Ya vio los números y le gustan.', turnos: [
      { c: 'Está muy bueno, pero sin hablarlo con mi señora no pongo un peso.', o: [
        { p: 1, t: 'Lógico, charlalo tranquilo y mañana me contás.', f: 'Validaste, pero sin fecha y sin saber si la duda es solo de ella.' },
        { p: 3, t: 'Me parece perfecto que lo decidan juntos. Si dependiera solo de vos, ¿lo harías hoy?', f: 'Aislaste: ahora sabés si la duda es de ella o también tuya.' },
        { p: 0, t: 'Si a ella no le gusta, te devolvemos lo que pongas hoy.', f: 'No hay devoluciones. Es una promesa que la empresa no cumple.' },
        { p: 2, t: '¿Querés que te mande el resumen por WhatsApp para que se lo muestres?', f: 'Útil, pero el cliente va a explicar mal el plan si no estás vos.' } ] },
      { c: 'Sí, yo lo haría. Pero ella se preocupa por si después no podemos pagar.', o: [
        { p: 3, t: '¿La llamamos ahora y se lo explico en dos minutos? Si no puede, busquemos un momento con los dos: ¿mañana a la tarde o el sábado a la mañana?', f: 'La sumaste a la conversación y diste dos opciones concretas.' },
        { p: 2, t: 'Decile que el anticipo lo armamos a la medida de ustedes.', f: 'Buen argumento, pero lo va a repetir él, sin tu explicación.' },
        { p: 0, t: 'No te preocupes, eso no les va a pasar.', f: 'Promesa vacía: no respondés la preocupación real.' },
        { p: 1, t: 'Bueno, que lo piense y me avisan.', f: 'Cediste justo cuando estaba a favor.' } ] }
    ] },
    { id: 'd-pensar', obj: 'pensar', cliente: 'Sofía, 29 años', ctx: 'Entrevista en su casa. Escuchó todo con interés.', turnos: [
      { c: 'Me gustó mucho, pero es una decisión importante. Lo quiero pensar.', o: [
        { p: 0, t: 'Todos dicen que lo van a pensar y después no vuelven. Decidilo ahora.', f: 'Reprocharle rompe la confianza que armaste en la entrevista.' },
        { p: 1, t: 'Por supuesto, pensalo y el lunes hablamos.', f: 'Amable, pero no averiguaste qué la frena.' },
        { p: 3, t: 'Me parece bien. Para ayudarte a pensarlo: ¿qué te queda dando vueltas, el anticipo, el tiempo de entrega o cómo funciona?', f: 'Buscaste la duda real detrás del «lo pienso».' },
        { p: 2, t: 'Te dejo el resumen por escrito para que lo pienses con los números.', f: 'Bien el resumen, pero no sabés qué duda tiene.' } ] },
      { c: 'El tiempo. Lo necesito para trabajar y no puedo esperar tanto.', o: [
        { p: 3, t: 'No tenés que esperar a terminar el plan. Te muestro desde qué anticipo podés retirar, y si sumás capital o pagás 2 anticipos por mes, llegás antes.', f: 'Respondiste la duda real con cómo funciona el sistema de verdad.' },
        { p: 0, t: 'Tranquila, en dos meses lo tenés seguro.', f: 'Prometiste una fecha que no podés garantizar.' },
        { p: 1, t: 'Y sí, es un plan, lleva su tiempo.', f: 'Confirmaste su miedo sin darle una salida.' },
        { p: 2, t: '¿Para cuándo lo necesitás exactamente?', f: 'Buena pregunta, pero ya te dijo que es urgente: ahora tocaba mostrarle opciones.' } ] }
    ] },
    { id: 'd-evaluando', obj: 'evaluando', cliente: 'Martín, 41 años', ctx: 'Consulta por Meta Ads. Ya tiene una propuesta de crédito del banco.', turnos: [
      { c: 'Estoy evaluando con un crédito del banco también.', o: [
        { p: 0, t: 'El banco te mata con los intereses. Lo nuestro es tasa 0%.', f: 'Hablar mal de otro y decir «tasa 0%» es engañoso.' },
        { p: 3, t: 'Bárbaro que compares. Para hacerlo bien mirá tres cosas: cuánto ponés para arrancar, cuánto pagás por mes y desde cuándo lo retirás. Te dejo las tres nuestras por escrito.', f: 'Le diste un método para comparar, sin atacar a nadie.' },
        { p: 1, t: 'Dale, cualquier cosa me escribís.', f: 'Lo dejaste ir sin datos ni fecha.' },
        { p: 2, t: '¿Qué te ofrece el banco?', f: 'Bien que preguntás, pero falta ordenar la comparación.' } ] },
      { c: 'El banco me pide un anticipo grande que no tengo.', o: [
        { p: 2, t: 'Con nosotros arrancás con el primer anticipo y el sellado.', f: 'Dato correcto, pero falta el próximo paso.' },
        { p: 3, t: 'Con nosotros arrancás con el primer anticipo y el sellado de la solicitud. ¿Te parece si armamos tu plan con el anticipo que te quede cómoda y lo comparás con el del banco?', f: 'Dato real más un próximo paso concreto.' },
        { p: 0, t: 'Acá no te pedimos nada, arrancás gratis.', f: 'Falso: al firmar se paga el anticipo y el sellado.' },
        { p: 1, t: 'Bueno, pensá cuál te conviene.', f: 'Tenías la ventaja y no la usaste.' } ] }
    ] },
    { id: 'd-averiguando', obj: 'averiguando', cliente: 'Lucía, 26 años', ctx: 'Escribió por WhatsApp desde una publicación.', turnos: [
      { c: 'Hola, estoy averiguando nomás. ¿Cuánto sale?', o: [
        { p: 1, t: 'Te paso la lista de precios y los anticipos.', f: 'Le diste precios sueltos sin saber qué necesita: va a comparar solo por número.' },
        { p: 3, t: '¡Hola Lucía! Para pasarte algo que te sirva: ¿buscás auto o moto, y cuánto podrías destinar por mes?', f: 'Calificaste antes de dar precios.' },
        { p: 2, t: 'Depende del vehículo. ¿Qué estás buscando?', f: 'Bien, pero falta la pregunta de cuánto puede pagar.' },
        { p: 0, t: 'Tenemos el anticipo más bajo de Mendoza.', f: 'Afirmación que no podés sostener.' } ] },
      { c: 'Un auto chico, unos 200 mil por mes. Pero lo quiero para el año que viene.', o: [
        { p: 0, t: 'Si no arrancás este mes, perdés el cupo.', f: 'Urgencia inventada. Además, ella dijo que es para el año que viene.' },
        { p: 2, t: 'Con 200 mil por mes llegás a un lindo auto. Cualquier cosa avisame.', f: 'Bien el dato, pero sin próximo paso.' },
        { p: 3, t: 'Con 200 mil por mes llegás a un auto de este rango. ¿Te parece si lo hablamos con calma? Te llamo, paso por tu casa o venís a la oficina, como prefieras.', f: 'Mostraste a qué llega y dejaste un próximo paso sin presionar.' },
        { p: 1, t: 'Bueno, el año que viene escribime.', f: 'Se pierde: dejala agendada en el CRM.' } ] }
    ] },
    { id: 'd-tiempo', obj: 'tiempo', cliente: 'Javier, 47 años', ctx: 'Entrevista en la oficina. Tiene un usado para entregar.', turnos: [
      { c: '¿Y cuánto tengo que esperar? Porque yo no puedo estar meses.', o: [
        { p: 2, t: 'Depende del sistema. ¿Para cuándo lo necesitás?', f: 'Buena pregunta, pero podías usar ya el dato del usado.' },
        { p: 0, t: 'En 30 días lo tenés, seguro.', f: 'Ninguna fecha de entrega está garantizada.' },
        { p: 3, t: 'Tu usado cuenta como capital: con eso entrás a un sistema más corto. Calculemos con lo que vale y te digo desde qué anticipo podés retirar.', f: 'Usaste su capital real para acortar el plazo.' },
        { p: 1, t: 'Es un plan, siempre lleva un tiempo.', f: 'Confirmaste su miedo sin salida.' } ] },
      { c: '¿Y si además pago un poco más por mes?', o: [
        { p: 3, t: 'Si pagás 2 anticipos por mes, llegás antes a negociar la entrega. Lo vemos ahora en el Armador con tus números.', f: 'Opción real de X5 («2 juntos»), mostrada con sus números.' },
        { p: 1, t: 'No cambia mucho, es igual.', f: 'Falso: pagar 2 anticipos por mes acelera.' },
        { p: 0, t: 'Pagando el doble te lo entregamos en la mitad del tiempo, garantizado.', f: 'Promesa exacta que no se puede garantizar.' },
        { p: 2, t: 'Sí, se puede pagar más.', f: 'Correcto, pero sin explicar qué gana ni mostrarlo.' } ] }
    ] },
    { id: 'd-adelantado', obj: 'adelantado', cliente: 'Gustavo, 50 años', ctx: 'Escuchó comentarios de estafas con planes. Está interesado pero desconfía.', turnos: [
      { c: 'No quiero pagar nada por adelantado sin llevarme el auto.', o: [
        { p: 0, t: 'Pagá tranquilo que si no te convence te devolvemos todo.', f: 'No hay devoluciones. Es la promesa que más reclamos genera.' },
        { p: 1, t: '¿Por qué desconfiás? Somos una empresa seria.', f: 'Respuesta defensiva: aumenta la desconfianza.' },
        { p: 3, t: 'Te entiendo, hay mucha estafa. ¿Qué te daría tranquilidad para arrancar?', f: 'Validaste y le pediste a él qué necesita.' },
        { p: 2, t: 'Es como funciona el plan: se paga el anticipo.', f: 'Correcto, pero frío: no trabaja la desconfianza.' } ] },
      { c: 'Ver dónde va mi plata y que no sea un pago que se pierde.', o: [
        { p: 3, t: 'Lo que pagás es tu primer anticipo y el sellado de la solicitud: es tu plan empezando, no un pago suelto. Queda en tu contrato con tu número. Si querés, venís a la oficina y lo hacemos acá.', f: 'Explicaste qué paga, con respaldo concreto.' },
        { p: 2, t: 'Te queda todo en el contrato.', f: 'Bien, pero corto: no explicaste qué paga.' },
        { p: 0, t: 'Además, por ley tenés derecho a arrepentirte cuando quieras.', f: 'No uses el arrepentimiento como argumento ni lo prometas.' },
        { p: 1, t: 'Mirá, si no confiás no te puedo ayudar.', f: 'Cerraste la puerta.' } ] }
    ] },
    { id: 'd-contado', obj: 'contado', cliente: 'Rosa, 55 años', ctx: 'Tiene ahorros y no le gusta deber.', turnos: [
      { c: 'No me interesa financiar. Junto lo que me falta y compro contado.', o: [
        { p: 1, t: 'Está bien, cuando lo tengas venís.', f: 'Respetuoso, pero sin explorar lo que ya tiene.' },
        { p: 3, t: 'Te entiendo, a nadie le gusta deber. ¿Cuánto tenés hoy y cuánto te faltaría?', f: 'Validaste y buscaste el dato clave: su capital.' },
        { p: 0, t: 'Financiar con nosotros no tiene costo, es tasa 0%.', f: '«Tasa 0%» es engañoso: el plan tiene sus costos.' },
        { p: 2, t: 'Con lo que tenés podrías entrar a un plan.', f: 'Bien la idea, pero sin saber cuánto tiene.' } ] },
      { c: 'Tengo unos 7 millones y me faltaría más o menos la mitad.', o: [
        { p: 0, t: 'Con 7 millones te lo entregamos ya.', f: 'Prometiste algo sin calcularlo.' },
        { p: 3, t: 'Esos 7 millones no se pierden: son tu capital. Con eso entrás a un sistema más corto y financiás solo lo que te falta. ¿Lo calculamos ahora con un anticipo que te quede cómoda?', f: 'Usaste su capital y la llevaste al Armador.' },
        { p: 1, t: 'Bueno, juntá la otra mitad y venís.', f: 'Perdiste la oportunidad: ya tiene capital para un sistema más corto.' },
        { p: 2, t: 'Con ese capital tenés buenas opciones.', f: 'Correcto, pero sin próximo paso.' } ] }
    ] }
  ];

  const porId = {}; OBJ.forEach(o => { porId[o.id] = o; });
  window.X5Obj = {
    lista: OBJ, duelos: DUELOS, reglas: REGLAS, porId, texto, cierreMes,
    /* para el CRM: motivo de la objeción */
    motivos: OBJ.map(o => [o.id, o.corta]).concat([['otra', 'Otra']]),
    nombre: (id) => (porId[id] && porId[id].corta) || (id === 'otra' ? 'Otra' : id || '')
  };
})();
