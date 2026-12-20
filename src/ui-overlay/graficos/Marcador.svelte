<!-- Marcador en vivo y aviso de tarjeta: solo el marcado. El dibujo y las animaciones están en src/overlay/ (por id y data-*). -->
<div id="bug" class="hidden">
  <div class="row">
    <div class="league"><img data-l="league" alt=""></div>
    <div class="team"><img data-l="team1" alt=""><span class="abbr" data-t="team1.abbr"></span><span class="cards" id="c1"></span></div>
    <div class="score"><span id="s1"></span><span>-</span><span id="s2"></span></div>
    <div class="team"><span class="cards" id="c2"></span><span class="abbr" data-t="team2.abbr"></span><img data-l="team2" alt=""></div>
    <div class="clock"><b><i class="led" id="led"></i><span id="clock">00:00</span></b><small data-t="period"></small></div>
  </div>
  <div class="sub" data-t="subtitle"></div>
  <div id="added" class="hidden"></div>
</div>
<div id="cardNote" class="hidden"><div class="ico"></div><div><span id="cardTxt"></span> <small id="cardTeam"></small></div></div>
<div id="subNote" class="hidden"><div id="subHead"></div><div class="sl o"><i></i><b id="subOn"></b><span id="subO"></span></div><div class="sl i"><i></i><b id="subIn"></b><span id="subI"></span></div></div>
