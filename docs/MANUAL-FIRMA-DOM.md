# Firma DOM · Manual interno (para Claudio)

**Qué es:** la firma en pantalla de la Gestoría del Hub X5, con respaldo. Sirve para que el cliente firme en el celular o la tablet la documentación de la **entrega de una unidad** (formulario de entrega, carta de responsabilidad civil, garantía, constancia de documentación) y queden pruebas de quién firmó y de que el documento no se modificó después.

**Qué tipo de firma es:** firma **electrónica** (Ley 25.506, artículo 5), no firma digital con certificado. Es el mismo tipo de firma que usan las plataformas de crédito como Carcred: lo que le da peso es la prueba que se guarda. Si alguien la desconoce, quien la presenta tiene que probarla, y para eso están los respaldos.

## Quién la usa
Gestoría y Gerencia Comercial, desde **Gestoría → una operación → Firmar en pantalla** (o «Descargar PDF» → «En pantalla, ahora»). Supervisión y Dirección solo miran.

## Los 4 pasos
1. **Antes de firmar.** Se muestran los documentos que se van a firmar («Ver los documentos» para leerlos). El cliente tilda que leyó y acepta firmar de forma electrónica.
2. **Identidad.** Con la cámara del celular, por cada persona que firma: **DNI de frente, DNI de dorso, selfie de frente y selfie girando la cabeza** (como la prueba de vida de las financieras). Las fotos quedan guardadas aparte, no dentro del documento.
3. **Confirmar la identidad.**
   - **Con mail:** se escribe el mail del cliente y se toca «Mandar el código». Le llega un código de 6 números (que lo busque también en Spam) y lo escribe. A ese mail le llega después la copia firmada.
   - **Sin mail:** «El cliente no tiene mail» y se escribe el motivo. Queda registrado que la identidad se verificó en persona, con el DNI a la vista, y quién lo hizo.
4. **Firmas.** Cada uno firma con el dedo. «Firmar y guardar».

## Qué queda guardado
- **El PDF firmado** como legajo de la operación en Drive (reemplaza al anterior, que queda 30 días en la papelera). Cada hoja dice «Firmado en pantalla el … · ante [quien atendió] · Firma FD-…».
- **Una hoja final de constancia** dentro del PDF: código de la firma, documentos, quién firmó, consentimiento, cómo se verificó la identidad, horas, quién atendió, dispositivo, ubicación, la selfie y cómo comprobar el documento.
- **Las fotos de respaldo** en Drive: carpeta «Legajos Gestoría X5 Cuyo → Respaldos de firma → FD-…».
- **Una fila en la hoja «Firmas»** de la planilla: código, operación, titular, mail, tipo de verificación, firmantes, documentos, **huella SHA-256 del PDF**, enlaces al legajo y a las fotos, hora de inicio y de cierre del servidor, quién atendió, dispositivo, ubicación y si se mandó la copia.
- **La copia al cliente** por mail (si confirmó el mail con el código). Al terminar también se puede mandar por WhatsApp, compartir o descargar.

## Cómo se comprueba una firma
Página pública: **thedomstudioweb.github.io/Agenda-Vendedores-X5/verificar.html**
- Se escribe el código **FD-AAAAMMDD-XXXXXX** (está en la constancia y en el mail).
- Si además se elige el PDF, la página calcula su huella digital en el mismo teléfono (el archivo no se sube) y la compara con la registrada. Si el PDF tiene cualquier cambio, aunque sea mínimo, dice «El PDF no coincide».
- Si se elige el PDF sin escribir el código, la página lo encuentra sola dentro del archivo.
- Muestra solo las iniciales del titular, nunca el DNI ni el mail.

## Preguntas frecuentes
- **¿Tiene validez legal?** Es una firma electrónica con respaldo, válida para conformidades de entrega y verificación. Si alguien la desconoce, se prueba con las fotos, el código, la hora del servidor y la huella. Para contratos que generan obligaciones de pago (como el contrato de ahorro), antes hay que confirmarlo con el área legal y con la administradora del plan.
- **¿Es firma digital?** No. La firma digital necesita un certificado emitido por un certificador licenciado a nombre de la persona. Esta es firma electrónica.
- **El código no llega.** Que revise Spam. Se puede reenviar hasta 3 veces. Si no llega, «El cliente no tiene mail» y se verifica en persona.
- **Se equivocó con el código.** Tiene 5 intentos; después hay que empezar la firma de nuevo.
- **Dejé la firma a medias.** La firma en curso dura 6 horas; después hay que empezarla otra vez.
- **¿Puedo cambiar algo después de firmar?** No. Si hubo un error, se corrige la operación y se firma de nuevo (queda otra firma con otro código).
- **¿Se puede firmar sin las fotos?** No: las cuatro fotos de cada firmante son obligatorias.

## Para publicarlo (una sola vez)
1. Pegar el **Code.gs** nuevo (v2.35) en Apps Script y publicar una **nueva versión** de la implementación (misma URL).
2. En el editor, elegir la función **autorizarMail** y tocar **Ejecutar**: Google pide el permiso para **enviar correos** en nombre de la cuenta. Aceptarlo. Sin este permiso no salen los códigos ni las copias.
3. La hoja «Firmas» y la carpeta «Respaldos de firma» se crean solas con la primera firma.

Desarrollado por The DOM Studio Web · thedomstudioweb@gmail.com

## Ejemplo para mostrar
- **Demostración:** thedomstudioweb.github.io/Agenda-Vendedores-X5/gestoria.html?demo=firma — una entrega de muestra («CLIENTE DE EJEMPLO») para recorrer los 4 pasos sin ingresar al Hub. No se conecta al sistema, no guarda nada y no manda mails; el código del ejemplo es **123456**. Al final se puede descargar el PDF firmado y verificarlo.
- Las firmas de ejemplo tienen códigos que terminan en **DEMO01** y solo se verifican en el mismo celular o computadora donde se hizo la demostración.

## Contrato electrónico (próxima etapa · hoy en modo ejemplo)
- **Qué es:** el asesor le manda al cliente un enlace personal; el cliente ve **su contrato con el número real del contrato físico** (Nota de Pedido con sus datos, el plan, las Condiciones Generales primera a novena y, si corresponde, el Anexo de Negociación Anticipada), acepta, se identifica (DNI y dos selfies), confirma el código que le llega al mail declarado en la solicitud y firma con el dedo. El PDF del contrato es texto real (no una foto), lleva el número de contrato y el código de firma en cada hoja y una constancia al final. El cliente recibe la copia automáticamente.
- **Ejemplo para mostrar:** thedomstudioweb.github.io/Agenda-Vendedores-X5/contrato.html?demo=1 — contrato de muestra N.º 004512 a nombre de «CLIENTE DE EJEMPLO»; no guarda nada ni manda mails; el código es **123456**. Al final se descarga el contrato firmado y se puede verificar.
- **Estado:** falta conectarlo al Hub (que el vendedor genere el enlace desde la solicitud con el n.º de contrato, el envío real del código y de la copia, y el guardado en el legajo). Se hace cuando Administración lo autorice.
- Los textos del contrato viven en **contrato-textos.js** y los usan la solicitud online y el contrato electrónico: si cambia el contrato, se corrige ahí una sola vez.
- **Cómo queda el PDF del contrato (15/12/2026):** igual que el papel. Hoja 1: Solicitud / Nota de Pedido dibujada con sus casillas (una letra por casilla), número «PU 026/ …», fecha, «Plan de 100 cuotas», descripción del bien **«Vehículo a determinar»** (el contrato nunca lleva un vehículo específico), suscripción, cuota 2 y mensual, y las firmas **por PLAN X5 S.A.** (vendedor, con aclaración y DNI) y **del solicitante** (cliente, con aclaración y DNI). Hoja 2: Condiciones Generales a dos columnas, con el nombre y el DNI del cliente en la cláusula primera, firmadas por el adquirente y por PLAN X5 S.A. Hoja 3: Anexo de Negociación Anticipada con su número, solicitud, nombre, DNI y firma. Hoja 4: constancia de la firma electrónica. El cliente firma una sola vez y su firma se coloca en las tres partes (lo acepta expresamente antes de firmar). El vendedor firma en el Hub al generar el contrato.
- **Fotos:** hoy la app pide las fotos pero no comprueba que se vea una cara o un DNI. Lo previsto para la etapa real: detección de cara en las selfies y lectura del código de barras del DNI para comparar número y nombre con los del contrato.
- **Legajo completo del contrato electrónico (15/12/2026), en un solo PDF y en este orden:** 1) contrato firmado, anverso (Solicitud / Nota de Pedido) y reverso (Condiciones Generales); 2) Anexo de Negociación Anticipada, si corresponde; 3) DNI del adquirente de los dos lados; 4) certificado de pago de la primera cuota (suscripción): concepto, monto, medio de pago, fecha, origen, n.º de operación, quién lo recibió y el comprobante de la transferencia que el cliente subió en la solicitud; 5) certificado de firma electrónica. El número de solicitud y el código de firma van al pie de cada hoja.

## Controles automáticos de las fotos (15/12/2026)
En el paso de identidad, el celular revisa cada foto apenas se saca (no se manda a ningún servicio externo):
- **Selfie de frente:** que haya una sola cara, mirando a la cámara.
- **Selfie girando:** que haya una cara con la cabeza girada hacia un costado. Así se nota si repiten la misma foto o fotografían una foto.
- **DNI frente:** lee el código de barras del DNI y compara el número con el DNI cargado en la operación. Si coincide, muestra «DNI 12.345.678 leído del código: coincide» con el apellido y nombre.
- **DNI dorso:** no se revisa; queda como respaldo.

Qué pasa si un control falla: la foto se marca en rojo con el motivo y se pide sacarla de nuevo. Si falla dos veces (mala luz, DNI gastado), se puede seguir igual y queda registrado como «no verificado». La única excepción: si el código del DNI dice **otro número**, no deja seguir hasta sacar la foto del DNI correcto o corregir el dato de la operación.
Sin conexión, los controles quedan «sin verificar» y no frenan la firma.
**No se compara la cara del DNI con la selfie:** eso es biometría y con fotos de DNI de hace años falla seguido.
El resultado de los controles aparece en la constancia (fila «Controles automáticos», dentro del PDF y de su huella) y en la columna «controles» de la hoja Firmas (Code.gs v2.37).
