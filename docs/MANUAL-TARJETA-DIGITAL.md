# Tarjeta digital del vendedor · Manual para Claudio

## Qué es
Una página pública con los datos de contacto de cada vendedor de X5 Cuyo. Es lo que abre el cliente al escanear el QR impreso en la agenda del vendedor (o al tocar el enlace si se lo mandan por WhatsApp).

## Qué ve el cliente
- Foto, nombre y «X5 Argentina · Mendoza».
- **Escribime por WhatsApp**: abre el chat con el vendedor con el mensaje ya escrito («Hola Daniel, escaneé tu tarjeta de X5…»).
- **Llamar** y **Agendame** (guarda el contacto en el teléfono, con la foto).
- «Programá tu entrega» con los íconos de X5 y un enlace a www.x5argentina.com.

## Dónde vive
- Página `tarjeta.html` del Hub, publicada en GitHub Pages junto al resto del Hub.
- Enlace fijo por vendedor: `https://thedomstudioweb.github.io/Agenda-Vendedores-X5/tarjeta.html?v=nombre-apellido` (minúsculas, sin tildes, con guiones). Ese enlace es el del QR impreso, así que nunca cambia.
- Nombre y celular salen de la hoja **Personal** (columna `telefono`). La foto se guarda en la hoja **Tarjetas** (la crea el sistema sola).
- Si se cambia el celular en la hoja, la tarjeta se actualiza sola en unos minutos: el QR impreso sigue sirviendo.

## Si el vendedor ya no está
Si pasa a Inactivo (o no tiene celular cargado), su tarjeta muestra «Este asesor ya no está en X5. Te atiende:» con su jefe (columna reporta_a). Si el jefe no tiene celular, muestra a gerencia. El cliente nunca queda sin a quién escribir.

## Mi tarjeta (dentro del Hub)
En el menú: **Mi tarjeta** (también desde el perfil, «Mi tarjeta digital»).
- Ver cómo queda y abrir la tarjeta real.
- **Cambiar foto**: se elige una foto del teléfono y se abre «Encuadrá la foto»: se arrastra para ubicar la cara dentro del círculo y se acerca o aleja con el zoom (barra, rueda del mouse o dos dedos). Con «Usar esta foto» se guarda ya achicada.
- Copiar el enlace, enviarlo por WhatsApp y descargar el QR (imagen PNG o SVG para imprenta).
- **Lo que trajo tu tarjeta**: visitas, toques a WhatsApp, llamadas y contactos guardados.
- **Gerencia** ve además «Tarjetas del equipo»: todos los vendedores activos, si les falta celular o foto, cargar la foto de cualquiera y descargar el QR de imprenta de cada uno (para la agenda).

## Privacidad
La tarjeta muestra solo lo que va en una tarjeta de presentación: nombre, celular de trabajo y foto. Nunca el puesto, la clave ni datos de clientes. Los contadores no guardan nada del cliente.

## Preguntas frecuentes
- **¿El QR deja de andar si cambio de celular?** No. Se cambia el número en la hoja Personal y listo.
- **¿Por qué mi tarjeta muestra a mi jefe?** Porque falta tu celular en la hoja Personal. Pedile a gerencia que lo cargue.
- **¿Quién puede cambiar mi foto?** Vos y gerencia.

**Dirección de arte usada:** concepto «tarjeta de presentación de bolsillo»; estructura cabecera grafito con la diagonal roja + un solo botón protagonista (WhatsApp); gesto: la barra roja que crece al abrir.
