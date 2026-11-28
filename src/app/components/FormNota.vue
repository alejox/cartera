<script setup>
import { reactive } from 'vue'
import { s, crear, editar, porId, cerrar, avisar } from '../store'
import { hoy, sumarDias } from '../../shared/util'
import Encabezado from './Encabezado.vue'

const n = s.modal.id ? porId('notas', s.modal.id) : null
const f = reactive({ texto: n?.texto || '', recordar: !!n?.recordar_el, recordar_el: n?.recordar_el || sumarDias(hoy(), 1) })

function guardar() {
  if (!f.texto.trim()) return avisar('Escribe la nota')
  const datos = { texto: f.texto.trim(), recordar_el: f.recordar ? f.recordar_el : null }
  if (n) editar('notas', n.id, { ...datos, hecho: false })
  else crear('notas', { cliente_id: s.modal.clienteId, fecha: hoy(), hecho: false, ...datos })
  avisar(f.recordar ? 'Te lo recordamos en Hoy' : 'Nota guardada')
  cerrar()
}
</script>

<template>
  <Encabezado :titulo="n ? 'Editar nota' : 'Nueva nota'" />
  <form class="columna" @submit.prevent="guardar">
    <textarea v-model="f.texto" aria-label="Nota" placeholder="Ej.: quiere pasar al plan anual en enero" autofocus></textarea>
    <label class="fila"><input v-model="f.recordar" type="checkbox" /> <span>Recordármelo</span></label>
    <label v-if="f.recordar" class="campo"><span>Fecha</span><input v-model="f.recordar_el" type="date" /></label>
    <footer>
      <button type="button" class="btn" @click="cerrar">Cancelar</button>
      <button class="btn primario">Guardar nota</button>
    </footer>
  </form>
</template>
