<script setup>
import { reactive, computed, watch, ref } from 'vue'
import { s, crear, editar, porId, cerrar, avisar, cuposLibres, m, abrir } from '../store'
import { hoy, sumarDias, fechaLarga } from '../../shared/util'
import Encabezado from './Encabezado.vue'
import BuscarCliente from './BuscarCliente.vue'

const v = s.modal.id ? porId('ventas', s.modal.id) : null
const f = reactive({
  cliente_id: v?.cliente_id || s.modal.clienteId || '',
  producto_id: v?.producto_id || s.modal.productoId || (s.productos.length === 1 ? s.productos[0].id : ''),
  existencia_id: v?.existencia_id || '',
  cantidad: v?.cantidad || 1,
  precio: v ? v.precio : '',
  fecha: v?.fecha || hoy(),
  dias: '',
  vence_el: v?.vence_el || '',
  datos: { ...(v?.datos || {}) },
  notas: v?.notas || '',
  pago: 'todo', // todo | parte | nada
  abono: '',
})
const detalles = ref(!!v)

const producto = computed(() => porId('productos', f.producto_id))
const esSuscripcion = computed(() => producto.value?.tipo === 'suscripcion' || !!f.vence_el)
const existencias = computed(() =>
  s.existencias.filter((e) => e.producto_id === f.producto_id && e.activa !== false && (cuposLibres(e) > 0 || e.id === v?.existencia_id))
)
const existencia = computed(() => porId('existencias', f.existencia_id))
const nombreExistencia = (e) => {
  const prov = porId('proveedores', e.proveedor_id)
  return `${e.nombre}${prov ? ' de ' + prov.nombre : ''} (${cuposLibres(e)} libres)`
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
  if (!f.cliente_id) return avisar('Elige a quién le vendiste')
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
  const monto = f.pago === 'todo' ? fila.precio : f.pago === 'parte' ? Number(f.abono) || 0 : 0
  if (monto > 0) crear('pagos', { cliente_id: f.cliente_id, venta_id: nueva.id, monto, fecha: f.fecha, metodo: '', nota: '' })
  avisar(monto < fila.precio ? `Venta registrada. Queda debiendo ${m(fila.precio - monto)}` : 'Venta registrada')
  cerrar()
}
</script>

<template>
  <Encabezado :titulo="v ? 'Editar venta' : 'Nueva venta'" />
  <div v-if="!s.productos.length" class="columna">
    <p class="tenue">Primero agrega lo que vendes: un plan, un producto o un servicio. Solo toma un momento.</p>
    <button class="btn primario" @click="abrir('producto')">Agregar lo que vendo</button>
  </div>
  <form v-else class="columna" @submit.prevent="guardar">
    <BuscarCliente v-model="f.cliente_id" />

    <div class="campo">
      <span>Qué vendiste</span>
      <div v-if="s.productos.length <= 6" class="chips">
        <button v-for="p in s.productos" :key="p.id" type="button" class="chip" :class="{ activo: f.producto_id === p.id }" @click="f.producto_id = p.id">{{ p.nombre }}</button>
      </div>
      <select v-else v-model="f.producto_id">
        <option value="" disabled>Elige</option>
        <option v-for="p in s.productos" :key="p.id" :value="p.id">{{ p.nombre }}</option>
      </select>
    </div>

    <template v-if="producto">
      <div class="dos">
        <label class="campo"><span>Precio</span><input v-model="f.precio" type="number" min="0" step="any" inputmode="decimal" /></label>
        <label v-if="producto.tipo === 'producto'" class="campo"><span>Cantidad</span><input v-model="f.cantidad" type="number" min="1" /></label>
      </div>

      <div v-if="!v" class="campo">
        <span>¿Ya pagó?</span>
        <div class="segmentos" role="radiogroup" aria-label="¿Ya pagó?">
          <button type="button" role="radio" :aria-checked="f.pago === 'todo'" :class="{ activo: f.pago === 'todo' }" @click="f.pago = 'todo'">Sí, todo</button>
          <button type="button" role="radio" :aria-checked="f.pago === 'parte'" :class="{ activo: f.pago === 'parte' }" @click="f.pago = 'parte'">Una parte</button>
          <button type="button" role="radio" :aria-checked="f.pago === 'nada'" :class="{ activo: f.pago === 'nada' }" @click="f.pago = 'nada'">Todavía no</button>
        </div>
        <input v-if="f.pago === 'parte'" v-model="f.abono" type="number" min="0" step="any" inputmode="decimal" placeholder="¿Cuánto pagó?" aria-label="Cuánto pagó" />
      </div>

      <p v-if="esSuscripcion && f.vence_el" class="resumen-linea">
        Vence el <b>{{ fechaLarga(f.vence_el) }}</b><template v-if="existencia">, sale de {{ existencia.nombre }}</template>.
        <a v-if="!detalles" href="#" @click.prevent="detalles = true">Cambiar</a>
      </p>

      <template v-for="(valor, campo) in f.datos" :key="campo">
        <label class="campo"><span>{{ campo }}</span><input v-model="f.datos[campo]" type="text" autocomplete="off" /></label>
      </template>

      <button v-if="!detalles" type="button" class="btn plano chico" style="align-self: flex-start" @click="detalles = true">Más detalles</button>
      <template v-else>
        <label v-if="existencias.length || f.existencia_id" class="campo">
          <span>Sale de</span>
          <select v-model="f.existencia_id">
            <option value="">Sin asignar</option>
            <option v-for="e in existencias" :key="e.id" :value="e.id">{{ nombreExistencia(e) }}</option>
          </select>
        </label>
        <div class="dos">
          <label class="campo"><span>Fecha de la venta</span><input v-model="f.fecha" type="date" /></label>
          <label v-if="esSuscripcion" class="campo"><span>Dura (días)</span><input v-model="f.dias" type="number" min="1" /></label>
          <label v-if="esSuscripcion" class="campo"><span>Vence el</span><input v-model="f.vence_el" type="date" /></label>
        </div>
        <label class="campo"><span>Notas</span><input v-model="f.notas" type="text" placeholder="Opcional" /></label>
      </template>
    </template>

    <footer>
      <button type="button" class="btn" @click="cerrar">Cancelar</button>
      <button class="btn primario">{{ v ? 'Guardar cambios' : 'Registrar venta' }}</button>
    </footer>
  </form>
</template>
