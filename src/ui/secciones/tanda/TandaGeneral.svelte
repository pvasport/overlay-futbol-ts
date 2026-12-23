<!-- Tanda → General: colores, marca de agua, franja con el marcador, apagado al terminar y restablecer. -->
<script lang="ts">
  import { panel } from '../../panel/contexto.svelte';
  import BotonConfirmar from '../../componentes/BotonConfirmar.svelte';
  import ImagenTanda from './ImagenTanda.svelte';
  import { td, tandaFoto, estado, perfil, publicar, avisar } from '../../panel/tanda.svelte';
  const S = $derived(estado());
  const Tt = $derived(tandaFoto());
  const g = (k: string) => (Tt ? (k === 'stripT' ? Tt.profiles[perfil()].stripT || '' : String(Tt.g[k] ?? '')) : '');
  function escribir(ev: Event): void {
    const el = ev.target as HTMLInputElement, k = el.dataset.tdg, c = panel(); if (!k || !c || !c.TT) return;
    if (k === 'stripT') c.TT.profiles[perfil()].stripT = el.value; else c.TT.g[k] = el.value;
    publicar();
  }
  function clic(ev: MouseEvent): void {
    const t = ev.target as HTMLElement, c = panel(); if (!c || !c.TT) return;
    if (t.matches('.rm')) { c.TT.g.wm = ''; publicar(); }
    if (t.matches('.bibpk')) c.elegirDeBiblioteca(t, (_u, ref) => { const k = panel(); if (k && k.TT) { k.TT.g.wm = ref; publicar(); } });   // (la nombra: lib:id)
  }
  function alternar(k: 'strip' | 'endOff'): void { const c = panel(); if (c && c.TT) { c.TT.g[k] = !c.TT.g[k]; publicar(); } }
  function restablecer(): void {
    const c = panel(); if (!c || !c.TT) return;
    const mias = c.TT.tpl, nueva = TND_useProf(TND_fix(TND_EX()), perfil()); nueva.tpl = mias;
    td.ed = 0; if (c.S.tanda) c.S.tanda.on = false; c.reemplazarTanda(nueva); c.commit();
    avisar('Bloques restablecidos al ejemplo.');
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div oninput={escribir} onclick={clic}>
  <div class="tdl">Colores de la tanda</div>
  <div class="row">{#each [['main', 'Principal'], ['dark', 'Oscuro'], ['acc', 'Acento']] as const as [k, txt] (k)}<div class="tdf"><label>{txt}</label><input type="color" data-tdg={k} value={g(k) || '#000000'}></div>{/each}</div>
  <div class="tdf"><label>Marca de agua del fondo</label><div id="tdWm"><ImagenTanda valor={Tt?.g.wm} ruta="wm" /></div></div>
  <div class="tdl">Franja inferior con el marcador</div>
  <div class="row"><button id="tdStrip" class:on={!!Tt?.g.strip} onclick={() => alternar('strip')}>Mostrar franja</button></div>
  <div class="tdf"><label id="tdStripLbl">Texto de la franja (perfil {TND_PNAME[perfil()]})</label><input type="text" data-tdg="stripT" value={g('stripT')}></div>
  <div class="hint solopc">El marcador, los nombres y los escudos de la franja se toman automáticamente del marcador global: <b id="tdScore">{S ? `${S.team1.name} ${S.team1.score} – ${S.team2.score} ${S.team2.name}` : ''}</b></div>
  <div class="tdl">Final</div>
  <div class="row"><button id="tdEnd" class:on={!!Tt?.g.endOff} onclick={() => alternar('endOff')}>Apagar sola al terminar la cuenta regresiva</button></div>
  <div class="tdl">Ejemplo</div>
  <div class="row"><BotonConfirmar id="tdReset" class="warn" accion={restablecer}>↺ Restablecer todos los bloques al ejemplo</BotonConfirmar></div>
</div>
