# Manual interno: Gestoría (Hub X5 Cuyo)

## Qué es
Gestoría es el módulo del Hub donde se cargan las **entregas** y las **rescisiones** de **X5** y de **MotorPlan**. Con los datos de cada operación arma los documentos que firma el cliente, en hoja A4, para imprimir, descargar en PDF o editar en Word. Después se sube el legajo firmado, que queda guardado en Google Drive.

## Quién lo usa
| Rol | Ve | Carga, edita, sube legajos y cambia ajustes |
|---|---|---|
| Gerente Comercial | Sí | Sí |
| Gestoría | Sí (y solo este módulo, Legajos, Validador DNI y X5 Check) | Sí |
| Director Comercial General | Sí | No (solo lectura) |
| Supervisor | Sí | No (solo lectura) |
| Jefes, asesores y el resto | No | No |

Para crear un usuario de Gestoría, se agrega una fila en la hoja **Personal** con el rol `Gestoría` y estado `Activo`. Ese usuario no recibe leads ni aparece en las listas de vendedores.

## Documentos
| Documento | Cuándo sale | Copias por defecto |
|---|---|---|
| Formulario de entrega (remito) | Toda entrega | Original + duplicado |
| Carta de responsabilidad civil | Toda entrega | 1 |
| Garantía de servicio | Entrega de un **usado** con plazo de garantía | Original + duplicado |
| Constancia de entrega de documentación | Si se marca algún documento entregado | Original + duplicado |
| Carta de rescisión | Rescisión | 1 |

Cada documento lleva el logo y el color de la empresa elegida: rojo X5 o naranja MotorPlan. En cada operación se puede destildar un documento o cambiar la cantidad de copias.

## Cómo se usa
1. Entrar al Hub y tocar **Gestoría** (el usuario Gestoría entra directo).
2. Tocar **+ Entrega** o **+ Rescisión**.
3. Elegir la empresa (X5 o MotorPlan), la sucursal y la fecha.
4. Cargar el titular: apellido y nombres, DNI, domicilio y condición frente al IVA.
5. En una entrega, cargar la unidad: tipo (auto o moto), condición (0 km o usado), marca, modelo, color, chasis y motor. Si todavía no hay patente, dejar marcado **En trámite**.
6. Si es usado: año, kilometraje y la garantía (plazo y qué cubre). Con «Sin garantía» no sale la hoja de garantía.
7. Marcar la documentación que se entrega. Si retira otra persona, tildar **Retira otra persona** y cargar su nombre y DNI.
8. En una rescisión: N.º de título o contrato (opcional) y valor nominal.
9. **Guardar**. Se abre la operación con la vista previa.
10. **Descargar PDF**, **Word** o **Imprimir** (en la app de Android: **Compartir**).
11. Hacer firmar: **en pantalla** (ver más abajo; se guarda solo como legajo) o **en papel** y después **Subir legajo firmado**: un PDF, o fotos de las hojas (pasan por el escáner, se enderezan y se unen en un solo PDF).

## Firma en pantalla
- En cada operación, **Firmar en pantalla** (o, al tocar **Descargar PDF** o **Compartir**, la opción **En pantalla, ahora**).
- Se arma **una sola copia** de cada documento tildado, sin duplicados. Firma el titular con el dedo en el celular. Si retira otra persona y va la constancia, firma también quien retira.
- Cada firma queda puesta en su línea del documento, con la leyenda «Firmado en pantalla el día y hora · ante» el usuario del Hub que la tomó.
- Al tocar **Firmar y guardar**, el PDF firmado se guarda como legajo en Drive (reemplaza al anterior si había). Después se puede **Compartir** (por ejemplo, mandárselo al cliente por WhatsApp) o **Descargar**.
- Si se corta la conexión, el PDF firmado se puede descargar igual y subirlo después con «Subir legajo firmado».
- La firma no se guarda aparte: queda solo dentro del PDF del legajo.
- La firma del X5 Check no se reutiliza: queda en el checklist de la unidad, que es otro documento.

## Legajo en Drive
- Carpeta: **Legajos Gestoría X5 Cuyo / X5 o MotorPlan / año-mes**.
- Nombre del archivo: **TITULAR-AUTO-Sucursal.pdf**, por ejemplo `VARGAS GUILLERMO ALEJANDRO-GILERA VC 150CC-Mendoza.pdf`. En una rescisión: `TITULAR-RESCISIÓN N.º-Sucursal.pdf`.
- Si se sube otro legajo, el anterior va a la papelera de Drive y se recupera durante 30 días.
- **Abrir legajo** lo muestra dentro del Hub, a pantalla completa, sin ir a Drive. Gerencia y Gestoría tienen el botón **Descargar**; Supervisor y Director Comercial solo lo miran. Hace falta conexión. (v2.33)
- En la lista, cada operación muestra **Legajo en Drive** o **Falta legajo firmado**. El filtro **Sin legajo** muestra las pendientes.

## Envío y recepción de documentación (pestaña Envíos, v2.40)
Sirve para que ningún envío llegue sin que se sepa **qué es, quién lo mandó, a nombre de quién y cuándo**. Cargan Gerencia y Gestoría; Supervisor y Director Comercial solo miran (abren los archivos, sin descargar).

**Informar un envío**
1. Gestoría → **Envíos** → **+ Envío**.
2. Elegir **Llega a la agencia** (por ejemplo, de casa central a Mendoza) o **Sale de la agencia**, y tildar **Es urgente** si corresponde.
3. Cargar qué contiene, el cliente o dominio (opcional), quién lo manda y a nombre de quién va.
4. Elegir cómo va: **Encomienda** (transporte y n.º de guía), **En mano** (quién lo lleva) o **Digital** (solo archivos).
5. Adjuntar la **guía** o la **documentación**: PDF, o fotos JPG o PNG, hasta 20 MB cada una y 20 por envío.
6. **Informar envío**. A Gerencia y a Gestoría les llega un aviso por Telegram, menos a quien lo cargó.

**Si no se saben los datos:** un envío que llega a la agencia se puede cargar igual, aunque falte todo. Queda marcado con lo que falta averiguar, y **Pedir los datos por WhatsApp** arma el mensaje con esa lista. En lo que sale de la agencia, el contenido, quién lo manda, a nombre de quién y la fecha son obligatorios.

**Casa central:** informa sus envíos con un usuario propio de rol `Gestoría` (una fila en la hoja **Personal** con nombre, rol, estado `Activo` y clave). Para lo que manda a Mendoza usa **Llega a la agencia**. Ese usuario ve y puede editar todo Gestoría, y también recibe los avisos si activa Telegram.

**Al recibirlo:** abrir el envío y tocar **Confirmar recepción**: quién lo recibió, la fecha y si llegó completo o con diferencias (en ese caso hay que escribir cuáles). Se puede sumar una foto. También sale aviso por Telegram.

**Descargar:** cada archivo tiene **Abrir** y **Descargar**. Quedan en Drive, en **Legajos Gestoría X5 Cuyo / Envíos / año-mes**.

**Filtros:** En camino (urgentes primero), Faltan datos, Recibidos, Todos y Anulados. **Demorado** aparece cuando pasó la fecha estimada y nadie confirmó la recepción. El número rojo de la pestaña es la cantidad de envíos en camino.

**Avisos por Telegram:** cada persona los activa una vez con **Recibir los avisos por Telegram**, al pie de la lista. Sin eso, no le llegan.

**Errores de carga:** se corrigen con **Editar**; si sobra, se **anula** con un motivo (no se borra).

## Otras pestañas
- **Garantías**: las garantías de usados que todavía no vencieron, de la más próxima a vencer a la más lejana, con los días que les quedan. En amarillo las que vencen en 7 días o menos.
- **Ajustes** (Gerencia y Gestoría): datos de cada empresa (razón social, domicilio, CUIT, leyenda legal del membrete, teléfono y mail de reclamos, datos de la carta de rescisión, jurisdicción y días para entregar la documentación) y la lista de sucursales. Lo que queda vacío sale en los documentos como línea para completar a mano.

## Anular
Una operación mal cargada no se borra: se **anula** con un motivo. Queda en el filtro **Anuladas**, con quién la anuló y cuándo, y ya no se puede editar.

## Recepción del usado
El control de la unidad usada (recepción o entrega) se sigue haciendo con **X5 Check**. Desde cada entrega hay un botón que lo abre.

## Preguntas frecuentes
- **¿Funciona sin señal?** Se ve la última copia de la lista y se pueden descargar los PDF. Para guardar operaciones y subir legajos hace falta conexión.
- **¿Puedo cambiar el texto legal?** El texto sale de los formularios de X5 y MotorPlan. Para cambiar un párrafo hay que pedírselo a The DOM Studio Web. Los datos de cada empresa se cambian en Ajustes.
- **¿Por qué una línea sale en blanco?** Falta ese dato en la operación o en los Ajustes de la empresa. La pantalla avisa qué falta.
- **¿Se numeran los documentos?** No. Cada legajo se identifica por su nombre: Titular-Auto-Sucursal.

## Puesta en marcha (una sola vez)
Para los envíos (v2.40): pegar el `Code.gs` nuevo y publicar una **Nueva versión**. La hoja **GestoriaEnvios** y la carpeta **Envíos** se crean solas con la primera carga.

1. Pegar el `Code.gs` nuevo en Apps Script y publicar una **Nueva versión** de la implementación actual.
2. La primera vez que alguien sube un legajo, Apps Script crea la carpeta **Legajos Gestoría X5 Cuyo** en el Drive de la cuenta dueña del script.
3. Crear los usuarios con rol `Gestoría` en la hoja Personal.
4. Completar en **Ajustes** los datos de X5 que faltan: CUIT, jurisdicción y los datos de la carta de rescisión.

Desarrollado por The DOM Studio Web · WhatsApp 261-3431216 · thedomstudioweb@gmail.com
