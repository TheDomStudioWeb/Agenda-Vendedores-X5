# Hubbie dentro del Hub

Botón flotante de voz (solo celular: app Android y navegador del teléfono). Lo carga `x5-core.js` / `x5-nav.js` con `hubbie/flotante.js`.

Los archivos `hablar.js`, `intenciones.js`, `armador.js`, `hub.js`, `motor.js` y `despues.js` son copia de la app Hubbie
(repositorio TheDomStudioWeb/Hubbie, carpeta `www/js`). Cuando se corrige una frase allá, se copian de nuevo acá
y se sube el número `?v=` en `flotante.js` (y el de `flotante.js` en `x5-core.js` y `x5-nav.js`).
También hay que subir `VERSION` en `sw.js`: el Hub guarda `x5-core.js` y `x5-nav.js` en el teléfono, y sin ese cambio
los vendedores siguen con la versión anterior hasta abrir el Hub dos veces.

## «¿Cómo te fue?»

- **Llamada:** al tocar «Llamar» en un lead (o pedirle a Hubbie que llame), queda anotado. Cuando el vendedor
  vuelve a la app, Hubbie se abre y pregunta. Si no se detecta la vuelta, pregunta igual a los 15 minutos.
  Si el vendedor cargó el resultado a mano en la tarjeta, no pregunta.
- **Entrevista:** 1 hora después de la hora pactada, si sigue «Pendiente», aparece un globo junto a la llave.
  Al tocarlo, Hubbie pregunta. Cada entrevista se pregunta una sola vez.
- La app Android avisa la vuelta a la pantalla con `window.__x5vuelve()` (desde la versión 2.5).

## Frases no entendidas

Cada «No te entendí» se guarda en la hoja **Hubbie** de la planilla del Hub (fecha, usuario, frase, dónde).
Necesita la acción `hubbie_log` de `apps-script/Code.gs`.
