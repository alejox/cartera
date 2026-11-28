<script setup>
import { ref, onMounted } from 'vue'
import { pedir } from '../../shared/licencia'
import { idioma } from '../../shared/i18n'
import { enExtension } from '../wa'

// Al actualizarse la extensión, muestra los cambios de esa versión.
const nota = ref(null)
onMounted(async () => {
  if (!enExtension) return
  const r = await chrome.storage.local.get('cartera:novedades')
  const version = r['cartera:novedades']
  if (!version) return
  const fila = await pedir('novedades', { version })
  if (fila && fila.version) nota.value = fila
  else chrome.storage.local.remove('cartera:novedades')
})
function cerrar() {
  nota.value = null
  chrome.storage.local.remove('cartera:novedades')
}
const texto = (c) => (typeof c === 'string' ? c : c[idioma.value] || c.es)
</script>

<template>
  <div v-if="nota" class="velo" @mousedown.self="cerrar">
    <div class="ventana" role="dialog" aria-modal="true">
      <header>
        <h2>{{ idioma === 'en' ? "What's new in " : 'Novedades de la versión ' }}{{ nota.version }}</h2>
      </header>
      <p><b>{{ nota.titulo }}</b></p>
      <ul class="novedades">
        <li v-for="(c, i) in nota.cambios" :key="i">{{ texto(c) }}</li>
      </ul>
      <footer>
        <button class="btn primario" @click="cerrar">{{ idioma === 'en' ? 'Got it' : 'Entendido' }}</button>
      </footer>
    </div>
  </div>
</template>
