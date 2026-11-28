<script setup>
import { reactive } from 'vue'
import { s, crear, editar, porId, cerrar, avisar } from '../store'
import Encabezado from './Encabezado.vue'

const p = s.modal.id ? porId('proveedores', s.modal.id) : null
const f = reactive({ nombre: p?.nombre || '', contacto: p?.contacto || '', notas: p?.notas || '' })

function guardar() {
  if (!f.nombre.trim()) return avisar('Ponle un nombre')
  const datos = { nombre: f.nombre.trim(), contacto: f.contacto.trim(), notas: f.notas.trim() }
  if (p) editar('proveedores', p.id, datos)
  else crear('proveedores', datos)
  avisar('Proveedor guardado')
  cerrar()
}
</script>

<template>
  <Encabezado :titulo="p ? 'Editar proveedor' : 'Nuevo proveedor'" />
  <form class="columna" @submit.prevent="guardar">
    <label class="campo"><span>Nombre</span><input v-model="f.nombre" type="text" placeholder="Ej.: Panel 1, Bodega centro" autofocus /></label>
    <label class="campo"><span>Contacto</span><input v-model="f.contacto" type="text" placeholder="Teléfono, web o correo" /></label>
    <label class="campo"><span>Notas</span><textarea v-model="f.notas"></textarea></label>
    <footer>
      <button type="button" class="btn" @click="cerrar">Cancelar</button>
      <button class="btn primario">Guardar</button>
    </footer>
  </form>
</template>
