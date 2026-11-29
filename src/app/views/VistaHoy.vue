<script setup>
import { computed } from 'vue'
import { s, ir, abrir, m, editar, nombreProducto, avisar, guardarAjustes } from '../store'
import { vencimientos, cobros, recordatorios, cuentasProveedor, porHacer, escribir } from '../pendientes'
import { fechaLarga, hoy } from '../../shared/util'
import { enExtension } from '../wa'
import Plazo from '../components/Plazo.vue'
import ChatActual from '../components/ChatActual.vue'

const totalDeben = computed(() => cobros.value.reduce((t, x) => t + x.saldo, 0))
const frase = computed(() => {
  const n = porHacer.value
  if (!s.clientes.length) return 'Empieza trayendo tus contactos de WhatsApp.'
  if (!n) return 'Nada pendiente. Todos al día.'
  return n === 1 ? 'Una persona para escribirle hoy.' : `${n} personas para escribirles hoy.`
})
const pasos = computed(() => [
  { hecho: s.clientes.length > 0, titulo: 'Trae tus contactos', detalle: 'Con sus etiquetas de WhatsApp', accion: () => ir('importar') },
  {
    hecho: s.productos.length > 0 && !s.productos.some((p) => p.ejemplo),
    titulo: 'Revisa lo que vendes',
    detalle: s.productos.some((p) => p.ejemplo) ? 'Dejamos un ejemplo: ajusta nombre y precio' : 'Planes, productos o servicios',
    accion: () => ir('catalogo'),
  },
  { hecho: s.ventas.length > 0, titulo: 'Registra tu primera venta', detalle: 'Y TolkToc te avisa cuando venza', accion: () => abrir('venta') },
])
const mostrarGuia = computed(() => !s.ajustes.guiaCerrada && pasos.value.some((p) => !p.hecho))
const hechos = computed(() => pasos.value.filter((p) => p.hecho).length)
const inicial = (c) => (c?.nombre || '?').trim().charAt(0).toUpperCase()
function hecho(n) {
  editar('notas', n.id, { hecho: true })
  avisar('Recordatorio cerrado')
}
</script>

<template>
  <ChatActual v-if="enExtension" />

  <section class="dia fila entre envuelve">
    <div>
      <h1>{{ fechaLarga(hoy()) }}</h1>
      <p>{{ frase }}</p>
    </div>
    <button class="btn primario" @click="abrir('venta')">Nueva venta</button>
  </section>

  <section v-if="mostrarGuia" class="hoja guia">
    <header class="fila entre">
      <h2>Primeros pasos</h2>
      <span class="tenue chico">{{ hechos }} de 3</span>
    </header>
    <ol>
      <li v-for="(p, i) in pasos" :key="i" :class="{ hecho: p.hecho }">
        <button type="button" class="paso" :disabled="p.hecho" @click="p.accion">
          <span class="numero" aria-hidden="true">{{ p.hecho ? '✓' : i + 1 }}</span>
          <span class="cuerpo">
            <b>{{ p.titulo }}</b>
            <span>{{ p.hecho ? 'Listo' : p.detalle }}</span>
          </span>
        </button>
      </li>
    </ol>
    <button v-if="hechos" class="btn plano chico" @click="guardarAjustes({ guiaCerrada: true })">Ocultar</button>
  </section>

  <section v-if="vencimientos.length" class="seccion">
    <header><h2>Vencen</h2><span class="cuenta">{{ vencimientos.length }}</span></header>
    <div class="lista">
      <div v-for="x in vencimientos" :key="x.venta.id" class="item">
        <span class="inicial" :class="{ dist: x.cliente.tipo === 'distribuidor' }">{{ inicial(x.cliente) }}</span>
        <div class="cuerpo toca" @click="ir('cliente', { id: x.cliente.id })">
          <div class="nombre">{{ x.cliente.nombre }}</div>
          <div class="detalle">{{ nombreProducto(x.venta) }}<template v-if="x.avisado">, ya avisado</template></div>
        </div>
        <div class="columna" style="gap: 6px; align-items: flex-end">
          <Plazo :fecha="x.venta.vence_el" />
          <span class="fila">
            <button class="btn chico" :class="x.avisado ? '' : 'wa'" @click="escribir(x.cliente, 'vence', x.venta)">{{ x.avisado ? 'Otra vez' : 'Avisar' }}</button>
            <button class="btn chico" @click="abrir('renovar', { ventaId: x.venta.id })">Renovar</button>
          </span>
        </div>
      </div>
    </div>
  </section>

  <section v-if="recordatorios.length" class="seccion">
    <header><h2>Recordatorios</h2><span class="cuenta">{{ recordatorios.length }}</span></header>
    <div class="lista">
      <div v-for="x in recordatorios" :key="x.nota.id" class="item">
        <div class="cuerpo toca" @click="x.cliente && ir('cliente', { id: x.cliente.id })">
          <div class="nombre">{{ x.cliente ? x.cliente.nombre : 'General' }}</div>
          <div class="detalle" style="white-space: normal">{{ x.nota.texto }}</div>
        </div>
        <span class="fila">
          <button v-if="x.cliente" class="btn chico wa" @click="escribir(x.cliente, 'libre')">Escribir</button>
          <button class="btn chico" @click="hecho(x.nota)">Listo</button>
        </span>
      </div>
    </div>
  </section>

  <section v-if="cobros.length" class="seccion">
    <header><h2>Te deben</h2><span class="cuenta">{{ m(totalDeben) }}</span></header>
    <div class="lista">
      <div v-for="x in cobros" :key="x.cliente.id" class="item">
        <span class="inicial" :class="{ dist: x.cliente.tipo === 'distribuidor' }">{{ inicial(x.cliente) }}</span>
        <div class="cuerpo toca" @click="ir('cliente', { id: x.cliente.id })">
          <div class="nombre">{{ x.cliente.nombre }}</div>
          <div class="detalle"><b class="debe">{{ m(x.saldo) }}</b><template v-if="x.avisado">, recordado hoy</template></div>
        </div>
        <span class="fila">
          <button class="btn chico" :class="x.avisado ? '' : 'wa'" @click="escribir(x.cliente, 'cobro')">Cobrar</button>
          <button class="btn chico" @click="abrir('pago', { clienteId: x.cliente.id })">Pagó</button>
        </span>
      </div>
    </div>
  </section>

  <section v-if="cuentasProveedor.length" class="seccion">
    <header><h2>Pagos a proveedores</h2><span class="cuenta">{{ cuentasProveedor.length }}</span></header>
    <div class="lista">
      <div v-for="x in cuentasProveedor" :key="x.existencia.id" class="item toca" @click="ir('catalogo', { id: x.producto?.id })">
        <div class="cuerpo">
          <div class="nombre">{{ x.existencia.nombre }}, {{ x.producto?.nombre }}</div>
          <div class="detalle">{{ x.proveedor ? x.proveedor.nombre : 'Sin proveedor' }}<template v-if="x.existencia.costo">, {{ m(x.existencia.costo) }}</template></div>
        </div>
        <Plazo :fecha="x.existencia.vence_el" />
      </div>
    </div>
  </section>

  <section v-if="s.clientes.length && !porHacer && !cuentasProveedor.length && !mostrarGuia" class="hoja vacio">
    <h3>Todo al día</h3>
    <p>Cuando algo esté por vencer o alguien te deba, aparece aquí.</p>
  </section>
</template>
