<script setup>
import { ref, computed } from 'vue'
import { s, abrir, porId, m, cuposUsados, editar, borrar, preguntar, avisar, ir } from '../store'
import Icono from '../components/Icono.vue'
import Plazo from '../components/Plazo.vue'
import Datos from '../components/Datos.vue'

const pestana = ref('productos')
const abierto = ref(s.vista.id || '')
const tipos = { suscripcion: 'Suscripción', producto: 'Producto', servicio: 'Servicio' }

const existenciasDe = (p) => s.existencias.filter((e) => e.producto_id === p.id && e.activa !== false)
const quienes = (e) =>
  s.ventas
    .filter((v) => v.existencia_id === e.id && (v.estado === 'activa' || v.estado === 'entregada'))
    .map((v) => ({ venta: v, cliente: porId('clientes', v.cliente_id) }))
    .filter((x) => x.cliente)
const vendidas = (p) => s.ventas.filter((v) => v.producto_id === p.id && v.estado === 'activa').length

const proveedores = computed(() =>
  s.proveedores.map((p) => {
    const ex = s.existencias.filter((e) => e.proveedor_id === p.id && e.activa !== false)
    return { p, cuantas: ex.length, costo: ex.reduce((t, e) => t + (Number(e.costo) || 0), 0) }
  })
)

function retirar(e) {
  preguntar(`¿Retirar ${e.nombre}? Deja de aparecer al vender. Las ventas que tiene se conservan.`, 'Retirar', () => {
    editar('existencias', e.id, { activa: false })
    avisar('Retirada del inventario')
  })
}
function borrarProducto(p) {
  if (s.ventas.some((v) => v.producto_id === p.id)) return avisar('Tiene ventas registradas; no se puede borrar')
  preguntar(`¿Borrar ${p.nombre} del catálogo?`, 'Borrar', () => {
    s.existencias.filter((e) => e.producto_id === p.id).forEach((e) => borrar('existencias', e.id))
    borrar('productos', p.id)
  })
}
function borrarProveedor(p) {
  if (s.existencias.some((e) => e.proveedor_id === p.id)) return avisar('Tiene cuentas o lotes asignados; retíralos primero')
  preguntar(`¿Borrar ${p.nombre}?`, 'Borrar', () => borrar('proveedores', p.id))
}
</script>

<template>
  <section class="fila entre envuelve">
    <h1>Catálogo</h1>
    <button v-if="pestana === 'productos'" class="btn primario" @click="abrir('producto')"><Icono n="mas" />Agregar</button>
    <button v-else class="btn primario" @click="abrir('proveedor')"><Icono n="mas" />Proveedor</button>
  </section>
  <div class="segmentos">
    <button :class="{ activo: pestana === 'productos' }" @click="pestana = 'productos'">Lo que vendes</button>
    <button :class="{ activo: pestana === 'proveedores' }" @click="pestana = 'proveedores'">Proveedores</button>
  </div>

  <template v-if="pestana === 'productos'">
    <div v-if="!s.productos.length" class="hoja vacio columna">
      <h3>Tu catálogo está vacío</h3>
      <p>Agrega un plan que vence, un producto con inventario o un servicio.</p>
      <button class="btn primario" @click="abrir('producto')">Agregar al catálogo</button>
    </div>
    <article v-for="p in s.productos" :key="p.id" class="hoja">
      <div class="item toca" @click="abierto = abierto === p.id ? '' : p.id">
        <div class="cuerpo">
          <div class="nombre">{{ p.nombre }}</div>
          <div class="detalle">
            {{ tipos[p.tipo] }}, {{ m(p.precio) }}<template v-if="p.tipo === 'suscripcion'"> por {{ p.duracion_dias }} días</template><template v-if="vendidas(p)">, {{ vendidas(p) }} activas</template>
          </div>
        </div>
        <span class="tenue chico">{{ existenciasDe(p).length ? existenciasDe(p).length + (p.tipo === 'producto' ? ' lotes' : ' cuentas') : '' }}</span>
      </div>
      <div v-if="abierto === p.id" class="columna" style="padding: 0 14px 14px">
        <div v-for="e in existenciasDe(p)" :key="e.id" class="hoja relleno columna" style="background: #f7f9fa">
          <div class="fila entre">
            <div>
              <h3>{{ e.nombre }}</h3>
              <p class="tenue chico">
                {{ e.proveedor_id ? porId('proveedores', e.proveedor_id)?.nombre : 'Sin proveedor' }}, {{ cuposUsados(e.id) }} de {{ e.cupos }} {{ p.tipo === 'producto' ? 'vendidas' : 'ocupados' }}<template v-if="e.costo">, costo {{ m(e.costo) }}</template>
              </p>
            </div>
            <Plazo v-if="e.vence_el" :fecha="e.vence_el" />
          </div>
          <div class="barra-progreso" role="img" :aria-label="cuposUsados(e.id) + ' de ' + e.cupos">
            <div :style="{ width: Math.min(100, (cuposUsados(e.id) / (e.cupos || 1)) * 100) + '%' }"></div>
          </div>
          <Datos :datos="e.datos" />
          <div v-if="quienes(e).length" class="chips">
            <button v-for="x in quienes(e)" :key="x.venta.id" class="chip" @click="ir('cliente', { id: x.cliente.id })">{{ x.cliente.nombre }}</button>
          </div>
          <div class="fila">
            <button class="btn chico" @click="abrir('existencia', { id: e.id })">Editar</button>
            <button class="btn chico plano" @click="retirar(e)">Retirar</button>
          </div>
        </div>
        <div class="fila envuelve">
          <button v-if="p.tipo !== 'servicio'" class="btn chico primario" @click="abrir('existencia', { productoId: p.id })">
            <Icono n="mas" />{{ p.tipo === 'producto' ? 'Agregar lote' : 'Agregar cuenta' }}
          </button>
          <button class="btn chico" @click="abrir('venta', { productoId: p.id })">Vender</button>
          <button class="btn chico plano" @click="abrir('producto', { id: p.id })">Editar</button>
          <button class="btn chico plano peligro" @click="borrarProducto(p)">Borrar</button>
        </div>
      </div>
    </article>
  </template>

  <template v-else>
    <div v-if="!s.proveedores.length" class="hoja vacio columna">
      <h3>Sin proveedores</h3>
      <p>Anota de qué panel, bodega o mayorista sale cada cuenta o lote para saber a quién reclamar.</p>
    </div>
    <div v-else class="lista">
      <div v-for="x in proveedores" :key="x.p.id" class="item">
        <div class="cuerpo">
          <div class="nombre">{{ x.p.nombre }}</div>
          <div class="detalle">{{ x.cuantas }} cuentas o lotes<template v-if="x.costo">, {{ m(x.costo) }} en costos</template><template v-if="x.p.contacto">, {{ x.p.contacto }}</template></div>
        </div>
        <button class="btn plano chico" aria-label="Editar proveedor" @click="abrir('proveedor', { id: x.p.id })"><Icono n="editar" /></button>
        <button class="btn plano chico" aria-label="Borrar proveedor" @click="borrarProveedor(x.p)"><Icono n="basura" /></button>
      </div>
    </div>
  </template>
</template>
