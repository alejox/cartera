<script setup>
import { computed } from 'vue'
import { s, ir, abrir, m, editar, nombreProducto, avisar } from '../store'
import { vencimientos, cobros, recordatorios, cuentasProveedor, porHacer, escribir } from '../pendientes'
import { fechaLarga, hoy } from '../util'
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

  <section v-if="!s.clientes.length" class="hoja vacio columna">
    <h3>Aún no tienes clientes</h3>
    <p>Trae tus contactos y etiquetas de WhatsApp Web, o súbelos desde un CSV.</p>
    <button class="btn primario" @click="ir('importar')">Traer contactos</button>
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
    <header><h2>Prometiste</h2><span class="cuenta">{{ recordatorios.length }}</span></header>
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

  <section v-if="s.clientes.length && !porHacer && !cuentasProveedor.length" class="hoja vacio">
    <h3>Todo al día</h3>
    <p>Cuando algo esté por vencer o alguien te deba, aparece aquí.</p>
  </section>
</template>
