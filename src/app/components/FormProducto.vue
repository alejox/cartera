<script setup>
import { reactive } from 'vue'
import { s, crear, editar, porId, cerrar, avisar } from '../store'
import { listaDe } from '../../shared/util'
import Encabezado from './Encabezado.vue'

const p = s.modal.id ? porId('productos', s.modal.id) : null
const f = reactive({
  nombre: p?.nombre || '',
  tipo: p?.tipo || 'suscripcion',
  precio: p?.precio ?? '',
  duracion_dias: p?.duracion_dias || 30,
  campos_unidad: (p?.campos_unidad || []).join(', '),
  campos_venta: (p?.campos_venta || []).join(', '),
})
const tipos = [
  { v: 'suscripcion', t: 'Suscripción', d: 'Vence y se renueva' },
  { v: 'producto', t: 'Producto', d: 'Se entrega y se descuenta' },
  { v: 'servicio', t: 'Servicio', d: 'Se presta una vez' },
]

function guardar() {
  if (!f.nombre.trim()) return avisar('Ponle un nombre')
  const datos = {
    nombre: f.nombre.trim(),
    tipo: f.tipo,
    precio: Number(f.precio) || 0,
    duracion_dias: f.tipo === 'suscripcion' ? Number(f.duracion_dias) || 30 : 0,
    campos_unidad: listaDe(f.campos_unidad),
    campos_venta: listaDe(f.campos_venta),
    ejemplo: false,
  }
  if (p) editar('productos', p.id, datos)
  else crear('productos', datos)
  avisar('Catálogo actualizado')
  cerrar()
}
</script>

<template>
  <Encabezado :titulo="p ? 'Editar' : 'Agregar al catálogo'" />
  <form class="columna" @submit.prevent="guardar">
    <label class="campo"><span>Nombre</span><input v-model="f.nombre" type="text" placeholder="Ej.: Plan mensual, Camiseta, Asesoría" autofocus /></label>
    <div class="opciones">
      <button v-for="t in tipos" :key="t.v" type="button" class="opcion" :class="{ activa: f.tipo === t.v }" @click="f.tipo = t.v">
        <b>{{ t.t }}</b><span>{{ t.d }}</span>
      </button>
    </div>
    <div class="dos">
      <label class="campo"><span>Precio de venta</span><input v-model="f.precio" type="number" min="0" step="any" /></label>
      <label v-if="f.tipo === 'suscripcion'" class="campo"><span>Dura (días)</span><input v-model="f.duracion_dias" type="number" min="1" /></label>
    </div>
    <label class="campo">
      <span>Datos de cada unidad o cuenta</span>
      <input v-model="f.campos_unidad" type="text" placeholder="Ej.: Correo, Contraseña  o  Lote, Caducidad" />
      <small>Se llenan una vez por cuenta o lote del inventario. Separados por coma.</small>
    </label>
    <label class="campo">
      <span>Datos de cada venta</span>
      <input v-model="f.campos_venta" type="text" placeholder="Ej.: Perfil, PIN  o  Talla, Color" />
      <small>Se llenan cada vez que vendes. Los campos con "contraseña", "clave" o "PIN" se muestran ocultos.</small>
    </label>
    <footer>
      <button type="button" class="btn" @click="cerrar">Cancelar</button>
      <button class="btn primario">Guardar</button>
    </footer>
  </form>
</template>
