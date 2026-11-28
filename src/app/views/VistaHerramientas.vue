<script setup>
import { ref, computed, onMounted } from 'vue'
import { s, ir, avisar, saldo } from '../store'
import { aCSV, descargar, hoy, copiar } from '../../shared/util'
import { enExtension } from '../wa'
import Icono from '../components/Icono.vue'

const desenfoque = ref(false)
onMounted(async () => {
  if (enExtension) desenfoque.value = !!(await chrome.storage.local.get('cartera:desenfoque'))['cartera:desenfoque']
})
function alternarDesenfoque() {
  desenfoque.value = !desenfoque.value
  if (enExtension) chrome.storage.local.set({ 'cartera:desenfoque': desenfoque.value })
}

const enlace = ref({ numero: '', texto: '' })
const url = computed(() => {
  const n = enlace.value.numero.replace(/\D/g, '')
  return n ? `https://wa.me/${n}${enlace.value.texto ? '?text=' + encodeURIComponent(enlace.value.texto) : ''}` : ''
})
async function copiarEnlace() {
  avisar((await copiar(url.value)) ? 'Enlace copiado' : 'No se pudo copiar')
}

function exportar() {
  const filas = [['nombre', 'telefono', 'tipo', 'etiquetas', 'origen', 'saldo', 'notas']]
  for (const c of s.clientes) filas.push([c.nombre, c.telefono, c.tipo, (c.etiquetas || []).join('; '), c.origen, saldo(c.id), c.notas])
  descargar(`clientes-${hoy()}.csv`, aCSV(filas), 'text/csv')
}
</script>

<template>
  <section class="hoja relleno columna">
    <h2>Contactos</h2>
    <p class="tenue chico">Trae tus contactos con sus etiquetas de WhatsApp, o descarga tus clientes en CSV.</p>
    <div class="fila envuelve">
      <button class="btn primario" @click="ir('importar')"><Icono n="importar" />Traer contactos</button>
      <button class="btn" :disabled="!s.clientes.length" @click="exportar"><Icono n="exportar" />Exportar clientes (CSV)</button>
    </div>
  </section>

  <section class="hoja relleno columna">
    <h2>Desenfoque de privacidad</h2>
    <p class="tenue chico">Difumina nombres, fotos y mensajes en WhatsApp Web; se ven al pasar el mouse. Útil si compartes pantalla.</p>
    <label class="fila"><input type="checkbox" :checked="desenfoque" @change="alternarDesenfoque" /> <span>Activar desenfoque</span></label>
  </section>

  <section class="hoja relleno columna">
    <h2>Enlace de WhatsApp</h2>
    <div class="dos">
      <label class="campo"><span>Número con indicativo</span><input v-model="enlace.numero" type="tel" placeholder="57 300 123 4567" /></label>
      <label class="campo"><span>Mensaje (opcional)</span><input v-model="enlace.texto" type="text" /></label>
    </div>
    <p v-if="url" class="chico" style="word-break: break-all">{{ url }}</p>
    <button class="btn" style="align-self: flex-start" :disabled="!url" @click="copiarEnlace"><Icono n="copiar" />Copiar enlace</button>
  </section>

  <section class="hoja relleno columna">
    <h2>Respaldo</h2>
    <p class="tenue chico">Descarga o restaura todos tus datos en un archivo.</p>
    <button class="btn" style="align-self: flex-start" @click="ir('ajustes')">Ir a respaldo</button>
  </section>
</template>
