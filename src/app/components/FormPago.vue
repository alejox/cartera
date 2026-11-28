<script setup>
import { reactive } from 'vue'
import { s, crear, porId, cerrar, avisar, saldo, m } from '../store'
import { hoy } from '../../shared/util'
import Encabezado from './Encabezado.vue'

const cliente = porId('clientes', s.modal.clienteId)
const debe = saldo(cliente.id)
const f = reactive({ monto: debe > 0 ? debe : '', fecha: hoy(), metodo: '', nota: '' })
const metodos = ['Efectivo', 'Transferencia', 'Nequi', 'Daviplata', 'Tarjeta']

function guardar() {
  const monto = Number(f.monto)
  if (!monto) return avisar('Escribe el monto')
  crear('pagos', { cliente_id: cliente.id, venta_id: s.modal.ventaId || null, monto, fecha: f.fecha, metodo: f.metodo, nota: f.nota.trim() })
  avisar('Pago registrado')
  cerrar()
}
</script>

<template>
  <Encabezado :titulo="'Pago de ' + cliente.nombre" />
  <p class="tenue">{{ debe > 0 ? 'Debe ' + m(debe) : debe < 0 ? 'Tiene ' + m(-debe) + ' a favor' : 'Está al día' }}</p>
  <form class="columna" @submit.prevent="guardar">
    <div class="dos">
      <label class="campo"><span>Monto</span><input v-model="f.monto" type="number" min="0" step="any" autofocus /></label>
      <label class="campo"><span>Fecha</span><input v-model="f.fecha" type="date" /></label>
    </div>
    <div class="chips" role="radiogroup" aria-label="Medio de pago">
      <button v-for="x in metodos" :key="x" type="button" class="chip" :class="{ activo: f.metodo === x }" @click="f.metodo = f.metodo === x ? '' : x">{{ x }}</button>
    </div>
    <label class="campo"><span>Nota</span><input v-model="f.nota" type="text" placeholder="Opcional" /></label>
    <footer>
      <button type="button" class="btn" @click="cerrar">Cancelar</button>
      <button class="btn primario">Registrar pago</button>
    </footer>
  </form>
</template>
