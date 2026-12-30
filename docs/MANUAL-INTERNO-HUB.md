# Manual interno · Hub Comercial X5 Cuyo

> Documento de referencia para Claudio y para el equipo de The DOM Studio Web.
> Explica qué es el Hub, cómo funciona por dentro y cómo responder las dudas más comunes.
> Versión 2.4 · Octubre 2026 · Desarrollado por The DOM Studio Web (Mendoza).

## 1. Qué es

El Hub Comercial X5 Cuyo es la herramienta de trabajo del equipo de ventas de X5 Argentina, Región Cuyo. Reúne en una sola app la agenda de entrevistas, los leads, la auditoría de inversión para el cliente, el escaneo de documentos y el checklist de vehículos.

- **Dirección web:** https://thedomstudioweb.github.io/Agenda-Vendedores-X5/
- **Android:** app "X5 Cuyo" (APK interna, paquete `com.thedomstudioweb.x5cuyo`).
- **iPhone:** se agrega desde Safari a la pantalla de inicio. No hay versión App Store.
- **Código:** repositorio GitHub `TheDomStudioWeb/Agenda-Vendedores-X5`.
- **Datos:** una planilla de Google Sheets, conectada por Google Apps Script.

## 2. Las herramientas

### Mini CRM (`crm.html`)
Agenda de entrevistas y seguimiento de leads. Es la única herramienta que pide usuario y clave. La sesión dura 30 días.

- **Pestañas:** Agenda, Leads, Ventas y Métricas. Métricas la ven solo los roles Gerente Comercial, Jefe de Ventas y Referente.
- **Resumen del día:** entrevistas de hoy, leads de hoy y vencidos.
- **Agenda:** se carga prospecto, vehículo, lugar (agencia o domicilio con auto de flota o vehículo particular; en domicilio se carga la dirección y hay un botón «Ver en Google Maps» con la dirección escrita (también se puede pegar un enlace de Maps) o «Usar mi ubicación actual» para guardar el punto exacto, y la entrevista muestra «Abrir en Google Maps»), asesor, fecha y hora. Después de la entrevista se marca el estado (Pendiente, Realizada o Cancelada) y el resultado (Venta cerrada, En seguimiento o Descartado). Si hubo venta, se cargan N° de contrato y código del plan, y la entrevista pasa a la pestaña Ventas.
- **Ventas (30/12/2026):** muestra las entrevistas que terminaron en venta, que ya no aparecen en la Agenda. Vistas: Este mes, Sin legajo y Todas, con buscador y filtro por fecha y por asesor o equipo. «Este mes» toma la fecha de la entrevista, igual que Métricas. Cada uno ve lo mismo que en la Agenda; el Pactador no tiene esta pestaña. Con «Corregir el resultado» la venta vuelve a la Agenda. Es el mismo registro de la hoja: no se copia nada ni cambió el Code.gs.
- **Leads:** posibles clientes asignados por un jefe, con hora límite de contacto. Los asesores también pueden **cargar sus propios leads** (botón «Cargar un lead propio»): piden prospecto, teléfono, interés, origen y observaciones; el lead queda asignado al propio asesor, sin hora límite (no se marca vencido ni avisa al jefe). Si el teléfono ya existe en su lista, la app lo avisa antes de cargarlo. Un asesor no puede asignar leads a otra persona: eso es de jefes y gerencia (el script también lo exige). Estados: Pendiente, Entrevista pactada, En seguimiento y Descartado/frío. Filtros: Para hoy, Abiertos, Vencidos y Todos.
- **Observaciones y notas:** se guardan solas mientras se escribe. Si no hay señal, quedan en una cola del teléfono y se envían al volver la conexión.
- **Indicador de conexión:** "Al día" (verde), "Guardando" (amarillo) o "Sin señal" (rojo).
- **Campanita:** activa los avisos de Telegram.
- **Filtros (botón Filtros en Agenda y Leads):**
  - **Asesor o equipo:** solo para jefes y gerencia. Elige una persona o un equipo completo (el jefe y quienes le reportan). Se aplica a Agenda, Leads, Métricas y al resumen del día, y queda recordado en el teléfono.
  - **Estado:** en Agenda, pendiente, atrasada, realizada, cancelada, seguimiento o descartado. En Leads, pendiente, vencido, entrevista, seguimiento o descartado.
  - **Fecha:** hoy, ayer, esta semana, semana pasada, este mes, mes anterior o un rango a elección. Al elegir una fecha, la vista pasa sola a Historial/Todos.
  - Debajo aparece un resumen, por ejemplo "12 entrevistas · Equipo de X · Venta". Cada filtro se quita con la ×.
- **Visibilidad:** cada vendedor ve lo suyo, un jefe ve lo suyo y lo de su equipo (`reporta_a`), y el Gerente Comercial ve todo.
- **Tiempo de respuesta:** al tocar Llamar o WhatsApp en un lead, o al cambiarle el estado por primera vez, se registra el momento del contacto. El atraso que se informa se cuenta **desde el vencimiento** (fecha de asignación + «Contactar antes de») hasta ese contacto; si se contactó antes de vencer, cuenta 0. Los leads propios (sin hora límite) se miden desde que se cargaron. (Corregido el 18/11/2026; los datos anteriores se recalculan solos.)

### Auditoría de Inversión (`simulador.html`)
Muestra al cliente qué porcentaje del vehículo tiene cubierto, cuánto le falta para la meta de entrega y en cuántos meses llega.

- **Meta:** 50% para usados y 35% para 0 km.
- **Valor del vehículo X5:** precio base por tipo y año × 1,32.
- **Capital:** 80% de lo abonado + 90% del valor Infoauto del usado + ahorro + inyección extra.
- **Meses estimados:** lo que falta para la meta ÷ (cuota × 0,80).
- **Simulador:** botones +500K, +1M y +2M para mostrar cuántos meses se ahorra el cliente.
- "Compartir imagen" genera el reporte para WhatsApp.

### Gestor Documental (`unificador.html`)
Escanea hojas con la cámara y arma un legajo en un solo PDF A4.
- El escáner detecta los bordes, endereza la hoja y ofrece tres filtros: Original, Color mejorado y Documento.
- Calcula la proporción real de la hoja a partir de la perspectiva: una hoja fotografiada en ángulo ya no sale estirada. Si la forma se parece a una A4 o a una tarjeta (DNI), se ajusta a esa medida.
- En el Gestor Documental, con la casilla "Abrir la cámara de nuevo después de cada página" activa (viene activada), se escanean varias páginas seguidas: al guardar una, la cámara vuelve a abrirse sola. Para terminar, se cierra la cámara sin sacar foto.
- También suma fotos o PDFs existentes, permite reordenar páginas y después compartir o guardar.

### Validador DNI (`dni.html`)
Frente y dorso del DNI en una hoja A4 PDF, en dos tamaños: Ampliado o Tamaño real.

### X5 Check (`x5check.html`)
Checklist del vehículo para controles semanales y recepciones. Cada ítem se marca B, R, M o N/A, y R o M exigen observación. Suma fotos y firma con el dedo, y genera un Word (DOCX). Guarda un borrador si se cierra la app.

## 3. Avisos por Telegram

Bot propio configurado en el Apps Script. Cada persona lo activa desde la campanita del CRM y después toca "Iniciar" en Telegram.

| Evento | A quién le llega |
| --- | --- |
| Lead asignado | Al vendedor, al instante |
| Lead vencido sin contactar | Al vendedor, a su jefe y a gerencia (una vez por lead; se revisa cada 10 minutos) |
| Venta cerrada | Al jefe y a gerencia, cuando se carga el monto (o a los 30 minutos sin monto) |

## 4. Widget del launcher (uso de Daniel)

El launcher personal de Daniel consulta `…/exec?action=widget&key=LAUNCHER_KEY` y muestra:
- entrevistas de hoy,
- leads a contactar,
- leads vencidos,
- un aviso cuando se carga una venta.

Al tocar los vencidos se abre `crm.html?tab=leads&ver=vencidos`.

## 5. Datos (Google Sheets)

| Pestaña | Contenido | Columnas principales |
| --- | --- | --- |
| Hoja 1 | Agenda de entrevistas | id, cliente, vehiculo, asesor, fecha, hora, estado, resultado, notas, lugar, auto_usado, nro_contrato, monto, actualizado, aviso_venta |
| Leads | Leads asignados | id, cliente, telefono, interes, origen, asignado_a, fecha_asignacion, hora_limite, estado, resultado, hora_contacto, notas, actualizado, aviso_vencido |
| Personal | Usuarios | nombre, rol, estado (Activo), reporta_a, clave, telegram |
| Flota | Autos para entrevistas a domicilio | vehiculo, patente, estado |

- **Alta de un vendedor:** agregar una fila en Personal con estado "Activo", su rol, su jefe en `reporta_a` y una clave.
- **Baja:** cambiar el estado a otro valor. La sesión se le corta sola.
- **Cambio de clave:** se edita en la planilla.

## 6. Arquitectura técnica (resumen)

- **Web (PWA):** HTML, CSS y JavaScript sin frameworks, publicada con GitHub Pages.
  - Tema compartido: `x5-theme.css`, en negro y oro de The DOM Studio con cromado y cian de X5. Tiene modo claro y oscuro.
  - Utilidades: `x5-core.js`. Escáner: `x5-scanner.js`. Librerías locales en `libs/`.
  - Service worker `sw.js`: funciona sin conexión y se actualiza solo. Hay que subir `VERSION` en cada cambio grande.
- **Backend:** Google Apps Script (`apps-script/Code.gs`), publicado como aplicación web.
  - Login validado en el servidor con token firmado. Las claves nunca salen de la planilla.
  - Escribe por nombre de columna y crea las columnas que falten.
  - Backend cerrado: sin iniciar sesión (o sin la clave del widget, `LAUNCHER_KEY`) no se puede leer ni escribir nada. Si algún widget viejo deja de mostrar datos, hay que agregarle `&key=<LAUNCHER_KEY>` a su dirección.
- Seguridad del login: después de 5 claves incorrectas de un mismo usuario, el acceso queda bloqueado 10 minutos.
  - Para publicar cambios: Implementar → Administrar implementaciones → editar → **Nueva versión**. La URL no cambia.
- **Android:** carpeta `android/` del repo, un WebView nativo que carga la web. Agrega guardar en Descargas, compartir, cámara y apertura de enlaces externos. Guía de compilación: `docs/APK-ANDROID.md`.

## 7. Preguntas frecuentes (para responder por voz)

- **¿Cómo instalo el Hub en Android?** Abrir el archivo X5-Cuyo.apk, permitir "instalar de esta fuente" e Instalar. Si Play Protect avisa, elegir "Instalar de todas formas".
- **¿Y en iPhone?** Abrir el enlace en Safari, tocar Compartir y después "Agregar a pantalla de inicio".
- **No me deja entrar.** Revisar mayúsculas de la clave. Si sigue, el jefe la verifica en la hoja Personal.
- **"Tu sesión venció".** Volver a ingresar. Pasa cada 30 días o si el usuario fue dado de baja.
- **No veo un lead.** Tocar el indicador de conexión para actualizar, elegir la vista Todos y revisar que no haya filtros activos (el botón Filtros muestra un número cuando los hay).
- **No me llegan los avisos.** Tocar la campanita, luego Iniciar en Telegram, y revisar que Telegram tenga las notificaciones activadas.
- **¿Se pierde lo que escribo sin señal?** No. Queda en el teléfono y se envía al volver la señal. No hay que cerrar sesión mientras diga "Sin señal".
- **¿Dónde quedan los PDF en Android?** En Descargas › X5 Cuyo.
- **¿Cada cuánto hay que actualizar la app?** La web se actualiza sola. La APK solo se cambia si cambia la parte Android.
- **¿Cómo calcula la Auditoría los meses?** Divide lo que falta para la meta por el 80% de la cuota mensual.
- **¿Quién da soporte?** Usuarios y claves: el jefe de ventas o la gerencia comercial. Problemas técnicos: The DOM Studio Web, WhatsApp 261-3431216, thedomstudioweb@gmail.com.

- **¿Cómo veo solo lo de un vendedor o un equipo?** Siendo jefe o gerente, tocar Filtros y elegir en "Asesor o equipo".

## 8. Rutina diaria recomendada para vendedores

1. Al llegar, mirar el resumen del día y empezar por los vencidos.
2. Cuando llega un aviso, contactar al lead antes de su hora límite y dejar una nota.
3. En cada entrevista, usar la Auditoría con el cliente.
4. Después de cada entrevista, cargar estado, resultado y observaciones.
5. Al cerrar una venta, cargar contrato y monto, armar el legajo PDF y avisar al jefe.
6. Antes de irse, verificar que diga "Al día" y que no queden leads pendientes de hoy.

## Editar, eliminar y duplicados en el mini CRM (19/10/2026)

Para Claudio: explicalo en lenguaje simple.

- **Editar:** cada lead y cada entrevista tiene un botón "Editar". Abre un formulario con todos los datos (nombre, teléfono, interés, origen, asesor, fecha, hora, observaciones; en entrevistas de venta también contrato y monto). "Guardar cambios" lo actualiza en la hoja.
- **Eliminar:** botón "Eliminar" con confirmación. Lo puede usar el gerente, el jefe de ventas, el referente, o el asesor dueño del registro. Antes de borrar, el script guarda una copia en la hoja **Eliminados** (fecha, tabla, quién lo eliminó y todos los datos), por si hay que recuperarlo.
- **Duplicados:** el botón "Buscar duplicados" (o "Posibles duplicados (n)" cuando hay) muestra los grupos sospechosos. En leads: solo el mismo teléfono (últimos 8 dígitos); dos prospectos con el mismo nombre pero distinto teléfono no se marcan. En entrevistas: mismo nombre el mismo día y hora, o con el mismo vehículo. Se marca por defecto el registro con más información (venta, monto, estado avanzado, observaciones, contacto hecho). Se revisa y se toca "Conservar el marcado y eliminar los otros".
- **Requiere actualizar el script:** para que "Eliminar" funcione hay que pegar el `apps-script/Code.gs` nuevo y desplegarlo con "Nueva versión" (la URL no cambia). Sin eso, editar funciona pero eliminar avisa "Falta actualizar el script".
- **Si dos personas son distintas pero comparten teléfono** (por ejemplo, de la misma familia), el sistema las propone como posible duplicado: hay que mirar antes de eliminar.

## Resumen por período (semanal a anual) (19/10/2026, ampliado 03/11/2026)

Pestaña **Resumen** en el menú inferior. Solo la ven Gerente Comercial, Jefe de Ventas y Referente.

- **Período del informe:** se elige arriba con el selector. Opciones: **semanal** (lunes a domingo), **quincenal** (del 1 al 15 y del 16 a fin de mes), **mensual**, **trimestral** (ene-mar, abr-jun, jul-sep, oct-dic), **semestral** (ene-jun, jul-dic) y **anual**. Lo elegido queda recordado en el teléfono; por defecto abre en semanal.
- Al elegir un período abre en el **anterior, completo** (semana pasada, mes pasado, etc.). Las flechas ‹ › cambian de período hacia atrás y adelante; el primero es el período en curso, que es parcial y aparece marcado "(en curso)".
- El selector "Asesor o equipo" filtra igual que en Métricas.
- Arriba: una frase con el resumen y 4 números (leads, % contactados, respuesta promedio, ventas con monto).
- Gráficos: respuesta a los leads (recibidos / contactados / sin contactar) y resultado de las entrevistas realizadas (venta, seguimiento, descartado, sin resultado).
- **Origen de los leads** (25/11/2026): por cada canal (Meta Ads, Web X5, Referido, Redes Asesor, Salón / Espontáneo) muestra cuántos leads llegaron en el período y cuántos de esos terminaron en venta, con el porcentaje. Barra rosada = leads recibidos; barra roja = ventas. Debajo indica el canal con mejor conversión (solo canales con 3 leads o más). La venta se atribuye al lead por la entrevista generada desde el lead o, si no hay vínculo, por el nombre del cliente. Las ventas se cuentan hasta hoy, así que en períodos recientes el número todavía puede crecer.
- **Por asesor**: leads, contactados, tiempo de respuesta, entrevistas realizadas (entre paréntesis las canceladas) y ventas.
- **Para atender**: leads del período sin contactar, entrevistas pasadas sin marcar, asesor más rápido y más lento.
- **Observaciones**: las notas cargadas en leads y entrevistas del período. En períodos largos se muestran las más recientes y se indica cuántas más hay.
- Botón **Descargar PDF**: arma una hoja A4 clara con el título del período elegido (por ejemplo "Resumen trimestral"), de una o más páginas. En el celular abre "Compartir" (WhatsApp, mail); en la compu lo descarga.
- Cómo se calcula: lead contactado = estado distinto de "pendiente" o con tiempo de contacto cargado. Los leads se cuentan por su fecha de asignación y las entrevistas por su fecha. No hay cambios en el script ni en la planilla.

## Usuario Supervisor, solo lectura (03/11/2026)

Cuenta para quien necesita **mirar todo el Hub sin poder cambiar nada** (por ejemplo, un directivo o un auditor).

- **Qué ve:** toda la agenda y todos los leads de todo el equipo, Métricas, Resumen por período, el gestor de **Control de contratos** completo (incluidos los contratos que están en gerencia) y todas las herramientas del Hub. Puede filtrar por asesor o equipo y descargar el PDF del resumen.
- **Qué no puede hacer:** cargar ni editar entrevistas o leads, cambiar estados u observaciones, asignar, eliminar, buscar y limpiar duplicados, archivar, tocar contratos ni listas de precios, ni activar avisos de Telegram. Esos botones no aparecen, y además **el script rechaza cualquier cambio** aunque alguien lo intente por otra vía.
- **Cómo se crea (2 pasos):**
  1. Pegar el `apps-script/Code.gs` nuevo en Apps Script y desplegarlo con **Implementar > Administrar implementaciones > Editar > Nueva versión** (la URL no cambia).
  2. En la hoja **Personal** agregar una fila: `nombre` (lo que va a escribir al entrar), `rol` = **Supervisor** (exacto, con esa mayúscula), `estado` = **Activo**, `reporta_a` vacío y una `clave`. La columna `telegram` queda vacía.
- **Importante:** sin el paso 1 el rol no se reconoce y la cuenta vería la app como un asesor sin datos. La baja funciona como siempre: poner `estado` distinto de Activo corta su sesión en un minuto.
- **Diferencia con el rol Control:** «Control» ve solo el gestor de contratos y no entra al CRM. «Supervisor» ve todo.

## Director Comercial General y Negociador (21/11/2026 · Code.gs v2.15)

**Director Comercial General:** es el rol de Diego. En el Hub funciona igual que el Supervisor:
- **CRM:** ve todo en solo lectura. Puede mirar Métricas y el Resumen por período y **descargar los informes en PDF**.
- **Lo que no puede modificar:** leads, entrevistas, accesos, contratos, padrinos ni asistencia. El script lo rechaza aunque se intente por otra vía.
- **Herramientas del Hub:** las usa todas (simulador, armador, validador de DNI, unificador, checklist, Radar). En el Armador puede calcular, pero no guardar leads.
- **Radar de Usados:** reserva unidades y ve las reservas de todo el equipo, con el cliente. Puede liberar, extender, marcar vendida, avisar a la agencia y tapar fotos. No carga el WhatsApp de las agencias: eso sigue siendo del Gerente Comercial.
- No se le asignan leads (no aparece en la lista de asesores).

**Negociador:** en el CRM trabaja igual que un asesor (sus leads y su agenda). En el Radar puede reservar.

**Quién reserva en el Radar:** Director Comercial General, Gerente Comercial y Negociador. El Asesor (vendedor) y el Jefe de Ventas ya no reservan. El Jefe sigue viendo las reservas de su equipo, avisando a las agencias y tapando fotos. El Supervisor solo mira.

**Cómo se crea el usuario de Diego:**
1. Publicar el `apps-script/Code.gs` v2.15 en Apps Script: Implementar → Gestionar implementaciones → Editar → **Nueva versión**.
2. En la hoja **Personal** agregar una fila: `nombre` (lo que va a escribir al entrar), `rol` = **Director Comercial General** (exacto, con esas mayúsculas), `estado` = **Activo**, `reporta_a` vacío y una `clave`.

Para los negociadores, el `rol` es **Negociador**.

## Limpiar / archivar descartados (19/10/2026)

Botón **Limpiar / archivar** al lado de "Buscar duplicados", en las pestañas Agenda y Leads. Lo ve solo el **Gerente Comercial** (el script también lo exige: nadie más puede archivar ni restaurar).

- Mueve a una hoja nueva de la planilla, **Archivo**, los leads con estado "Descartado" y las entrevistas con resultado "Descartado". Se crea sola la primera vez.
- Opciones antes de confirmar, con el número exacto de lo que se va a mover: leads, entrevistas, incluir también las entrevistas canceladas (apagado por defecto) y antigüedad (cualquier fecha, o solo las de más de 30, 60 o 90 días).
- **No borra nada.** Cada registro queda en "Archivo" con quién lo archivó y la fecha. **Ver archivo** lista lo archivado y permite **Restaurar** uno por uno; vuelve con el mismo estado que tenía.
- Lo archivado deja de aparecer en la agenda, en los leads y en el resumen semanal y las métricas, porque ya no está en las hojas principales.
- Requiere conexión. Si el script de la planilla todavía no se actualizó, avisa "Falta actualizar el script de la planilla para poder archivar".
- Hojas de la planilla: **Eliminados** guarda lo borrado a mano; **Archivo** guarda lo archivado.

## Imagen de marca (kit X5)
Todo el Hub usa el kit de marca de X5 Argentina: rojo #E3182D, negro carbón y grafito, plata como acento secundario, tipografía Montserrat. El logo oficial (carpeta `brand/`) va en blanco sobre fondo oscuro y en rojo sobre fondo claro, y cambia solo según el modo del teléfono. Los colores se ajustan en un único lugar: las variables al inicio de `x5-theme.css`. La firma de The DOM Studio Web conserva su dorado.

## Radar de Usados (20/10/2026)
Es una tarjeta del Hub, entre Mini CRM y Auditoría. Muestra el stock de usados de las agencias con el precio X5 ya calculado. Tiene cuatro vistas: **Cliente** (tarjetas con fotos, para mostrarle al cliente), **Interno** (precio de la agencia, guía y diferencia), **Compra** (buscador de unidades en otras provincias) y **Novedades** (qué se publicó, bajó de precio o salió). El precio X5 se ajusta en el desplegable «Precio X5»: regla (guía + % o precio de agencia + monto fijo), papeles y dólar. Los datos se actualizan solos varias veces al día; la app los pide siempre frescos y nunca los guarda en el teléfono.


## Seguridad y mantenimiento (v2.3, 23/10/2026)
- **Cada asesor modifica solo lo suyo.** El servidor valida al crear, editar y eliminar: un asesor solo toca sus propias entrevistas y leads y no puede pasárselos a otro. Gerente Comercial, Jefe de Ventas y Referente pueden tocar todo. Si un cambio es rechazado por permisos, la app avisa «No tenés permiso para modificar ese registro» y sigue guardando el resto.
- **El puesto es privado.** La pantalla de ingreso muestra solo los nombres; el puesto se conoce recién al iniciar sesión.
- **La sesión se renueva sola** mientras se usa (dura 30 días y se extiende cuando le quedan menos de 15). Quien no abre el Hub en un mes tiene que volver a ingresar.
- **Hoja «Eliminados»:** guarda copia de cada registro borrado y se limpia sola: pasados 90 días se quitan las copias más viejas.
- **Más rápido:** la lista de personal se guarda 60 segundos en memoria del servidor. Si se da de baja a alguien, su sesión se corta como máximo al minuto.
- Para publicar estos cambios: pegar `Code.gs` nuevo en Apps Script y **Nueva versión** de la implementación existente.

## Claves protegidas y sesión fuera de la dirección (v2.4, 23/10/2026)
- **Claves protegidas en la planilla.** En la hoja Personal, la columna `clave` deja de mostrar la clave real: guarda una huella («h1$…») que no se puede revertir. Quien administra la planilla ya no ve las claves del equipo.
- **Cómo se protegen:** al ejecutar `protegerClaves()` en Apps Script (una sola vez), o solas en el primer ingreso de cada persona.
- **Dar o cambiar una clave:** escribirla normal en la celda de esa persona (ej. 4821). Se protege sola en su primer ingreso. Si alguien la olvida, no se puede «ver»: se le asigna una nueva.
- **La sesión ya no viaja en la dirección.** Los datos y el enlace de Telegram se piden por POST, así que el token no queda en los registros del servidor. El widget del launcher sigue usando su clave de solo lectura (`LAUNCHER_KEY`).
- Limitación: si las claves son cortas y solo números, la huella protege de la lectura casual pero no de quien tenga la planilla y pruebe combinaciones. Conviene claves de 6 caracteres o más.

## Nueva imagen del mini CRM: barra inferior y Métricas (09/11/2026)
Cambio solo visual: no cambia ningún dato, permiso ni cálculo.
- **Barra inferior flotante.** El menú de abajo (Agenda, Leads, Métricas, Resumen) ahora flota como una píldora de vidrio. Sobre la pestaña activa cae un haz de luz rojo X5 que se desliza al cambiar de pestaña, y el ícono activo brilla. Los nombres siguen debajo de cada ícono.
- **Métricas (gerencia, jefes, referentes y supervisor):**
  - *Facturación del período* va en una tarjeta roja brillante con un reflejo que la cruza al entrar.
  - Los números (facturación, cierres, leads, conversión) suben contando desde el valor anterior. Solo se animan si el número cambió; las sincronizaciones automáticas no los repiten.
  - *Conversión de leads* tiene un medidor semicircular que se llena según el porcentaje.
  - En *Facturación por asesor* y *Ventas por auto de flota*, el primero se resalta en rojo con la etiqueta **MEJOR** y los demás quedan más tenues. En *Minutos hasta el primer contacto* se resalta el **MÁS RÁPIDO** (el menor tiempo), porque ahí menos es mejor.
  - Las tarjetas entran con un desenfoque suave. (La dona *Origen de las ventas* fue reemplazada el 25/11/2026 por *Leads y ventas por canal*.)
- Si el teléfono tiene activado "reducir movimiento", todo se muestra sin animaciones.
- La APK abre la web publicada, así que el cambio llega solo, sin recompilar (se subió la versión de caché a x5-os-v32).
- Referencia de estilo: videos "Admin Dashboard V5" y "Glassy Navigation Tabs V5" guardados por Daniel.

**Para responder por voz:** "¿Qué significa MEJOR en las barras?" → Es el asesor que más facturó (o el auto de flota con más ventas) en el período y equipo elegidos. "¿Y MÁS RÁPIDO?" → El asesor que, en promedio, tardó menos en contactar a sus leads.

## Radar, Auditoría y X5 Check con el nuevo estilo (09/11/2026)
Cambio visual y de lectura rápida, sin tocar cálculos ni datos. Referencias: videos "Admin Dashboard V5", "Glassy Dashboard V24" y "OTP Verification v3".

**Radar de Usados**
- *Interno:* arriba aparece una tarjeta roja con un anillo: **cuántos usados del filtro tienen precio de agencia igual o debajo de guía** (por ejemplo "21 de 274", 8 %). Debajo: el **mejor margen** (tocarlo abre la ficha) y el margen promedio. En la lista, esa unidad lleva borde rojo y la etiqueta **MEJOR MARGEN**.
  - Para no recomendar datos falsos, el cálculo deja afuera los 0 km y los precios que no llegan a la mitad de la guía (suelen ser anticipos o errores de carga).
- *Novedades:* una tira con los últimos 7 días y tres barritas por día: verde = autos nuevos, ámbar = cambios de precio, rojo = autos que salieron. Debajo, el total de la semana. Tocar un día muestra solo las novedades de ese día; tocarlo de nuevo vuelve a todo.
- *Cliente:* sin cambios de contenido (no se empuja ninguna unidad), solo una entrada suave de las tarjetas.

**Auditoría de Inversión**
- *Falta para la meta* va en una tarjeta roja brillante; cuando el capital alcanza la meta pasa a **verde** y dice "¡Cubierta!".
- Los montos (valor, capital, falta) cuentan hasta el nuevo valor al cambiar un dato o mover la inyección.
- Al quedar calificado aparece **"Calificado para programar entrega" con una tilde que se dibuja**.
- En la proyección, el punto del mes en que se llega a la meta tiene un pulso de luz.

**X5 Check**
- En el pie hay un **anillo de avance del reporte** (no de ítems, porque todos arrancan en "Bueno"): dominio, marca y modelo, responsable, observaciones obligatorias, fotos y firma. Al lado dice qué falta ("Falta: la firma"). Al completarse se pone verde con ✓.
- Cada sección muestra sus R y M junto al título; las que tienen Regular se marcan en ámbar y las que tienen Malo en rojo, para encontrar los problemas sin recorrer todo.
- Al generar el DOCX aparece una tarjeta verde con una **tilde que se dibuja**: "Checklist generado".

**Para responder por voz:** "¿Qué es el porcentaje del Radar?" → La proporción de usados del filtro que la agencia publica a precio de guía o menos. "¿Qué mide el anillo de X5 Check?" → Cuánto del reporte está completo: datos, observaciones, fotos y firma.

## Ingreso "líquido" en el Mini CRM y en Control de contratos (09/11/2026)
- La pantalla de ingreso muestra un solo botón rojo **Ingresar**. Al tocarlo se divide como un líquido en **Usuario** (lista para elegir) y **Clave**.
- La lista ya viene con el **último usuario que entró** en ese teléfono, así no hay que buscarlo cada vez.
- Para entrar: Enter o la flecha roja dentro de la clave. El botón se vuelve a unir con "Verificando…", trae los datos y muestra **✓ Bienvenido**.
- Clave incorrecta: se sacude en rojo, dice el motivo ("Clave incorrecta", "Demasiados intentos…") y se vuelve a abrir sin borrar el usuario.
- Componente `dom-login.js`, el mismo de las apps DOMino. Caché x5-os-v34.

## Radar: regla «El mayor» para el precio X5 (10/11/2026)
El precio que da el Radar a veces no era realista: la agencia a la que se le compra vende por encima de guía + 20%. Por eso ahora la regla predeterminada del desplegable «Precio X5» es **El mayor**: se calculan dos precios y se toma el más alto.
- **Por guía:** guía CCA + 20% (los papeles van aparte, + 10%). Es lo mismo que la vieja cuenta de guía + 32% con papeles incluidos.
- **Por agencia:** precio publicado por la agencia + 20% si vale menos de $30 millones, o + 10% si vale $30 millones o más. Reemplaza al monto fijo de $6 millones, que no servía igual para un auto de $14 millones que para una camioneta de $50 millones.
- Los 0 km con guía siguen yendo al valor de guía. Si una unidad no tiene guía, se usa la base de agencia.
- En las vistas Interno y Compra, cada unidad muestra qué base ganó: «por guía» o «por agencia». En la ficha interna aparece la base con su porcentaje. La vista Cliente solo ve el precio final.
- El corte ($30 millones) y los dos porcentajes se pueden cambiar en el mismo desplegable. Las reglas viejas (solo guía, o agencia + monto fijo) siguen disponibles en el selector.
- Pendiente: los porcentajes por agencia son provisorios hasta que gerencia confirme los montos. Ojo con el salto en el corte: un auto de $29 millones queda en $34,8 millones y uno de $30 millones en $33 millones.

**Para responder por voz:** "¿Cómo calcula el Radar el precio X5?" → Toma el mayor entre guía más 20% y precio de la agencia más 20% (menos de 30 millones) o más 10% (desde 30 millones). Papeles aparte. "¿Por qué dice 'por agencia'?" → Porque la agencia vende tan caro que su precio con recargo supera a la guía con recargo.

## Armador de Plan (10/11/2026)
Tarjeta nueva en Ventas, después de Control de contratos. Califica al cliente (qué busca, para qué, usado y efectivo, cuánto paga por mes, cuotas por mes y urgencia), elige el sistema (10 adelantos, 5 adelantos o entrega programada), calcula el monto total disponible (adelantos + capital, hasta el doble, sujeto a crédito; los gastos de admisión del contrato se descuentan por dentro y no se muestran) y muestra a qué categorías llega y qué unidades del Radar entran en el rango. Tiene modo Formulario o Guiado (una pregunta por pantalla, con frase sugerida y botón para copiar la pregunta al chat de Messenger, WhatsApp o Instagram). Manual completo: `docs/MANUAL-ARMADOR.md`.

## Estado «Esperando horario» y recordatorios (10/11/2026)
Estado nuevo de los leads en el Mini CRM: el asesor mandó el mensaje de calificación del Armador y espera que el cliente elija horario. La tarjeta muestra cuándo toca el recordatorio 1 (24 h) y el 2 (72 h) y un botón para enviarlo por WhatsApp; después del segundo, indica no insistir. El día que toca, el lead aparece en «Hoy». La hoja Leads suma la columna `recordatorios` (la crea el script solo).

## Personal cargado a mano y manual del vendedor (12/11/2026)
- **Vendedores que no aparecían en la lista:** el Hub solo muestra a quien tiene `estado` exactamente «Activo». Ahora el script tolera «activo», «Activo » con espacio de más y nombres con espacios sobrantes. Una fila con `estado` vacío o con otra palabra sigue sin aparecer (es una baja).
- **Diagnóstico:** en Apps Script, ejecutar la función `revisarPersonal`. En el registro lista cada fila que no aparece en el Hub y por qué: sin nombre, estado distinto de Activo o nombre repetido (con nombre repetido se muestra una sola vez).
- **Manual para vendedores nuevos:** `docs/MANUAL-VENDEDORES.md` (v3.0), sin datos técnicos ni de gerencia.

**Para responder por voz:** "Cargué un vendedor y no aparece" → Revisá en la hoja Personal que en `estado` diga Activo y que el nombre no esté repetido. Si no lo encontrás, ejecutá `revisarPersonal` en Apps Script.

## Ingreso y egreso del personal (16/11/2026)
Tarjeta «Ingreso y egreso» (`asistencia.html`) para el personal que cobra por horas: botones Ingreso y Salida con la hora del servidor, semana con totales y PDF para quien cuenta las horas. Rol nuevo **Personal** en la hoja Personal: solo ve esta herramienta. Gerencia corrige, borra o carga turnos a mano con motivo. Detalle y puesta en marcha en `docs/MANUAL-ASISTENCIA.md`.


## Guía CCA en el Radar (consulta de valores de usados)
En el Radar de Usados hay una pestaña **Guía CCA**: se elige marca y año (0 km o 2012 en adelante) y, para afinar, modelo y versión. Muestra solo el valor de la planilla CCA del mes (sin recargos ni papeles), para usarlo como referencia de toma de un usado.

## Lead con entrevista pactada
Cuando en un lead se toca «Agendar la entrevista» y se guarda, la entrevista queda vinculada al lead (columna lead_id). El lead no se descarta ni se duplica: sigue en el listado pero con otro color, con el aviso «Entrevista pactada» (fecha, hora y asesor), sin poder editarse y con el botón «Ver la entrevista». Si la entrevista queda en **Seguimiento**, el lead vuelve a «En seguimiento» y se habilita de nuevo; si queda **Descartada**, pasa a Descartado; si se **cancela**, vuelve a seguimiento. Si se cierra la venta, el lead queda bloqueado como «Venta cerrada».

## Tiempo de contacto desde el vencimiento (18/11/2026)
Antes se medía desde que se cargaba el lead hasta el contacto, aunque el vencimiento fuera días después: un lead cargado ayer para hoy a las 12:00 y contactado a las 12:07 figuraba con unos 1.400 minutos. Ahora cuenta 7. La planilla sigue guardando lo mismo en `hora_contacto` (minutos desde la carga); el CRM calcula el atraso real con la fecha y hora límite, así que los datos viejos también quedan bien sin tocar nada. Cambia en Métricas («Minutos promedio de atraso desde el vencimiento»), en el KPI de respuesta y en el resumen por período («% hasta 1 h del vencimiento»). No requiere cargar Code.gs.

## Padrinos X5: club de referidos (18/11/2026)
Tarjeta «Padrinos X5» (`padrinos.html`) en Ventas. Cada cliente con plan puede ser padrino: recibe un código (X5-XXXXX) y suma puntos cuando un referido suyo avanza (entrevista, firma, cuota 3, retiro). Al cargar un referido se crea el lead en el CRM con origen «Referido» y se avisa al asesor. Cuota 3, retiro y bajas los confirma supervisión. Hojas nuevas (se crean solas): «Padrinos», «Referidos» y «PadrinosLog». Requiere cargar el Code.gs v2.7 en Apps Script (Nueva versión de la misma implementación). Premios y puntos están en revisión con el directorio; los canjes se habilitan a los 3 meses. Detalle en `docs/MANUAL-PADRINOS.md`.

## Tarjeta del cliente de Padrinos X5 (v2.8, 18/11/2026)
Cada padrino recibe por WhatsApp un link a su tarjeta (`pase.html`), sin clave y de solo lectura: puntos, nivel, referidos con nombre de pila, premios y botón para recomendar. La llave del link se guarda en la columna «llave» de la hoja Padrinos (se crea sola). Requiere cargar el Code.gs v2.8. Las reglas de puntos quedaron en `padrinos-core.js`, compartido entre el Hub y la tarjeta.

## Venta con un contrato ya usado (v2.9, 18/11/2026)
Al cerrar una venta en el Mini CRM, antes de guardarla se consulta el contrato en el Control de contratos:
- **Vacío:** pasa a Completo con el cliente, el plan, la cuota y el sellado (como siempre).
- **Ya Completo (o más avanzado) sin cliente, o con el mismo cliente:** se le completan el cliente, el plan, la cuota y el sellado, sin cambiar su estado. Sirve cuando gerencia lo marcó Completo antes de que el vendedor cargue la venta. El nombre se compara sin importar mayúsculas, tildes, espacios ni el orden («Pérez Juan» = «juan perez»).
- **Ya figura con otro cliente:** la venta **no se guarda** y aparece el aviso «El contrato N ya está usado por …». Hay que revisar el número.
Vale al elegir «Venta» en el resultado, al cambiar el N.º de contrato de una venta y al editarla. Sin señal no se puede consultar: la venta se guarda, pero el servidor no pisa el contrato y avisa al sincronizar. Requiere cargar el Code.gs v2.9.

## El padrino carga referidos desde su tarjeta (v2.11, 18/11/2026)
En la tarjeta del cliente, «+ Cargar un referido» (reemplaza a «Copiar mi código»). El referido entra al Mini CRM como lead «Referido» asignado al asesor del padrino, con plazo de 2 h dentro del horario comercial y aviso por Telegram; en Referidos queda `cargado_por = padrino`. Máximo 5 por día por padrino; no revela datos de otros clientes. Requiere el Code.gs v2.11.

## Padrinos v2.12 (18/11/2026)
El CRM marca solo la entrevista y la firma del referido; vencimiento de puntos a 12 meses y dobles en el mes del cumpleaños (motor en `padrinos-core.js`); canjes preparados (hoja «Canjes», habilitados desde el 18/02/2027); eliminar padrino (Gerente Comercial); bases y condiciones preliminares en la tarjeta; sección «Padrinos X5 · referidos» en el Resumen por período. Detalle en `docs/MANUAL-PADRINOS.md`. Requiere el Code.gs v2.12.

## Teléfono del asesor y reasignación por inactivos (v2.13, 19/11/2026)
- **Teléfono del asesor:** la hoja «Personal» tiene una columna nueva, `telefono` (se crea sola). Ahí va el WhatsApp de trabajo de cada asesor. La tarjeta del padrino lo usa en el mensaje «Recomendar a un amigo»: el amigo recibe un link directo al WhatsApp del asesor con el código del padrino ya escrito. Si el asesor no tiene teléfono cargado o está inactivo, el mensaje sale como antes, solo con el nombre.
- **Pasar a alguien a inactivo:** en «Personal» se cambia `estado` a cualquier valor distinto de «Activo». Dentro de los 10 minutos siguientes, el Hub pasa a su jefe inmediato (`reporta_a`; si el jefe tampoco está activo, sube un nivel; si no hay nadie, al Gerente Comercial):
  - leads abiertos (pendiente, esperando horario, entrevista pactada, en seguimiento);
  - entrevistas pendientes y entrevistas realizadas «en seguimiento»;
  - padrinos activos y referidos que todavía no firmaron.
- Las ventas cerradas, los leads descartados y las entrevistas con venta **quedan a nombre de quien vendió** (para el historial y las comisiones).
- Cada registro movido lleva una nota «[fecha reasignado: Nombre quedó inactivo]» y el jefe recibe un resumen por Telegram. Después el jefe reasigna desde el CRM a quien corresponda.
- Para no esperar los 10 minutos: en Apps Script, ejecutar `reasignarInactivos`.


## Leads y ventas por canal en Métricas (25/11/2026)

En **Métricas** la tarjeta «Leads y ventas por canal» reemplaza a la dona «Origen de las ventas». Usa el mismo cálculo que la tarjeta «Origen de los leads» del Resumen: por cada canal, leads asignados en el mes elegido (o en todo el historial) y cuántos de ellos terminaron en venta, con el %; abajo el total y el canal de mejor conversión (con 3 leads o más). Respeta el filtro de asesor o equipo.

## Ingreso y egreso: ubicación, períodos y rol RRHH (26/11/2026)
- Cada marca de ingreso y salida guarda la ubicación del teléfono. Gerencia fija una vez la ubicación de la agencia; cada marca sale «En la agencia» (hasta 150 m), «Fuera de la agencia» con la distancia o «Sin ubicación».
- Informes **semanal, quincenal o mensual**, en pantalla y en PDF (el mensual sale en varias hojas numeradas).
- Rol nuevo **RRHH**: ve el registro de todo el personal y exporta el PDF; no marca, no corrige y no entra a ninguna otra herramienta.
- La APK de Android pasa a la versión 2.2 (permiso de ubicación). Hay que compilarla y repartirla.
- Detalle completo: `docs/MANUAL-ASISTENCIA.md`.

## La app de Android se actualiza sola (26/11/2026)
- Desde la versión 2.2, la app X5 Cuyo se fija cada 6 horas en GitHub Releases si hay una APK nueva (etiqueta `apk-<número de versión>` con el archivo .apk adjunto). Si la hay, ofrece «Actualizar», la descarga y abre el instalador.
- En el inicio del Hub, abajo de todo, se ve la versión de la app y el enlace **Buscar actualización**. Si la app es vieja (2.1 o menos), lo avisa.
- Cómo publicar una versión nueva: `docs/APK-ANDROID.md`, sección «Publicar una actualización».

**Para responder por voz:** "¿Cómo actualizo la app?" → Abajo del inicio del Hub, tocá Buscar actualización. Si hay una nueva, tocá Actualizar y después Instalar.

## Ingreso y egreso: elegir días (27/11/2026)
Además de Semanal, Quincenal y Mensual, el informe se puede sacar **de un día a otro** («Elegir días»: Desde y Hasta, hasta 3 meses). La pantalla y el PDF muestran solo esos días. Sirve cuando el pago va, por ejemplo, de viernes a miércoles, y evita repetir días ya pagados.

## Contratos: estado «Enviado a casa central» (v2.18, 27/11/2026)
- Estado nuevo después de **Rendido**: gerencia lo marca cuando manda el contrato a casa central. Uno por uno desde el detalle o varios juntos tildando los Rendidos.
- Solo gerencia, y solo desde Rendido. Después queda cerrado: jefes y vendedores no lo pueden cambiar. Si se marcó por error, gerencia toca «Volver a Rendido (no se envió)»; el sellado no se pierde.
- En los cuadros aparece como «En casa central» y en el resumen por persona cuenta como rendido. Requiere cargar el Code.gs v2.18.
- **Para responder por voz:** «¿Cómo marco que un contrato ya se mandó a casa central?» → Control de contratos, abrí el contrato rendido y tocá «Marcar enviado a casa central». Para varios, tildalos y usá el mismo botón de abajo.

## Carga masiva de leads desde Excel (v2.19, 27/11/2026)
- **Dónde:** Mini CRM → Leads → botón **«Carga masiva desde Excel»** (debajo de «Asignar nuevo lead»). Lo ven gerencia, jefes de ventas y referentes. Asesores, Supervisor y Director no.
- **Archivo:** Excel (.xlsx o .xls), .csv u .ods. Se lee la primera hoja; la primera fila con títulos es el encabezado (si arriba hay un título suelto, se saltea). Hasta 3000 filas por archivo. Sirve directo el Excel que exporta Meta de los formularios de Facebook e Instagram (full_name, phone_number, etc.).
- **Paso 1, columnas:** el Hub reconoce solo qué columna es nombre, apellido, teléfono, interés, origen, observaciones y asesor; se puede corregir con los desplegables. Obligatorios: nombre y teléfono.
- **Paso 2, a quién:** todos a un asesor, repartir parejo entre los que se tilden (uno y uno, en orden), o según la columna «Asesor» del Excel (acepta el nombre completo o una parte que sea de una sola persona, por ejemplo «Carlos»). Un jefe solo puede asignar a su equipo.
- **Paso 3, datos para todos:** origen (por defecto «Base Excel», o el que traiga cada fila), fecha y hora de «Contactar antes de» (sin hora, no vencen), sumar las demás columnas a Observaciones (mail, preguntas del formulario) y aviso por Telegram.
- **Paso 4, revisión:** antes de cargar muestra cuántos entran, cuántos son duplicados y cuántos tienen error, con la fila del Excel y el motivo. **Duplicado** = mismo teléfono que un lead que ya está en el Hub o repetido en el mismo Excel (se reconoce aunque esté escrito distinto: con 54 9, con 0 y 15, con guiones). Los duplicados no se cargan.
- **Al cargar:** el servidor vuelve a revisar duplicados y permisos, crea los leads como «Pendiente» y le manda **un solo aviso por Telegram a cada asesor** con cuántos le tocaron. Si se corta la señal en el medio, se vuelve a subir el mismo archivo: lo ya cargado sale como duplicado.
- Requiere cargar el Code.gs v2.19.
- **Cuántos cargar ahora (03/12/2026):** en el paso 3 hay un campo para poner un tope (por ejemplo 40). Vacío = todos. Entran los primeros leads **nuevos** en el orden del Excel (los duplicados y los que tienen error no cuentan para el tope); si el reparto es parejo, se reparte sobre esos 40. La revisión muestra cuántos «quedan para la próxima». Para seguir, se vuelve a subir **el mismo archivo**: lo ya cargado sale como «Ya está en el Hub» y arranca por los que faltan. No hace falta cargar un Code.gs nuevo.
- **Para responder por voz:** «¿Cómo cargo solo una parte del Excel?» → En la carga masiva, en «Cuántos cargar ahora» poné la cantidad. Después subís el mismo archivo y sigue desde donde quedó.
- **Para responder por voz:** «¿Cómo subo una lista de leads?» → Mini CRM, pestaña Leads, «Carga masiva desde Excel». Elegí el archivo, revisá qué columna es cada dato, elegí a quién se asignan y tocá Cargar. Los teléfonos que ya están en el Hub no se repiten.

## Arreglo: ventas que no quedaban guardadas (02/12/2026)
- Síntoma: se cargaba una venta (N.º de contrato + código), el contrato pasaba a Completo, pero la entrevista quedaba sin resultado y el resumen mostraba 0 ventas.
- Causa: con señal lenta, la cola de envío del CRM reemplazaba el cambio que estaba viajando y, al confirmarse, borraba el cambio nuevo (el resultado «Venta cerrada»). Se corrigió: el cambio en viaje ya no se toca y cada confirmación saca de la cola solo lo que envió.
- Ventas cargadas antes del arreglo: buscar entrevistas Realizadas con N.º de contrato y sin resultado, y volver a elegir «Venta cerrada» (el número aparece cargado; hay que elegir el código del plan y Guardar venta).
- **Para responder por voz:** «El contrato quedó completo pero la venta no figura» → Abrí la entrevista, elegí de nuevo Venta cerrada, revisá número y código y tocá Guardar venta.

## Legajo de la venta en Google Drive (v2.20, 02/12/2026)
- En cada venta del CRM, debajo del contrato y el plan: **«Guardar legajo (PDF)»** (elige un PDF ya armado) o **«Armar legajo»** (abre el Escáner con la venta: se escanea el contrato, se suma el DNI frente y dorso y, si hace falta, la foto de la transferencia; al armar el PDF aparece **«Guardar legajo de la venta»**). El Escáner no está en el menú de herramientas: se entra solo desde la venta. Legajos y Validador DNI siguen en el menú como antes. Reemplaza al botón «Avisar al jefe».
- El PDF va al Google Drive de la cuenta dueña del Apps Script, carpeta **«Legajos X5 Cuyo»**, con una subcarpeta por mes (2026-12). Nombre: «Contrato 70001 · Emiliana Mora · 2026-12-02.pdf». Máximo 20 MB.
- Mientras no se guarda, la venta muestra **«Falta guardar el legajo»** (en rojo). Después, **«Legajo en Drive»** con la fecha, quién lo subió y el botón «Ver legajo». Se puede reemplazar: el anterior va a la papelera de Drive (se recupera durante 30 días).
- Si se guarda desde el escáner, al volver al CRM la venta ya figura «Legajo en Drive» en ese teléfono; en los demás teléfonos aparece en la próxima sincronización (al abrir el CRM o tocando el indicador «Al día»).
- Al guardarlo, el jefe del asesor y gerencia reciben un aviso por Telegram con el botón «Ver legajo».
- Los archivos quedan **privados**: los ve la cuenta dueña del Drive. Para que un jefe los abra, compartile la carpeta «Legajos X5 Cuyo» con su mail (permiso Lector).
- Solo se puede subir el legajo de una venta guardada (resultado Venta cerrada), propia o del equipo.
- Puesta en marcha (una vez): pegar el Code.gs v2.20, en el editor elegir la función **autorizarDrive** → ▶ Ejecutar → aceptar el permiso de Google Drive. Después, nueva versión de la implementación.
- **Para responder por voz:** «¿Dónde guardo el legajo?» → En la venta del CRM, tocá Guardar legajo y elegí el PDF, o Armar legajo y escaneá contrato, DNI y transferencia. Queda en el Drive de X5 Cuyo y le avisa a tu jefe.

## Métricas: facturación y conversión (v2.21, 02/12/2026)
- **Facturación** de cada venta = **cuota del plan** según el código del plan cargado en la venta (planilla de precios). No hace falta cargar el monto. Si la venta no tiene código de plan, se usa el monto escrito a mano. Vale para «Facturación del período», «Facturación por asesor» y el Resumen.
- **Conversión de leads** = leads recibidos en el período que terminaron en venta ÷ leads recibidos. Cuenta la venta si la entrevista se creó desde el lead (aunque el nombre del cliente sea distinto) o si el nombre coincide. Debajo dice, por ejemplo, «1 de 395 leads». Si hay ventas que no salieron de ningún lead del Hub (cliente propio, referido de palabra), aparece «· 1 venta sin lead»: esas no suman a la conversión.
- El aviso de «¡Venta cerrada!» por Telegram ahora sale apenas se carga el código del plan, con la cuota.
- **Para responder por voz:** «¿Por qué la facturación da cero?» → La facturación es la cuota del plan: revisá que la venta tenga el código del plan. «¿Por qué la conversión da cero?» → Solo cuenta ventas que salieron de un lead del Hub; si la venta fue de un cliente propio, figura como venta sin lead.

## Padrinos: lista de asesores vacía (02/12/2026)
- Síntoma: al tocar «+ Padrino», el desplegable «Asesor» salía vacío. Pasa si el formulario se abre antes de que terminen de llegar los datos del club, o si la carga falla.
- Arreglo: la lista se completa sola cuando llegan los datos (aunque el formulario ya esté abierto) y, mientras tanto, usa los asesores que el CRM guardó en el teléfono. Si la carga falla, avisa con el motivo y pide tocar ↻.
- **Para responder por voz:** «No me aparecen los asesores en Padrinos» → Tocá ↻ arriba a la derecha y volvé a abrir + Padrino.

## Entrenador de objeciones (v2.22, 02/12/2026)
- Herramienta nueva del grupo Ventas. Manual completo en `docs/MANUAL-ENTRENADOR.md`.
- En el CRM: «¿Qué objeción puso?» en leads y entrevistas en seguimiento, descartadas o canceladas, y la tarjeta «Objeciones que frenan ventas» en Métricas.
- **Para responder por voz:** «¿Dónde practico objeciones?» → Hub, Entrenador de objeciones.

## «Anticipo» en lugar de cuota y adelanto (02/12/2026)
- En todo lo que lee el vendedor (Armador de Plan, mensajes al cliente, Entrenador de objeciones, CRM, Control de contratos, Auditoría y manuales) los planes se nombran con **anticipo**: «10 anticipos», «5 anticipos (anexo de anticipo 5)», «retira desde el anticipo 18», «2 anticipos juntos», «anticipo mínimo y máximo».
- Sin cambiar: Padrinos X5 («cuota 3», «cuotas al día») y «cuota pura», que es el nombre de la columna del sistema.
- **Para responder por voz:** «¿Qué es un anticipo?» → Es cada pago mensual del plan. Con 10 anticipos (o 5, con capital) llega a negociar su vehículo.

## Auditoría de Inversión: motos (02/12/2026)
- Uso: en la entrevista presencial (el Armador es para los llamados previos). Son dos miradas del mismo plan.
- Tipo de vehículo **Moto**: cilindrada (110, 125, 150, 200 cc o más) y valor de la moto, que arranca en el medio del rango de referencia (110 cc $2 a $3,5 M · 125 cc $3 a $4,5 M · 150 cc $3 a $4 M · 200 cc desde $4,5 M) y se puede corregir.
- Reglas: meta del **60%**; retiro **siempre desde el anticipo 10** (anticipos pagados = total abonado ÷ anticipo mensual); mínimo **$2.000.000 entre anticipos y capital**. El tiempo estimado es el mayor de los tres; debajo dice cuál frena. Si la meta está cubierta pero falta llegar al anticipo 10, el estado dice «Meta cubierta · retira desde el anticipo 10: N meses».
- **Para responder por voz:** «¿Cómo hago la auditoría de una moto?» → Auditoría de Inversión, tipo Moto, elegí la cilindrada, corregí el valor y cargá lo abonado y el anticipo mensual.

## Entrevista virtual (02/12/2026)
- En el Mini CRM, «Lugar» de la entrevista tiene tres opciones: En agencia, En domicilio y **Virtual (videollamada)**. La virtual no pide domicilio ni vehículo y en la tarjeta se ve «💻 Virtual». También se puede elegir al editar una entrevista.
- **Para responder por voz:** «¿Cómo cargo una entrevista por videollamada?» → En la agenda, en Lugar elegí Virtual.

## Hub 3.0 · etapa 1: ingreso único e inicio nuevo (02/12/2026)
- **Ingreso único:** el inicio pide usuario y clave (los mismos del CRM). Sin sesión, cualquier herramienta manda al inicio a ingresar y después vuelve sola a la herramienta. Quedan libres el inicio y el pase de los padrinos (`pase.html`), que abren los clientes. El Control de contratos va directo a Contratos; Personal y RRHH ven solo Ingreso y egreso.
- **Inicio para asesores y referentes:** «Tu día» (entrevistas de hoy, leads a contactar, vencidos en rojo y la próxima entrevista con Navegar) + **«La ruta de tu día»** en 5 pasos (Contactar, Calificar, Entrevistar, Cerrar, Entregar), cada uno con lo pendiente y sus herramientas; el primer paso con pendientes queda marcado en rojo.
- **Inicio para gerencia, jefes, supervisor y director:** «El día del equipo» + «Para revisar» (leads vencidos del equipo, entrevistas pasadas sin resultado, ventas sin legajo, ventas y facturación del mes). Sin ruta.
- **Acciones rápidas:** Nueva entrevista y Cargar/Asignar lead abren el CRM con el formulario ya abierto; Calificar cliente abre el Armador; Escanear legajo, el Gestor Documental.
- **Barra inferior por rol:** asesor: Inicio, Agenda, Leads, Armador, Más. Gerencia y jefes: Inicio, CRM, Contratos, Métricas, Más. En la PC, menú lateral fijo y el inicio en dos columnas.
- Los números salen de los mismos datos del CRM (se actualizan al abrir el inicio).
- **Dirección de arte usada:** concepto «la entrega en camino»; estructura «Tablero comercial» + «Ruta»; gesto: la barra diagonal roja del saludo.
- **Para responder por voz:** «¿Qué es la ruta del día?» → En el inicio del Hub, los 5 pasos de cada venta con lo que tenés pendiente hoy. Empezá por el que está en rojo.

## Hub 3.0 · etapa 2: la misma base en todas las herramientas (02/12/2026)
- **Barra de abajo en todas las herramientas** (la misma del inicio, según el rol). Asesor y referente: Inicio, Agenda, Leads, Armador, Más. Gerencia, jefes, supervisor y director: Inicio, CRM, Contratos, Métricas, Más. Se enciende el ítem de la herramienta donde estás.
- **Más:** abre todas las herramientas en una grilla, tu nombre y **Cerrar sesión** (avisa si quedan cambios del CRM sin enviar). El botón «Salir» de cada herramienta ya no hace falta y se ocultó.
- **En la PC:** el mismo menú lateral del inicio en todas las herramientas.
- **Mini CRM:** sus secciones (Agenda, Leads, Métricas, Resumen) pasaron a pestañas arriba, porque abajo va la barra común. Desde la barra, Agenda, Leads y Métricas cambian de pestaña sin recargar.
- **Pestañas iguales en todas partes:** la elegida se ve en blanco (en tema claro, oscura) y el resto en gris. Aplica a Armador, Entrenador, Contratos, Ingreso y egreso, Padrinos, Validador DNI y los filtros del CRM.
- **Acción principal fija abajo,** encima de la barra: Generar PDF (Legajos), Guardar PDF y Compartir (Validador DNI), Generar DOCX (X5 Check), Reiniciar y Compartir imagen (Auditoría) y la barra de selección de Contratos.
- Personal, RRHH y Control no tienen barra: usan una sola herramienta y conservan su botón «Salir».
- **Para responder por voz:** «¿Dónde cierro sesión?» → En cualquier herramienta, tocá «Más» en la barra de abajo y después «Cerrar sesión». En la PC, tocá tu nombre en el menú de la izquierda.

## Hub 3.0 · etapa 3 (02/12/2026)
- Contratos: recorrido en 5 pasos (En gerencia, En la calle, Recibidos, Rendidos, Casa central) y una sola alerta roja con los vendidos sin rendir hace más de 15 días. Detalle en MANUAL-CONTRATOS.md.
- Mini CRM: los números de arriba ya seguían la regla (entrevistas de hoy, leads de hoy y vencidos, solo los vencidos en rojo).

## Hub 3.0 · etapa 4: buscador general y PC con lista y detalle (02/12/2026)
- **Buscador general:** encuentra un cliente, un teléfono o un contrato desde cualquier pantalla. Está en el inicio («Buscar cliente, teléfono o contrato»), en la lupa del encabezado de cada herramienta, en «Más» y arriba del menú lateral en la PC. En la PC también se abre con la tecla «/» o Ctrl+K.
- Busca en tres lugares: **Entrevistas** (cliente, vehículo, domicilio, n.º de contrato), **Leads** (nombre, teléfono, interés, origen) y **Contratos** (número y cliente). El teléfono se busca por cifras: sirve escribir una parte, con o sin espacios.
- Entrevistas y leads se buscan en lo guardado en el teléfono, así que funciona sin señal. Los contratos necesitan conexión; si no hay, lo avisa.
- Cada asesor ve solo lo suyo; jefes y gerencia, lo de su equipo (lo mismo que ya ven en el CRM y en Contratos).
- Tocar un resultado abre el CRM o Contratos con esa búsqueda ya escrita.
- **PC, Contratos:** el detalle del contrato se abre a la derecha y la lista queda a la vista (el contrato abierto se marca en rojo). Se cierra con la ✕ o con Esc.
- **PC, Mini CRM:** en pantallas anchas, las tarjetas de agenda y leads van en dos columnas.
- **Para responder por voz:** «¿Cómo busco a un cliente?» → Tocá la lupa arriba (o la barra «Buscar» del inicio) y escribí el nombre, el teléfono o el número de contrato.

## Hub 3.0 · etapa 5: datos protegidos (02/12/2026)
- **Por qué:** el repositorio del Hub es público (GitHub Pages). Hasta ahora cualquiera podía leer el stock y los precios de las agencias del Radar y las reglas del Armador.
- **Radar:** el stock, las novedades, la lista para revisar y las tapas se guardan **comprimidos y cifrados** (radar/data/*.enc). La clave está en dos lugares que no son públicos: el secreto **X5_DATA_KEY** de GitHub (para que el lector de agencias pueda guardar) y la propiedad del script **X5_DATA_KEY** de Apps Script (para dársela solo a quien ingresó al Hub). El teléfono la guarda hasta cerrar sesión.
- Mientras el secreto de GitHub no esté cargado, todo sigue como antes (sin cifrar). Cuando está, la próxima lectura de agencias cifra los datos y borra la versión legible.
- **Armador:** las reglas y los montos de los planes son públicos (decisión de gerencia: también quedan en los manuales). Las reglas del equipo (anticipos mínimo y máximo, capitales, admisión, integración, motos y vector de anticipos) vienen de Apps Script (propiedad **ARMADOR_REGLAS**). Solo el gerente comercial las cambia: Armador → Parámetros de los planes → «Guardar para todo el equipo». Cada teléfono puede probar valores propios y volver con «Volver a las reglas del equipo».
- Personal, RRHH y Control no reciben la clave ni las reglas.
- Lo que ya se publicó antes queda en el historial del repositorio: son datos viejos y se decidió dejarlos.
- **Para responder por voz:** «¿Quién puede ver los precios de las agencias?» → Solo quien ingresó al Hub con su usuario. En internet los datos están cifrados.
- **Sin señal:** el buscador también encuentra contratos usando la última lista guardada en el teléfono (se guarda cada vez que abrís Contratos o buscás con conexión) y avisa de qué fecha es.

## Meta del mes y clientes fríos (03/12/2026, Code.gs v2.24)
- **Meta del mes:** en CRM → Métricas, la tarjeta «Metas de <mes>» muestra a cada asesor con su meta, las ventas del mes y una barra de avance. El gerente comercial carga la meta de cualquiera; el jefe de ventas y el referente, la de quienes le reportan. Supervisor y director solo la ven. Se guarda en la hoja «Metas» (mes, asesor, meta).
- **En el inicio del asesor:** «Tu meta de <mes>»: ventas logradas de la meta, cuántas faltan, los días hábiles que quedan hasta el cierre (de lunes a sábado) y cuántas entrevistas necesita según su conversión de los últimos 90 días (si tiene menos de 5 entrevistas con resultado, se usa la del equipo).
- **En el inicio de gerencia y jefes:** «Meta del equipo: X de Y» en «Para revisar».
- **Clientes fríos para recuperar:** en CRM → Leads aparece «N clientes fríos para recuperar»: leads en seguimiento o descartados que llevan 30 días sin movimiento. Cada uno trae un mensaje de WhatsApp según la objeción que puso (no tengo la plata, lo hablo con otra persona, necesito pensarlo, etc.). Se manda con un toque; a los 30 días va el mensaje según la objeción y, si sigue frío, a los 60 uno corto para retomar. Después de 2 intentos no vuelve a aparecer. Cada envío cuenta como movimiento (columna «recontactos» en Leads).
- **Velocidad de respuesta:** ya existía: al tocar Llamar o WhatsApp se registra el tiempo de contacto, Métricas lo muestra por asesor y los leads vencidos avisan por Telegram al asesor y a su jefe.
- **Para responder por voz:** «¿Cuánto me falta para la meta?» → En el inicio del Hub, la tarjeta «Tu meta del mes» te dice cuántas ventas faltan, cuántos días hábiles quedan y cuántas entrevistas necesitás.

## Saludo a los padrinos (03/12/2026, Code.gs v2.25)
- El cliente queda como padrino al firmar. Después, el asesor le escribe **solo para pedir referidos**, cada **60 días** desde la firma o desde el último saludo. Las dudas del plan las atiende la ejecutiva de cuentas, y los mensajes lo dicen.
- En **Padrinos** aparece «N padrinos para saludar» con el mensaje listo para cada uno y el botón «Enviar por WhatsApp». Al enviarlo queda registrado y el padrino vuelve a aparecer a los 60 días.
- Los mensajes se alternan: **saludo**, **recordatorio de anticipo** (tener los anticipos al día lo acerca al retiro) y **consulta general**. No se pide el referido de forma directa: todos cierran recordando que cada contacto suyo que quiera comprar o cambiar su auto o su moto le suma puntos para más beneficios en el Club de Padrinos, con el link de su tarjeta.
- Si el saludo cae cerca de un festejo (de 2 días antes a 7 días después), va el **saludo especial**: su cumpleaños (si está cargado), Navidad, Año nuevo, Pascua, Día del Amigo, Día del Padre o Día de la Madre.
- En el inicio del asesor, el paso 5 de la ruta («Entregar») avisa «N padrinos para saludar».
- Cada asesor ve solo sus padrinos. Se guarda en las columnas «contactos» y «ultimo_contacto» de la hoja Padrinos.
- **Para responder por voz:** «¿Cada cuánto le escribo a un padrino?» → Cada 60 días, solo para pedir referidos. El Hub te avisa cuándo y te deja el mensaje listo en Padrinos.

## Mensajes del equipo y resumen del día (03/12/2026, Code.gs v2.26)
- **Mensajes de WhatsApp del equipo:** cuatro mensajes listos que usan todos los asesores. El gerente comercial los cambia en CRM → Métricas → «Mensajes de WhatsApp del equipo» (y puede volver a los de base). Variables: {cliente} (nombre de pila), {asesor}, {interes}, {fecha}, {hora}, {lugar}, {cierre} (fecha de cierre de mes) y {dias} (días que faltan).
  - **Primer contacto:** el botón WhatsApp de cada lead.
  - **Confirmar la entrevista:** botón «Confirmar por WhatsApp» en las entrevistas pendientes que vienen de un lead (usa el teléfono del lead).
  - **Seguimiento:** botón «Mensaje de seguimiento» en las entrevistas con resultado Seguimiento.
  - **Cierre de mes:** en la última semana del mes, en los leads y entrevistas en seguimiento, botón «Mensaje de cierre de mes».
  - **No vendemos por teléfono** (v2.27): en los leads pendientes, esperando horario o en seguimiento, botón «No vendemos por teléfono» para el cliente que insiste en precios por mensaje. Explica que el plan se arma a medida solo en una entrevista presencial (agencia o domicilio; la videollamada queda solo para quienes viven muy lejos) y que debe venir también quien defina la inversión. Según la respuesta, el asesor pacta la entrevista, lo pone en seguimiento o lo descarta.
- **Resumen del día por Telegram:** de lunes a sábado, a partir de las 8, cada persona con Telegram vinculado recibe un solo mensaje con sus entrevistas de hoy (hora, cliente y lugar), leads vencidos, leads para contactar, padrinos para saludar y su meta del mes. Gerencia, jefes y referentes reciben además el resumen de su equipo (entrevistas de hoy, leads vencidos y meta del equipo). Si alguien no tiene nada, no le llega nada. Para recibirlo, hay que tener vinculado Telegram (CRM → 🔔).
- **Para responder por voz:** «¿Qué me llega a la mañana?» → Un mensaje de Telegram a las 8 con tus entrevistas del día, los leads para contactar, los padrinos para saludar y cómo vas con tu meta.

## Reprogramar leads vencidos en masa (04/12/2026, Code.gs v2.28)
- En CRM → Leads, gerencia y jefes ven «N leads vencidos sin contactar» cuando hay leads pendientes con la hora límite pasada (respeta el filtro «Asesor o equipo»: se puede hacer para todos o para un asesor).
- Al abrirlo se elige **desde qué día**, **cuántos por día y por asesor** y la **hora límite**. Muestra cuántos le tocan a cada asesor y hasta qué fecha llegan. Los domingos no se cuentan. Los más viejos van primero.
- «Reprogramar» les pone la nueva fecha y hora; vuelven a aparecer como leads a contactar de cada día, y si vuelven a vencer, avisa otra vez por Telegram.
- Solo cambia leads pendientes; los contactados, en seguimiento o descartados no se tocan. Necesita conexión.
- **Para responder por voz:** «¿Cómo le doy más días a los leads vencidos?» → En Leads, abrí «leads vencidos sin contactar», elegí desde qué día, cuántos por día a cada asesor y la hora límite, y tocá Reprogramar.

## Solicitud online (05/12/2026, Code.gs v2.29)
- El cliente completa datos, DNI, comprobante y conformidad desde un enlace que le manda el vendedor desde la entrevista. Detalle en MANUAL-SOLICITUD-ONLINE.md.

## CRM: volver al mismo cliente y procedencia de los leads
- Si el vendedor está en Leads o Entrevistas y se va a otra herramienta, al volver al CRM se abre la misma pestaña, con la misma búsqueda y filtros, y el último cliente que tocó queda centrado y marcado unos segundos. Dura mientras la app siga abierta.
- En Leads, debajo de «Para hoy / Abiertos / Vencidos / Todos», hay una segunda fila: **Todos · Propios · Asignados · Reasignados**, cada una con su cantidad.
  - **Propios:** los que cargó el mismo vendedor (sin hora límite).
  - **Asignados:** los que le pasó el jefe, gerencia o la web, con hora límite.
  - **Reasignados:** los que venían de otro asesor (tienen la marca «reasignado» en las notas).

## Entrevistas en DOMino Vida (23/12/2026)

Para Claudio: explicalo en lenguaje simple.

Cada persona del equipo puede ver **sus** entrevistas como tareas en DOMino Vida, la app para organizar el día.

- **Cómo se conecta:** en el Mini CRM, Agenda, tocar «Verlas en DOMino Vida» y confirmar en Vida. Se hace una sola vez.
- **Qué pasa a Vida:** solo el nombre del cliente, el día, la hora, el lugar (Agencia, Domicilio o Virtual) y el estado de la entrevista. Nunca leads, teléfonos, direcciones, vehículos, montos, contratos ni notas.
- **Solo las propias:** un gerente o un jefe también ve únicamente las entrevistas que están a su nombre, no las del equipo.
- **Un solo sentido:** los cambios del Hub llegan solos a Vida en unos 10 minutos, con la app abierta. Lo que se tilda o se toca en Vida no cambia el Hub.
- **Quién no tiene el botón:** los usuarios de solo lectura (Supervisor y Director Comercial General) y el Pactador, que no tiene entrevistas a su nombre.
- **Para sacarla:** en Vida, en el perfil, está la opción para quitar la conexión.

### Para quien administra el Hub

- **Activarla:** pegar el `apps-script/Code.gs` nuevo (v2.42) en Apps Script y publicar en Implementar, Administrar implementaciones, lápiz, Versión nueva. La dirección no cambia. Hasta entonces el botón no aparece.
- **Cortarle el acceso a una persona:** pasarla a inactiva en la hoja Personal. Se corta en un minuto, más o menos.
- **Anular todas las conexiones juntas:** en Apps Script, Configuración del proyecto, Propiedades de la secuencia de comandos, poner `VIDA_SERIE` en 2 (la próxima vez, en 3). Después cada persona se conecta de nuevo desde el CRM.
- **Seguridad:** la llave es personal y de solo lectura. No sirve para entrar al Hub, y la sesión del Hub tampoco sirve como llave.
- **Acciones del script:** `vida_llave` (con sesión, entrega la llave) y `vida` (con la llave, devuelve las entrevistas). Pruebas: `node apps-script/test/vida.test.js`.

## Ingreso con foto (26/12/2026)
- La pantalla de ingreso muestra el mapa rojo y negro de las sucursales de X5: arriba en el celular, a la izquierda en la PC. El borde es la diagonal roja de la marca. Sigue el modo claro u oscuro del equipo.
- Vale para el Hub, el Mini CRM e Ingreso y egreso (los tres usan `ingreso.css`).
- **Cambiar la imagen** (por ejemplo, si se suman provincias): reemplazar `brand/ingreso.webp` (PC, 1600 px de ancho) y `brand/ingreso-movil.webp` (celular, 1000 px de ancho, casi cuadrada) y subir `VERSION` en `sw.js`.
- **Origen de la imagen:** mapa de la página «Locales X5» de la web oficial (x5argentina.com).
- **Dirección de arte usada:** concepto «la entrega en camino»; estructura «Mapa»; gesto: la diagonal roja que separa el mapa del formulario.
