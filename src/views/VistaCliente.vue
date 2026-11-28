<script setup>
import { computed } from 'vue'
import { s, ir, abrir, porId, saldo, m, nombreProducto, datosDeVenta, editar, borrar, borrarCliente, preguntar, avisar } from '../store'
import { escribir } from '../pendientes'
import { telefonoBonito, fechaCorta } from '../util'
import Icono from '../components/Icono.vue'
import Plazo from '../components/Plazo.vue'
import Datos from '../components/Datos.vue'

const c = computed(() => porId('clientes', s.vista.id))
const ventas = computed(() =>
  s.ventas.filter((v) => v.cliente_id === s.vista.id).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
)
const activas = computed(() => ventas.value.filter((v) => v.estado === 'activa'))
const historial = computed(() => {
  const mov = [
    ...ventas.value.map((v) => ({ id: v.id, fecha: v.fecha, texto: nombreProducto(v), monto: Number(v.precio) || 0, tipo: 'venta', estado: v.estado, v })),
    ...s.pagos.filter((p) => p.cliente_id === s.vista.id).map((p) => ({ id: p.id, fecha: p.fecha, texto: 'Pago' + (p.metodo ? ', ' + p.metodo : ''), monto: -Number(p.monto), tipo: 'pago', p })),
  ]
  return mov.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
})
const notas = computed(() => s.notas.filter((n) => n.cliente_id === s.vista.id).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')))
const debe = computed(() => saldo(s.vista.id))
const proveedorDe = (v) => {
  const e = v.existencia_id && porId('existencias', v.existencia_id)
  if (!e) return ''
  const p = porId('proveedores', e.proveedor_id)
  return e.nombre + (p ? ', de ' + p.nombre : '')
}
const estados = { renovada: 'renovada', cancelada: 'anulada', terminada: 'terminada', entregada: 'entregada' }

function terminar(v) {
  preguntar(`¿Dar de baja ${nombreProducto(v)}? Libera su cupo y deja de avisarte.`, 'Dar de baja', () => {
    editar('ventas', v.id, { estado: 'terminada' })
    avisar('Dada de baja')
  })
}
function anular(v) {
  preguntar('¿Anular esta venta? Deja de contar en el saldo.', 'Anular venta', () => {
    editar('ventas', v.id, { estado: 'cancelada' })
    avisar('Venta anulada')
  })
}
function borrarPago(p) {
  preguntar('¿Borrar este pago?', 'Borrar pago', () => {
    borrar('pagos', p.id)
    avisar('Pago borrado')
  })
}
function eliminar() {
  preguntar(`¿Eliminar a ${c.value.nombre} con sus ventas, pagos y notas? No se puede deshacer.`, 'Eliminar', () => {
    borrarCliente(c.value.id)
    ir('clientes')
    avisar('Cliente eliminado')
  })
}
</script>

<template>
  <template v-if="c">
    <button class="btn plano chico" style="align-self: flex-start; margin: -6px 0 -10px -8px" @click="ir('clientes')"><Icono n="atras" />Clientes</button>

    <section class="columna">
      <div class="fila entre">
        <div>
          <h1>{{ c.nombre }}</h1>
          <p class="tenue">{{ telefonoBonito(c.telefono) }}, {{ c.tipo === 'distribuidor' ? 'distribuidor' : 'cliente' }}<template v-if="c.origen">, de {{ c.origen }}</template></p>
        </div>
        <button class="btn plano chico" aria-label="Editar cliente" @click="abrir('cliente', { id: c.id })"><Icono n="editar" /></button>
      </div>
      <div v-if="(c.etiquetas || []).length" class="chips"><span v-for="e in c.etiquetas" :key="e" class="etiqueta">{{ e }}</span></div>
      <p v-if="c.notas" class="tenue">{{ c.notas }}</p>
      <div class="hoja relleno fila entre">
        <div>
          <span class="tenue chico">Saldo</span>
          <h2 :class="debe > 0 ? 'debe' : debe < 0 ? 'a-favor' : ''">{{ debe > 0 ? 'Debe ' + m(debe) : debe < 0 ? m(-debe) + ' a favor' : 'Al día' }}</h2>
        </div>
        <button v-if="debe > 0" class="btn wa chico" @click="escribir(c, 'cobro')">Cobrar</button>
      </div>
      <div class="fila envuelve">
        <button class="btn wa" @click="escribir(c, 'libre')"><Icono n="chat" />Escribir</button>
        <button class="btn primario" @click="abrir('venta', { clienteId: c.id })"><Icono n="mas" />Venta</button>
        <button class="btn" @click="abrir('pago', { clienteId: c.id })"><Icono n="dinero" />Pago</button>
        <button class="btn" @click="abrir('nota', { clienteId: c.id })"><Icono n="nota" />Nota</button>
      </div>
    </section>

    <section v-if="activas.length" class="seccion">
      <header><h2>Activo</h2></header>
      <div v-for="v in activas" :key="v.id" class="hoja relleno columna">
        <div class="fila entre">
          <div>
            <h3>{{ nombreProducto(v) }}</h3>
            <p class="tenue chico">{{ m(v.precio) }}<template v-if="proveedorDe(v)">, sale de {{ proveedorDe(v) }}</template></p>
          </div>
          <Plazo :fecha="v.vence_el" />
        </div>
        <Datos :datos="datosDeVenta(v)" />
        <div class="fila envuelve">
          <button class="btn chico wa" @click="escribir(c, 'vence', v)">Avisar</button>
          <button class="btn chico" @click="abrir('mensaje', { clienteId: c.id, clave: 'datos', ventaId: v.id })">Enviar datos</button>
          <button class="btn chico" @click="abrir('renovar', { ventaId: v.id })"><Icono n="renovar" />Renovar</button>
          <button class="btn chico plano" @click="abrir('venta', { id: v.id })">Editar</button>
          <button class="btn chico plano" @click="terminar(v)">Dar de baja</button>
        </div>
      </div>
    </section>

    <section v-if="notas.length" class="seccion">
      <header><h2>Notas</h2></header>
      <div class="lista">
        <div v-for="n in notas" :key="n.id" class="item toca" @click="abrir('nota', { id: n.id })">
          <div class="cuerpo">
            <div style="white-space: pre-wrap">{{ n.texto }}</div>
            <div class="detalle">
              {{ fechaCorta(n.fecha) }}<template v-if="n.recordar_el && !n.hecho">, recordar el {{ fechaCorta(n.recordar_el) }}</template>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="seccion">
      <header><h2>Movimientos</h2></header>
      <div v-if="historial.length" class="lista">
        <div v-for="x in historial" :key="x.id" class="item">
          <div class="cuerpo">
            <div class="nombre">{{ x.texto }}</div>
            <div class="detalle">{{ fechaCorta(x.fecha) }}<template v-if="estados[x.estado]">, {{ estados[x.estado] }}</template></div>
          </div>
          <span class="monto" :class="x.tipo === 'pago' ? 'a-favor' : ''" :style="x.estado === 'cancelada' ? 'text-decoration: line-through' : ''">
            {{ x.tipo === 'pago' ? '−' + m(-x.monto) : m(x.monto) }}
          </span>
          <button v-if="x.tipo === 'venta' && x.estado !== 'cancelada'" class="btn plano chico" aria-label="Anular venta" @click="anular(x.v)"><Icono n="basura" /></button>
          <button v-if="x.tipo === 'pago'" class="btn plano chico" aria-label="Borrar pago" @click="borrarPago(x.p)"><Icono n="basura" /></button>
        </div>
      </div>
      <p v-else class="tenue">Sin ventas ni pagos todavía.</p>
    </section>

    <button class="btn peligro plano" style="align-self: flex-start" @click="eliminar"><Icono n="basura" />Eliminar cliente</button>
  </template>
  <div v-else class="hoja vacio columna">
    <h3>Este cliente ya no existe</h3>
    <button class="btn" @click="ir('clientes')">Ver clientes</button>
  </div>
</template>
