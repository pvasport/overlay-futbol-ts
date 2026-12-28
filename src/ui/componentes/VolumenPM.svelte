<!-- Volumen con − y + (de a 5 %): la barra muestra el nivel y no se arrastra (un roce del dedo no lo cambia).
     Lo usan la pestaña Efectos, el mezclador del ambiente y las secciones Efectos de la Consola y el Táctil. -->
<script lang="ts">
  let { etiqueta, valor, fijar, id, k }: { etiqueta: string; valor: number; fijar: (v: number) => void; id?: string; k?: string } = $props();
  const p = $derived(Math.round(valor));
</script>

<div class="dz-vol" data-vol={k}><span>{etiqueta}</span><button aria-label="Bajar {etiqueta.toLowerCase()}" disabled={p <= 0} onclick={() => fijar(p - 5)}>−</button><b><i style:width="{p}%"></i>{p}%{#if id}<input type="range" {id} min="0" max="100" value={p} tabindex="-1" aria-hidden="true" oninput={e => fijar(+e.currentTarget.value)}>{/if}</b><button aria-label="Subir {etiqueta.toLowerCase()}" disabled={p >= 100} onclick={() => fijar(p + 5)}>+</button></div>
