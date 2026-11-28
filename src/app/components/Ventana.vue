<script setup>
import { computed, onMounted, onUnmounted } from 'vue'
import { s, cerrar } from '../store'
import FormCliente from './FormCliente.vue'
import FormVenta from './FormVenta.vue'
import FormPago from './FormPago.vue'
import FormNota from './FormNota.vue'
import FormProducto from './FormProducto.vue'
import FormExistencia from './FormExistencia.vue'
import FormProveedor from './FormProveedor.vue'
import FormRenovar from './FormRenovar.vue'
import FormMensaje from './FormMensaje.vue'

const formularios = {
  cliente: FormCliente,
  venta: FormVenta,
  pago: FormPago,
  nota: FormNota,
  producto: FormProducto,
  existencia: FormExistencia,
  proveedor: FormProveedor,
  renovar: FormRenovar,
  mensaje: FormMensaje,
}
const form = computed(() => s.modal && formularios[s.modal.tipo])

function tecla(ev) {
  if (ev.key !== 'Escape') return
  if (s.pregunta) s.pregunta = null
  else if (s.modal) cerrar()
}
onMounted(() => window.addEventListener('keydown', tecla))
onUnmounted(() => window.removeEventListener('keydown', tecla))

function confirmar() {
  const p = s.pregunta
  s.pregunta = null
  p.accion()
}
</script>

<template>
  <div v-if="form" class="velo" @mousedown.self="cerrar">
    <div class="ventana" role="dialog" aria-modal="true">
      <component :is="form" :key="JSON.stringify(s.modal)" />
    </div>
  </div>
  <div v-if="s.pregunta" class="velo" @mousedown.self="s.pregunta = null">
    <div class="ventana" role="alertdialog" aria-modal="true">
      <p>{{ s.pregunta.texto }}</p>
      <footer>
        <button class="btn" @click="s.pregunta = null">Cancelar</button>
        <button class="btn primario" @click="confirmar">{{ s.pregunta.si }}</button>
      </footer>
    </div>
  </div>
</template>
