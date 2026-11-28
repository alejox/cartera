<script setup>
import { computed, watchEffect, ref } from 'vue'
import { s, ir } from './store'
import { porHacer } from './pendientes'
import { enExtension, abrirEnPestana, incrustado, cerrarIncrustado } from './wa'
import Icono from './components/Icono.vue'
import VistaBloqueo from './VistaBloqueo.vue'
import Novedades from './components/Novedades.vue'
import { lic } from './licencia'
import Ventana from './components/Ventana.vue'
import Bienvenida from './views/Bienvenida.vue'
import Entrar from './views/Entrar.vue'
import VistaHoy from './views/VistaHoy.vue'
import VistaClientes from './views/VistaClientes.vue'
import VistaCliente from './views/VistaCliente.vue'
import VistaCatalogo from './views/VistaCatalogo.vue'
import VistaEnvios from './views/VistaEnvios.vue'
import VistaImportar from './views/VistaImportar.vue'
import VistaAjustes from './views/VistaAjustes.vue'

const vistas = {
  hoy: VistaHoy,
  clientes: VistaClientes,
  cliente: VistaCliente,
  catalogo: VistaCatalogo,
  envios: VistaEnvios,
  importar: VistaImportar,
  ajustes: VistaAjustes,
}
const pestanas = [
  { n: 'hoy', t: 'Hoy' },
  { n: 'clientes', t: 'Clientes' },
  { n: 'catalogo', t: 'Catálogo' },
  { n: 'envios', t: 'Envíos' },
  { n: 'ajustes', t: 'Ajustes' },
]
const actual = computed(() => vistas[s.vista.n] || VistaHoy)
const grupo = computed(() => ({ cliente: 'clientes', importar: 'clientes' })[s.vista.n] || s.vista.n)
const enPanel = false
const temaWa = ref('')
if (incrustado) {
  chrome.storage.local.get('cartera:tema-wa').then((r) => (temaWa.value = r['cartera:tema-wa'] || ''))
  chrome.storage.onChanged.addListener((c, a) => a === 'local' && c['cartera:tema-wa'] && (temaWa.value = c['cartera:tema-wa'].newValue))
}
if (incrustado)
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !s.modal && !s.pregunta) cerrarIncrustado()
  })
watchEffect(() => {
  let tema = s.ajustes.tema || 'auto'
  if (tema === 'auto' && temaWa.value) tema = temaWa.value // dentro de WhatsApp: su mismo tema
  if (tema === 'auto') delete document.documentElement.dataset.tema
  else document.documentElement.dataset.tema = tema
})
</script>

<template>
  <div v-if="!s.lista" class="bienvenida tenue">Cargando…</div>
  <div v-else-if="s.vista.n === 'entrar'"><Entrar /></div>
  <div v-else-if="!s.ajustes.listo"><Bienvenida /></div>
  <div v-else class="app" :class="{ incrustado }">
    <nav v-if="!incrustado" class="pestanas" aria-label="Secciones">
      <button v-for="p in pestanas" :key="p.n" :class="{ activa: grupo === p.n }" :aria-current="grupo === p.n ? 'page' : null" @click="ir(p.n)">
        <Icono :n="p.n" />
        <span>{{ p.t }}</span>
        <span v-if="p.n === 'hoy' && porHacer" class="globo">{{ porHacer }}</span>
      </button>
    </nav>
    <div class="marco">
      <header class="barra">
        <span v-if="enPanel" class="titulo-panel">{{ s.ajustes.negocio }}</span>
        <template v-else>
          <span class="marca">Carter<i>a</i></span>
          <span v-if="!incrustado" class="negocio">{{ s.ajustes.negocio }}</span>
        </template>
        <nav v-if="incrustado" class="pestanas-arriba" aria-label="Secciones">
          <button v-for="p in pestanas" :key="p.n" :class="{ activa: grupo === p.n }" :aria-current="grupo === p.n ? 'page' : null" @click="ir(p.n)">
            {{ p.t }}<span v-if="p.n === 'hoy' && porHacer" class="globo">{{ porHacer }}</span>
          </button>
        </nav>
        <span class="espacio"></span>
        <span v-if="s.nube && s.usuario" class="sincro" :class="s.sincro" :title="!s.usuario ? 'Guardado en este navegador' : { ok: 'Sincronizado', guardando: 'Sincronizando…', pendiente: 'Sin conexión: se sincroniza al volver' }[s.sincro]"></span>
        <button v-if="incrustado" class="btn plano chico" aria-label="Cerrar Cartera" title="Cerrar (Esc)" @click="cerrarIncrustado">
          <Icono n="cerrar" />
        </button>
      </header>
      <main class="contenido">
        <VistaBloqueo v-if="!lic.permitido && !['ajustes', 'entrar'].includes(s.vista.n)" />
        <component :is="actual" v-else :key="s.vista.n + (s.vista.id || '')" />
      </main>
    </div>
  </div>
  <Ventana />
  <Novedades />
  <div v-if="s.mensaje" class="toast" role="status">{{ s.mensaje }}</div>
</template>
