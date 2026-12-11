/* =====================================================================
   Hubbie · Personaje «Llavecita»
   La llave que abre: cabeza roja de X5 con cara, paleta plateada.
   Estados (clase en el contenedor): hb-quieto, hb-escucha, hb-piensa, hb-habla.
   Uso: HubbieLlave.svg() devuelve el dibujo; HubbieLlave.css son sus estilos.
   Desarrollado por The DOM Studio Web
   ===================================================================== */
(function (root) {
  'use strict';
  const css = `
  .hb-llave{display:block;width:100%;height:100%;overflow:visible}
  .hb-llave .hb-cuerpo{transform-origin:50px 60px;animation:hb-flota 3.2s ease-in-out infinite}
  .hb-llave .hb-ojo{transform-box:fill-box;transform-origin:center;animation:hb-parpadeo 4.5s infinite}
  .hb-llave .hb-pupila{transform-box:fill-box;transform-origin:center;transition:transform .25s}
  .hb-llave .hb-boca-abierta,.hb-llave .hb-ondas,.hb-llave .hb-puntos{opacity:0}
  .hb-llave .hb-boca-abierta{transform-box:fill-box;transform-origin:center}
  @keyframes hb-flota{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-3px) rotate(3deg)}}
  @keyframes hb-parpadeo{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
  @keyframes hb-salta{0%,100%{transform:translateY(0) scale(1)}40%{transform:translateY(-6px) scale(1.04,.97)}70%{transform:translateY(0) scale(.97,1.03)}}
  @keyframes hb-onda{0%{opacity:.9;transform:scale(.6)}100%{opacity:0;transform:scale(1.3)}}
  @keyframes hb-duda{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}
  @keyframes hb-punto{0%,100%{opacity:.2}50%{opacity:1}}
  @keyframes hb-charla{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
  .hb-escucha .hb-llave .hb-cuerpo{animation:hb-salta .9s ease-in-out infinite}
  .hb-escucha .hb-llave .hb-ondas{opacity:1}
  .hb-escucha .hb-llave .hb-ondas path{transform-box:fill-box;transform-origin:center;animation:hb-onda 1.2s ease-out infinite}
  .hb-escucha .hb-llave .hb-ondas path:nth-child(2){animation-delay:.6s}
  .hb-escucha .hb-llave .hb-pupila{transform:scale(1.25)}
  .hb-piensa .hb-llave .hb-cuerpo{animation:hb-duda 1.6s ease-in-out infinite}
  .hb-piensa .hb-llave .hb-pupila{transform:translate(2px,-3px)}
  .hb-piensa .hb-llave .hb-puntos{opacity:1}
  .hb-piensa .hb-llave .hb-puntos circle{animation:hb-punto 1s infinite}
  .hb-piensa .hb-llave .hb-puntos circle:nth-child(2){animation-delay:.2s}
  .hb-piensa .hb-llave .hb-puntos circle:nth-child(3){animation-delay:.4s}
  .hb-habla .hb-llave .hb-sonrisa{opacity:0}
  .hb-habla .hb-llave .hb-boca-abierta{opacity:1;animation:hb-charla .28s ease-in-out infinite}
  .hb-habla .hb-llave .hb-cuerpo{animation:hb-flota 1.4s ease-in-out infinite}`;

  // viewBox 0 0 100 120: cabeza redonda arriba, paleta con dientes abajo
  const svg = (titulo) => `<svg class="hb-llave" viewBox="0 0 100 120" role="img" aria-label="${titulo || 'Hubbie'}">
    <g class="hb-ondas" fill="none" stroke="#E3182D" stroke-width="3" stroke-linecap="round">
      <path d="M10 30 Q4 42 10 54"/><path d="M90 30 Q96 42 90 54"/>
    </g>
    <g class="hb-puntos" fill="#E3182D"><circle cx="70" cy="8" r="3"/><circle cx="79" cy="4" r="3"/><circle cx="88" cy="2" r="3"/></g>
    <g class="hb-cuerpo">
      <rect x="44" y="70" width="12" height="42" rx="3" fill="#C9CCD1"/>
      <rect x="56" y="82" width="9" height="7" rx="2" fill="#C9CCD1"/>
      <rect x="56" y="96" width="12" height="7" rx="2" fill="#C9CCD1"/>
      <rect x="46" y="72" width="3" height="38" rx="1.5" fill="#E9EBEE"/>
      <circle cx="50" cy="42" r="32" fill="#E3182D"/>
      <path d="M26 30 Q34 16 50 14" fill="none" stroke="#FF5A6A" stroke-width="4" stroke-linecap="round"/>
      <circle cx="50" cy="19" r="5" fill="#161618"/>
      <g class="hb-ojo"><ellipse cx="39" cy="42" rx="7" ry="8.5" fill="#fff"/><circle class="hb-pupila" cx="40" cy="44" r="4" fill="#161618"/></g>
      <g class="hb-ojo"><ellipse cx="61" cy="42" rx="7" ry="8.5" fill="#fff"/><circle class="hb-pupila" cx="62" cy="44" r="4" fill="#161618"/></g>
      <circle cx="30" cy="54" r="3.5" fill="#FF8A95" opacity=".8"/><circle cx="70" cy="54" r="3.5" fill="#FF8A95" opacity=".8"/>
      <path class="hb-sonrisa" d="M43 57 Q50 64 57 57" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      <ellipse class="hb-boca-abierta" cx="50" cy="59" rx="6" ry="5" fill="#161618" stroke="#fff" stroke-width="2"/>
    </g>
  </svg>`;

  root.HubbieLlave = { svg, css };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.HubbieLlave;
})(typeof window !== 'undefined' ? window : globalThis);
