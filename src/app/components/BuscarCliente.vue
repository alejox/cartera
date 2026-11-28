<script setup>
import { ref, computed } from 'vue'
import { s, porId, abrir } from '../store'
import { telefonoBonito } from '../../shared/util'

const modelo = defineModel({ type: String, default: '' })
const q = ref('')
const elegido = computed(() => (modelo.value ? porId('clientes', modelo.value) : null))
const resultados = computed(() => {
  const t = q.value.trim().toLowerCase()
  if (!t) return []
  const d = t.replace(/\D/g, '')
  return s.clientes
    .filter((c) => (c.nombre || '').toLowerCase().includes(t) || (d.length >= 3 && (c.telefono || '').includes(d)))
    .slice(0, 6)
})
function elegir(c) {
  modelo.value = c.id
  q.value = ''
}
</script>

<template>
  <div class="campo">
    <span>Cliente</span>
    <div v-if="elegido" class="elegido">
      <div>
        <b>{{ elegido.nombre }}</b>
        <span class="tenue chico">{{ telefonoBonito(elegido.telefono) }}</span>
      </div>
      <button type="button" class="btn plano chico" @click="modelo = ''">Cambiar</button>
    </div>
    <template v-else>
      <input v-model="q" type="search" placeholder="Busca por nombre o número" aria-label="Buscar cliente" autofocus />
      <div v-if="resultados.length" class="lista sugerencias" role="listbox">
        <button v-for="c in resultados" :key="c.id" type="button" class="item toca" role="option" @click="elegir(c)">
          <div class="cuerpo">
            <div class="nombre">{{ c.nombre }}</div>
            <div class="detalle">{{ telefonoBonito(c.telefono) }}</div>
          </div>
        </button>
      </div>
      <p v-else-if="q.trim()" class="tenue chico">
        Nadie con ese nombre.
        <a href="#" @click.prevent="abrir('cliente', { nombre: q.trim() })">Agregarlo como cliente nuevo</a>
      </p>
    </template>
  </div>
</template>
