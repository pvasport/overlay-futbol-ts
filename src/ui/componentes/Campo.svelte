<!-- Campo de texto unido a un dato del estado por su ruta (data-f="team1.name"). Se envía tecla a tecla.
     ed: el dato es del partido que se edita en Pre-Live (puede no ser el activo). -->
<script lang="ts">
  import { estado, cambiar, edicion, cambiarEdicion } from '../panel/contexto.svelte';
  import { leerRuta, escribirRuta } from '../panel/util';
  import AvisoLlaves from './AvisoLlaves.svelte';
  let { ruta, ed = false, ...resto }: { ruta: string; ed?: boolean; [k: string]: unknown } = $props();
  const S = $derived(ed ? edicion() : estado());
  const valor = $derived(S ? String(leerRuta(S, ruta) ?? '') : '');
</script>

<input type="text" data-f={ruta} {...resto} value={valor} oninput={e => { const v = e.currentTarget.value; (ed ? cambiarEdicion : cambiar)(S => escribirRuta(S, ruta, v), false); }}><AvisoLlaves texto={valor} />
