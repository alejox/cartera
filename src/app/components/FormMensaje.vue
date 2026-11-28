<script setup>
import { ref, watch, computed } from 'vue'
import { s, porId, cerrar, armarMensaje, textoPlantilla, avisar } from '../store'
import { registrarAviso } from '../pendientes'
import { abrirChat } from '../wa'
import { copiar, telefonoBonito } from '../../shared/util'
import Encabezado from './Encabezado.vue'

const cliente = porId('clientes', s.modal.clienteId)
const venta = s.modal.ventaId ? porId('ventas', s.modal.ventaId) : null
const clave = ref(s.modal.clave || (venta ? 'vence' : 'libre'))
const opciones = computed(() => [
  ...s.plantillas.filter((p) => venta || !['vence', 'datos'].includes(p.clave)),
  { clave: 'libre', nombre: 'Mensaje libre' },
])
const texto = ref('')
watch(clave, (c) => (texto.value = c === 'libre' ? '' : armarMensaje(textoPlantilla(c), { cliente, venta })), { immediate: true })

async function abrir() {
  const ok = await abrirChat(cliente.telefono, texto.value)
  if (!ok) return
  registrarAviso({ clienteId: cliente.id, clave: clave.value, ventaId: venta?.id })
  cerrar()
}
async function copiarTexto() {
  avisar((await copiar(texto.value)) ? 'Mensaje copiado' : 'No se pudo copiar')
}
</script>

<template>
  <Encabezado :titulo="'Escribir a ' + cliente.nombre" />
  <p class="tenue chico">{{ telefonoBonito(cliente.telefono) }}</p>
  <div class="chips">
    <button v-for="p in opciones" :key="p.clave" class="chip" :class="{ activo: clave === p.clave }" @click="clave = p.clave">{{ p.nombre }}</button>
  </div>
  <textarea v-model="texto" aria-label="Mensaje" rows="6" placeholder="Escribe el mensaje"></textarea>
  <p class="tenue chico">Se abre el chat con el mensaje escrito. Tú revisas y pulsas enviar.</p>
  <footer>
    <button class="btn" @click="copiarTexto">Copiar</button>
    <button class="btn wa" :disabled="!cliente.telefono" @click="abrir">Abrir chat</button>
  </footer>
</template>
