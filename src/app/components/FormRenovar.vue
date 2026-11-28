<script setup>
import { reactive, computed } from 'vue'
import { s, porId, cerrar, avisar, renovar, nombreProducto, m } from '../store'
import { hoy, sumarDias, fechaLarga } from '../../shared/util'
import Encabezado from './Encabezado.vue'

const v = porId('ventas', s.modal.ventaId)
const producto = porId('productos', v.producto_id)
const cliente = porId('clientes', v.cliente_id)
const f = reactive({ dias: producto?.duracion_dias || 30, precio: v.precio, pagado: true, pago: '' })
const desde = v.vence_el && v.vence_el > hoy() ? v.vence_el : hoy()
const nuevoVence = computed(() => sumarDias(desde, f.dias))

function guardar() {
  const pago = f.pagado ? (f.pago === '' ? f.precio : f.pago) : 0
  renovar(v, { dias: f.dias, precio: f.precio, pago })
  avisar(`Renovado hasta el ${fechaLarga(nuevoVence.value)}`)
  cerrar()
}
</script>

<template>
  <Encabezado :titulo="'Renovar ' + nombreProducto(v)" />
  <p class="tenue">{{ cliente?.nombre }}. Queda hasta el {{ fechaLarga(nuevoVence) }}.</p>
  <form class="columna" @submit.prevent="guardar">
    <div class="dos">
      <label class="campo"><span>Días</span><input v-model="f.dias" type="number" min="1" /></label>
      <label class="campo"><span>Precio</span><input v-model="f.precio" type="number" min="0" step="any" /></label>
    </div>
    <label class="fila"><input v-model="f.pagado" type="checkbox" /> <span>Ya pagó</span></label>
    <label v-if="f.pagado" class="campo">
      <span>Cuánto pagó</span>
      <input v-model="f.pago" type="number" min="0" step="any" :placeholder="String(f.precio)" />
      <small>Total: {{ m(f.precio) }}</small>
    </label>
    <footer>
      <button type="button" class="btn" @click="cerrar">Cancelar</button>
      <button class="btn primario">Renovar</button>
    </footer>
  </form>
</template>
