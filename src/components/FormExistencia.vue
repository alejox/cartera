<script setup>
import { reactive } from 'vue'
import { s, crear, editar, porId, cerrar, avisar } from '../store'
import Encabezado from './Encabezado.vue'

const e = s.modal.id ? porId('existencias', s.modal.id) : null
const producto = porId('productos', e?.producto_id || s.modal.productoId)
const cuantas = s.existencias.filter((x) => x.producto_id === producto.id).length
const f = reactive({
  nombre: e?.nombre || (producto.tipo === 'producto' ? 'Lote ' : 'Cuenta ') + (cuantas + 1),
  proveedor_id: e?.proveedor_id || '',
  proveedor_nuevo: '',
  cupos: e?.cupos ?? (producto.tipo === 'producto' ? 10 : 1),
  costo: e?.costo ?? '',
  vence_el: e?.vence_el || '',
  datos: Object.fromEntries((producto.campos_unidad || []).map((c) => [c, e?.datos?.[c] || ''])),
  notas: e?.notas || '',
})

function guardar() {
  let proveedorId = f.proveedor_id
  if (proveedorId === '__nuevo') {
    if (!f.proveedor_nuevo.trim()) return avisar('Escribe el nombre del proveedor')
    proveedorId = crear('proveedores', { nombre: f.proveedor_nuevo.trim(), notas: '' }).id
  }
  const datos = {
    producto_id: producto.id,
    nombre: f.nombre.trim() || 'Sin nombre',
    proveedor_id: proveedorId || null,
    cupos: Number(f.cupos) || 1,
    costo: f.costo === '' ? null : Number(f.costo),
    vence_el: f.vence_el || null,
    datos: { ...f.datos },
    notas: f.notas.trim(),
  }
  if (e) editar('existencias', e.id, datos)
  else crear('existencias', { ...datos, activa: true })
  avisar('Inventario actualizado')
  cerrar()
}
</script>

<template>
  <Encabezado :titulo="(e ? 'Editar ' : 'Nueva unidad de ') + producto.nombre" />
  <form class="columna" @submit.prevent="guardar">
    <label class="campo"><span>Nombre</span><input v-model="f.nombre" type="text" /></label>
    <label class="campo">
      <span>Proveedor</span>
      <select v-model="f.proveedor_id">
        <option value="">Sin proveedor</option>
        <option v-for="p in s.proveedores" :key="p.id" :value="p.id">{{ p.nombre }}</option>
        <option value="__nuevo">Agregar proveedor…</option>
      </select>
    </label>
    <label v-if="f.proveedor_id === '__nuevo'" class="campo">
      <span>Nombre del proveedor</span><input v-model="f.proveedor_nuevo" type="text" placeholder="Ej.: Panel 1" />
    </label>
    <div class="dos">
      <label class="campo">
        <span>{{ producto.tipo === 'producto' ? 'Unidades' : 'Cupos' }}</span>
        <input v-model="f.cupos" type="number" min="1" />
        <small>{{ producto.tipo === 'producto' ? 'Cuántas tienes' : '1 si es individual, más si se comparte' }}</small>
      </label>
      <label class="campo"><span>Costo</span><input v-model="f.costo" type="number" min="0" step="any" placeholder="Opcional" /></label>
    </div>
    <label class="campo">
      <span>{{ producto.tipo === 'producto' ? 'Caduca el' : 'Le pagas al proveedor hasta' }}</span>
      <input v-model="f.vence_el" type="date" />
      <small>Opcional. Te avisamos en Hoy antes de esa fecha.</small>
    </label>
    <template v-for="(valor, campo) in f.datos" :key="campo">
      <label class="campo"><span>{{ campo }}</span><input v-model="f.datos[campo]" type="text" autocomplete="off" /></label>
    </template>
    <label class="campo"><span>Notas</span><input v-model="f.notas" type="text" /></label>
    <footer>
      <button type="button" class="btn" @click="cerrar">Cancelar</button>
      <button class="btn primario">Guardar</button>
    </footer>
  </form>
</template>
