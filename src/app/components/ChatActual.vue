<script setup>
import { computed } from 'vue'
import { s, clienteDelChat, saldo, m, abrir, ir, porId, nombreProducto } from '../store'
import { telefonoBonito } from '../../shared/util'
import Plazo from './Plazo.vue'

const cliente = computed(clienteDelChat)
const activas = computed(() =>
  cliente.value ? s.ventas.filter((v) => v.cliente_id === cliente.value.id && v.estado === 'activa') : []
)
const debe = computed(() => (cliente.value ? saldo(cliente.value.id) : 0))
</script>

<template>
  <section v-if="s.chat && !s.chat.grupo" class="hoja relleno chat-actual columna">
    <span class="rotulo">Chat abierto</span>
    <template v-if="cliente">
      <div class="fila entre">
        <div>
          <h3>{{ cliente.nombre }}</h3>
          <p class="tenue chico">
            {{ cliente.tipo === 'distribuidor' ? 'Distribuidor' : 'Cliente' }}<template v-if="debe > 0">, debe <b class="debe">{{ m(debe) }}</b></template>
          </p>
        </div>
        <button class="btn chico" @click="ir('cliente', { id: cliente.id })">Ver ficha</button>
      </div>
      <div v-for="v in activas" :key="v.id" class="fila entre">
        <span class="chico">{{ nombreProducto(v) }}</span>
        <Plazo :fecha="v.vence_el" />
      </div>
      <div class="fila envuelve">
        <button class="btn primario chico" @click="abrir('venta', { clienteId: cliente.id })">Registrar venta</button>
        <button class="btn chico" @click="abrir('pago', { clienteId: cliente.id })">Registrar pago</button>
        <button class="btn chico" @click="abrir('nota', { clienteId: cliente.id })">Nota</button>
      </div>
    </template>
    <template v-else>
      <div>
        <h3>{{ s.chat.nombre || 'Contacto sin nombre' }}</h3>
        <p class="tenue chico">{{ s.chat.telefono ? telefonoBonito(s.chat.telefono) : 'Aún no está en Cartera' }}</p>
      </div>
      <button class="btn primario chico" @click="abrir('cliente', { nombre: s.chat.nombre, telefono: s.chat.telefono })">Agregar a Cartera</button>
    </template>
  </section>
</template>
