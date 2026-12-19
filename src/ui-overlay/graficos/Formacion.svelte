<!-- Formación (lista y cancha) y la foto de jugador a su costado (#luFj, la arma el panel): solo el marcado. El dibujo y las animaciones están en src/overlay/ (por id y data-*). -->
<div id="luFj" class="hidden" data-d="1"><img alt=""></div>
<div id="lineup" class="hidden">
  <div class="lh"><img id="luLogo" alt=""><div class="tn" id="luName"></div><div class="tag">FORMACIÓN</div></div>
  <div class="lcols"><div class="c1">N°</div><div class="c2">JUGADOR</div><div class="c3">POSICIÓN</div></div>
  <div class="lb" id="luList"></div>
  <div class="pitch" id="luPitch"><svg viewBox="0 0 1040 780" preserveAspectRatio="none"><g class="stripes"></g>
      <g fill="none" stroke="rgba(255,255,255,.85)" stroke-width="4">
        <rect x="30" y="20" width="980" height="740"/>
        <path d="M30 20 H1010"/><path d="M400 20 A120 120 0 0 0 640 20"/>
        <rect x="250" y="560" width="540" height="200"/><rect x="390" y="690" width="260" height="70"/>
        <path d="M430 560 A110 110 0 0 1 610 560"/>
      </g><circle cx="520" cy="20" r="7" fill="#fff"/><circle cx="520" cy="640" r="6" fill="#fff"/></svg><div class="ftag" id="luForm"></div><div id="luPks"></div></div>
  <div class="subs" id="luSubs"></div>
</div>
