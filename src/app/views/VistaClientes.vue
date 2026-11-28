<script setup>
import { ref, computed } from 'vue'
import { s, ir, abrir, saldo, m, todasLasEtiquetas, todosLosOrigenes } from '../store'
import { telefonoBonito, aCSV, descargar, hoy } from '../../shared/util'
import Icono from '../components/Icono.vue'
import Plazo from '../components/Plazo.vue'

const q = ref('')
const tipo = ref('todos')
const etiqueta = ref('')
const origen = ref('')
const soloDeben = ref(false)
const limite = ref(150)

const etiquetas = computed(todasLasEtiquetas)
const origenes = computed(todosLosOrigenes)

const proximo = computed(() => {
  const mapa = {}
  for (const v of s.ventas)
    if (v.estado === 'activa' && v.vence_el && (!mapa[v.cliente_id] || v.vence_el < mapa[v.cliente_id])) mapa[v.cliente_id] = v.vence_el
  return mapa
})

const filtrados = computed(() => {
  const t = q.value.trim().toLowerCase()
  const digitos = t.replace(/\D/g, '')
  return s.clientes
    .filter((c) => tipo.value === 'todos' || c.tipo === tipo.value)
    .filter((c) => !etiqueta.value || (c.etiquetas || []).includes(etiqueta.value))
    .filter((c) => !origen.value || String(c.origen || '').includes(origen.value))
    .filter((c) => !soloDeben.value || saldo(c.id) > 0)
    .filter(
      (c) =>
        !t ||
        (c.nombre || '').toLowerCase().includes(t) ||
        (digitos.length >= 3 && (c.telefono || '').includes(digitos)) ||
        (c.notas || '').toLowerCase().includes(t)
    )
    .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''))
})

function exportar() {
  const filas = [['nombre', 'telefono', 'tipo', 'etiquetas', 'origen', 'saldo', 'notas']]
  for (const c of filtrados.value)
    filas.push([c.nombre, c.telefono, c.tipo, (c.etiquetas || []).join('; '), c.origen, saldo(c.id), c.notas])
  descargar(`clientes-${hoy()}.csv`, aCSV(filas), 'text/csv')
}
const inicial = (c) => (c.nombre || '?').trim().charAt(0).toUpperCase()
</script>

<template>
  <section class="fila entre envuelve">
    <h1>Clientes</h1>
    <span class="fila">
      <button class="btn" @click="ir('importar')"><Icono n="importar" />Traer</button>
      <button class="btn primario" @click="abrir('cliente')"><Icono n="mas" />Nuevo</button>
    </span>
  </section>

  <div class="columna">
    <label class="buscador">
      <Icono n="buscar" />
      <input v-model="q" type="search" placeholder="Buscar por nombre, número o nota" aria-label="Buscar clientes" />
    </label>
    <div class="segmentos">
      <button :class="{ activo: tipo === 'todos' }" @click="tipo = 'todos'">Todos</button>
      <button :class="{ activo: tipo === 'cliente' }" @click="tipo = 'cliente'">Clientes</button>
      <button :class="{ activo: tipo === 'distribuidor' }" @click="tipo = 'distribuidor'">Distribuidores</button>
    </div>
    <div class="chips">
      <button class="chip" :class="{ activo: soloDeben }" @click="soloDeben = !soloDeben">Deben</button>
      <button v-for="e in etiquetas" :key="e" class="chip" :class="{ activo: etiqueta === e }" @click="etiqueta = etiqueta === e ? '' : e">{{ e }}</button>
      <button v-for="o in origenes" :key="'o' + o" class="chip" :class="{ activo: origen === o }" @click="origen = origen === o ? '' : o">{{ o }}</button>
    </div>
  </div>

  <section class="seccion">
    <header>
      <span class="cuenta">{{ filtrados.length }} de {{ s.clientes.length }}</span>
      <button v-if="filtrados.length" class="btn plano chico" @click="exportar"><Icono n="exportar" />Exportar CSV</button>
    </header>
    <div v-if="filtrados.length" class="lista">
      <div v-for="c in filtrados.slice(0, limite)" :key="c.id" class="item toca" @click="ir('cliente', { id: c.id })">
        <span class="inicial" :class="{ dist: c.tipo === 'distribuidor' }">{{ inicial(c) }}</span>
        <div class="cuerpo">
          <div class="nombre">{{ c.nombre }}</div>
          <div class="detalle">
            {{ telefonoBonito(c.telefono) }}<template v-if="(c.etiquetas || []).length">, {{ c.etiquetas.join(', ') }}</template>
          </div>
        </div>
        <span v-if="saldo(c.id) > 0" class="monto debe">{{ m(saldo(c.id)) }}</span>
        <Plazo v-else-if="proximo[c.id]" :fecha="proximo[c.id]" />
      </div>
    </div>
    <button v-if="filtrados.length > limite" class="btn ancho" @click="limite += 150">Mostrar más</button>
    <div v-if="!filtrados.length" class="hoja vacio columna">
      <h3>{{ s.clientes.length ? 'Nadie coincide con ese filtro' : 'Aún no tienes clientes' }}</h3>
      <p v-if="!s.clientes.length">Tráelos de WhatsApp Web con sus etiquetas, o súbelos desde un CSV.</p>
      <button v-if="!s.clientes.length" class="btn primario" @click="ir('importar')">Traer contactos</button>
    </div>
  </section>
</template>
