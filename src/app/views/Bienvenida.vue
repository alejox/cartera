<script setup>
import logo from '../assets/logo.svg'
import { reactive } from 'vue'
import { s, guardarAjustes, cargarEjemplo, ir } from '../store'
import { cargarDemo } from '../demo'

const f = reactive({ negocio: '', numero: '', tipo: 'suscripciones', moneda: 'COP', prefijo: '57' })
const tipos = [
  { v: 'suscripciones', t: 'Suscripciones y cuentas', d: 'Planes que vencen y se renuevan' },
  { v: 'productos', t: 'Productos', d: 'Ropa, alimentos, accesorios con inventario' },
  { v: 'servicios', t: 'Servicios', d: 'Citas, asesorías, trabajos puntuales' },
  { v: 'mixto', t: 'Un poco de todo', d: 'Cargamos un ejemplo de cada uno' },
]
const monedas = [
  ['COP', '57', 'Colombia'],
  ['MXN', '52', 'México'],
  ['PEN', '51', 'Perú'],
  ['CLP', '56', 'Chile'],
  ['ARS', '54', 'Argentina'],
  ['USD', '593', 'Ecuador'],
  ['USD', '1', 'Estados Unidos'],
  ['EUR', '34', 'España'],
]

function pais(ev) {
  const [moneda, prefijo] = ev.target.value.split('|')
  Object.assign(f, { moneda, prefijo })
}
function empezar() {
  if (!f.negocio.trim()) return avisar('Escribe el nombre de tu negocio')
  guardarAjustes({ listo: true, negocio: f.negocio.trim(), numero: f.numero.trim(), moneda: f.moneda, prefijo: f.prefijo })
  cargarEjemplo(f.tipo)
  ir('importar')
}
function demo() {
  cargarDemo()
  ir('hoy')
}
</script>

<template>
  <div class="bienvenida">
    <img class="marca" :src="logo" alt="TolkToc" />
    <div class="columna">
      <h1>Tus clientes, ventas y cobros, al lado del chat.</h1>
      <p class="tenue">Cada mañana te dice a quién escribirle: lo que vence, lo que te deben y lo que prometiste.</p>
    </div>
    <form class="columna" @submit.prevent="empezar">
      <label class="campo"><span>Nombre del negocio</span><input v-model="f.negocio" type="text" /></label>
      <label class="campo">
        <span>Tu número de WhatsApp</span>
        <input v-model="f.numero" type="tel" placeholder="Opcional" />
        <small>Lo usamos en los mensajes, por ejemplo para avisar un cambio de número.</small>
      </label>
      <label class="campo">
        <span>País</span>
        <select @change="pais">
          <option v-for="[mon, pre, nombre] in monedas" :key="nombre" :value="mon + '|' + pre" :selected="pre === f.prefijo">{{ nombre }} (+{{ pre }}, {{ mon }})</option>
        </select>
      </label>
      <div class="campo">
        <span>Qué vendes</span>
        <div class="opciones">
          <button v-for="t in tipos" :key="t.v" type="button" class="opcion" :class="{ activa: f.tipo === t.v }" @click="f.tipo = t.v">
            <b>{{ t.t }}</b><span>{{ t.d }}</span>
          </button>
        </div>
      </div>
      <button class="btn primario ancho">Empezar</button>
      <button v-if="s.nube" type="button" class="btn plano ancho" @click="ir('entrar')">Ya tengo cuenta: traer mis datos</button>
      <button v-else type="button" class="btn plano ancho" @click="demo">Probar con datos de ejemplo</button>
    </form>
    <p class="tenue chico">Tus datos se guardan en este navegador; si creas una cuenta, también en la nube. TolkToc es independiente y no está afiliada a WhatsApp.</p>
  </div>
</template>
