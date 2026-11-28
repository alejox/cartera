<script setup>
import { reactive, computed, watch } from 'vue'
import { s, crear, editar, porId, cerrar, avisar, cuposLibres, m, abrir } from '../store'
import { hoy, sumarDias } from '../util'
import Encabezado from './Encabezado.vue'

const v = s.modal.id ? porId('ventas', s.modal.id) : null
const f = reactive({
  cliente_id: v?.cliente_id || s.modal.clienteId || '',
  producto_id: v?.producto_id || s.modal.productoId || s.productos[0]?.id || '',
  existencia_id: v?.existencia_id || '',
  cantidad: v?.cantidad || 1,
  precio: v ? v.precio : '',
  fecha: v?.fecha || hoy(),
  dias: '',
  vence_el: v?.vence_el || '',
  datos: { ...(v?.datos || {}) },
  notas: v?.notas || '',
  pagado: true,
  pago: '',
})

const clientes = computed(() => [...s.clientes].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '')))
const producto = computed(() => porId('productos', f.producto_id))
const conVencimiento = computed(() => producto.value?.tipo === 'suscripcion' || !!f.vence_el)
const existencias = computed(() =>
  s.existencias.filter(
    (e) => e.producto_id === f.producto_id && e.activa !== false && (cuposLibres(e) > 0 || e.id === v?.existencia_id)
  )
)
const etiquetaExistencia = (e) => {
  const prov = porId('proveedores', e.proveedor_id)
  return `${e.nombre}${prov ? ', de ' + prov.nombre : ''} (${cuposLibres(e)} libres)`
}

function aplicarProducto(inicial = false) {
  const p = producto.value
  if (!p) return
  if (!inicial || !v) {
    f.precio = (Number(p.precio) || 0) * (Number(f.cantidad) || 1)
    f.dias = p.tipo === 'suscripcion' ? p.duracion_dias || 30 : ''
    f.vence_el = f.dias ? sumarDias(f.fecha, f.dias) : ''
    if (!existencias.value.some((e) => e.id === f.existencia_id)) f.existencia_id = existencias.value[0]?.id || ''
  }
  for (const c of p.campos_venta || []) if (!(c in f.datos)) f.datos[c] = ''
}
aplicarProducto(true)
watch(() => f.producto_id, () => aplicarProducto())
watch(() => f.cantidad, () => {
  if (producto.value) f.precio = (Number(producto.value.precio) || 0) * (Number(f.cantidad) || 1)
})
watch(() => [f.fecha, f.dias], () => {
  if (f.dias) f.vence_el = sumarDias(f.fecha, f.dias)
})

function guardar() {
  if (!f.cliente_id) return avisar('Elige el cliente')
  if (!producto.value) return avisar('Elige qué vendiste')
  const datos = Object.fromEntries(Object.entries(f.datos).filter(([, x]) => String(x).trim() !== ''))
  const fila = {
    cliente_id: f.cliente_id,
    producto_id: f.producto_id,
    existencia_id: f.existencia_id || null,
    cantidad: Number(f.cantidad) || 1,
    precio: Number(f.precio) || 0,
    fecha: f.fecha,
    vence_el: f.vence_el || null,
    datos,
    notas: f.notas.trim(),
  }
  if (v) {
    editar('ventas', v.id, fila)
    avisar('Venta guardada')
    return cerrar()
  }
  const nueva = crear('ventas', { ...fila, estado: fila.vence_el ? 'activa' : 'entregada' })
  const monto = f.pago === '' ? fila.precio : Number(f.pago)
  if (f.pagado && monto > 0)
    crear('pagos', { cliente_id: f.cliente_id, venta_id: nueva.id, monto, fecha: f.fecha, metodo: '', nota: '' })
  avisar('Venta registrada')
  cerrar()
}
</script>

<template>
  <Encabezado :titulo="v ? 'Editar venta' : 'Nueva venta'" />
  <div v-if="!s.productos.length" class="columna">
    <p class="tenue">Primero agrega en el catálogo lo que vendes: un plan, un producto o un servicio.</p>
    <button class="btn primario" @click="abrir('producto')">Agregar al catálogo</button>
  </div>
  <form v-else class="columna" @submit.prevent="guardar">
    <label class="campo">
      <span>Cliente</span>
      <select v-model="f.cliente_id">
        <option value="" disabled>Elige un cliente</option>
        <option v-for="c in clientes" :key="c.id" :value="c.id">{{ c.nombre }}</option>
      </select>
    </label>
    <label class="campo">
      <span>Qué vendiste</span>
      <select v-model="f.producto_id">
        <option v-for="p in s.productos" :key="p.id" :value="p.id">{{ p.nombre }}</option>
      </select>
    </label>
    <label v-if="existencias.length || f.existencia_id" class="campo">
      <span>Sale de</span>
      <select v-model="f.existencia_id">
        <option value="">Sin asignar</option>
        <option v-for="e in existencias" :key="e.id" :value="e.id">{{ etiquetaExistencia(e) }}</option>
      </select>
      <small>Los datos de esa cuenta o lote quedan ligados a la venta.</small>
    </label>
    <div class="dos">
      <label v-if="producto && producto.tipo === 'producto'" class="campo">
        <span>Cantidad</span><input v-model="f.cantidad" type="number" min="1" />
      </label>
      <label class="campo"><span>Precio</span><input v-model="f.precio" type="number" min="0" step="any" /></label>
      <label class="campo"><span>Fecha</span><input v-model="f.fecha" type="date" /></label>
    </div>
    <div v-if="conVencimiento" class="dos">
      <label class="campo"><span>Días</span><input v-model="f.dias" type="number" min="1" placeholder="30" /></label>
      <label class="campo"><span>Vence el</span><input v-model="f.vence_el" type="date" /></label>
    </div>
    <template v-for="(valor, campo) in f.datos" :key="campo">
      <label class="campo"><span>{{ campo }}</span><input v-model="f.datos[campo]" type="text" /></label>
    </template>
    <label class="campo"><span>Notas</span><input v-model="f.notas" type="text" /></label>
    <template v-if="!v">
      <label class="fila"><input v-model="f.pagado" type="checkbox" /> <span>Ya pagó</span></label>
      <label v-if="f.pagado" class="campo">
        <span>Cuánto pagó</span>
        <input v-model="f.pago" type="number" min="0" step="any" :placeholder="String(f.precio || 0)" />
        <small>Si pagó una parte, el resto queda como saldo pendiente. Total: {{ m(f.precio) }}</small>
      </label>
    </template>
    <footer>
      <button type="button" class="btn" @click="cerrar">Cancelar</button>
      <button class="btn primario">{{ v ? 'Guardar cambios' : 'Registrar venta' }}</button>
    </footer>
  </form>
</template>
