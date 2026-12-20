<!-- Campo de imagen de la tanda: miniatura, elegir de Recursos (📚) y quitar. Se suben en Recursos → Imágenes.
     Las acciones las atiende el contenedor (por data-tdp y las clases .bibpk / .rm). -->
<script lang="ts">
  import { seguir } from '../../panel/contexto.svelte';
  let { valor, ruta }: { valor: string | undefined; ruta: string } = $props();
  const src = $derived(seguir(c => BibliotecaRecursos.resolver(valor, c.L) as string) ?? '');   // (lib:id → la imagen de Recursos)
</script>

<div class="imgf" data-tdp={ruta}><div class="th" style={src ? `background-image:url('${src}')` : ''}>{valor ? (src ? '' : '⚠ no está en Recursos') : 'sin imagen'}</div><button class="mini bibpk" title="Elegir de Recursos">📚 Recursos</button>{#if valor}<button class="mini rm">Quitar</button>{/if}</div>
