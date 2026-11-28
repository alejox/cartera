<script setup>
import { reactive } from 'vue'
import { s, crear, editar, porId, cerrar, avisar, ir, buscarPorTelefono, todasLasEtiquetas } from '../store'
import { telefono, listaDe } from '../../shared/util'
import Encabezado from './Encabezado.vue'

const existente = s.modal.id ? porId('clientes', s.modal.id) : null
const f = reactive({
  nombre: existente?.nombre || s.modal.nombre || '',
  telefono: existente?.telefono || s.modal.telefono || '',
  tipo: existente?.tipo || 'cliente',
  etiquetas: (existente?.etiquetas || []).join(', '),
  origen: existente?.origen || '',
  notas: existente?.notas || '',
})
const sugeridas = todasLasEtiquetas()

function agregarEtiqueta(e) {
  const actuales = listaDe(f.etiquetas)
  if (!actuales.includes(e)) f.etiquetas = [...actuales, e].join(', ')
}

function guardar() {
  const tel = telefono(f.telefono, s.ajustes.prefijo)
  if (!f.nombre.trim() && !tel) return avisar('Escribe al menos el nombre o el número')
  const otro = tel ? buscarPorTelefono(tel) : null
  if (otro && otro.id !== existente?.id) return avisar(`Ese número ya es de ${otro.nombre}`)
  const datos = {
    nombre: f.nombre.trim() || '+' + tel,
    telefono: tel,
    tipo: f.tipo,
    etiquetas: listaDe(f.etiquetas),
    origen: f.origen.trim(),
    notas: f.notas.trim(),
  }
  if (existente) {
    editar('clientes', existente.id, datos)
    avisar('Cliente guardado')
    cerrar()
  } else {
    const c = crear('clientes', datos)
    avisar('Cliente agregado')
    cerrar()
    ir('cliente', { id: c.id })
  }
}
</script>

<template>
  <Encabezado :titulo="existente ? 'Editar cliente' : 'Nuevo cliente'" />
  <form class="columna" @submit.prevent="guardar">
    <label class="campo"><span>Nombre</span><input v-model="f.nombre" type="text" autofocus /></label>
    <label class="campo">
      <span>WhatsApp</span>
      <input v-model="f.telefono" type="tel" placeholder="300 123 4567" />
      <small>Si no escribes el indicativo, se usa +{{ s.ajustes.prefijo }}.</small>
    </label>
    <div class="segmentos" role="radiogroup" aria-label="Tipo">
      <button type="button" :class="{ activo: f.tipo === 'cliente' }" @click="f.tipo = 'cliente'">Cliente</button>
      <button type="button" :class="{ activo: f.tipo === 'distribuidor' }" @click="f.tipo = 'distribuidor'">Distribuidor</button>
    </div>
    <label class="campo">
      <span>Etiquetas</span>
      <input v-model="f.etiquetas" type="text" placeholder="Separadas por coma" />
    </label>
    <div v-if="sugeridas.length" class="chips">
      <button v-for="e in sugeridas" :key="e" type="button" class="chip" @click="agregarEtiqueta(e)">{{ e }}</button>
    </div>
    <label class="campo">
      <span>Origen</span>
      <input v-model="f.origen" type="text" placeholder="Ej.: Línea 2, Instagram, referido" />
    </label>
    <label class="campo"><span>Notas</span><textarea v-model="f.notas"></textarea></label>
    <footer>
      <button type="button" class="btn" @click="cerrar">Cancelar</button>
      <button class="btn primario">{{ existente ? 'Guardar cambios' : 'Agregar cliente' }}</button>
    </footer>
  </form>
</template>
