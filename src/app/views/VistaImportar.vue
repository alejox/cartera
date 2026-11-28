<script setup>
import { ref, reactive, computed } from 'vue'
import { s, ir, importarClientes, avisar, todosLosOrigenes } from '../store'
import { leerContactos, enExtension } from '../wa'
import { leerCSV, leerArchivo, aCSV, descargar, copiar, hoy, listaDe, telefonoBonito } from '../../shared/util'
import Icono from '../components/Icono.vue'

// ---------- Desde WhatsApp Web ----------
const lineasPrevias = todosLosOrigenes().filter((o) => /^l[ií]nea \d+$/i.test(o)).length
const linea = ref('Línea ' + (lineasPrevias + 1))
const leyendo = ref(false)
const leido = ref(null)
const error = ref('')
const diag = ref(null)
const reglas = reactive({}) // etiqueta -> 'cliente' | 'distribuidor' | 'omitir'
const sinEtiqueta = ref('omitir')
const SIN = '__sin'

const mensajesError = {
  'sin-pestana': 'Abre web.whatsapp.com en esta ventana de Chrome e inicia sesión.',
  'sin-puente': 'Recarga la pestaña de WhatsApp Web y vuelve a intentar.',
  'sin-respuesta': 'WhatsApp Web todavía está cargando. Espera a que aparezcan tus chats y vuelve a intentar.',
  'no-se-pudo-leer': 'No pudimos leer los contactos de esta versión de WhatsApp Web.',
}

async function leer() {
  leyendo.value = true
  error.value = ''
  diag.value = null
  const r = await leerContactos()
  leyendo.value = false
  if (r.error) {
    error.value = mensajesError[r.error] || 'Algo falló al leer: ' + r.error
    diag.value = r.diag || null
    return
  }
  leido.value = r
  diag.value = r.diag
  for (const k of Object.keys(reglas)) delete reglas[k]
  for (const e of etiquetasLeidas.value) reglas[e.nombre] = /distrib|revend|mayor/i.test(e.nombre) ? 'distribuidor' : 'cliente'
  sinEtiqueta.value = etiquetasLeidas.value.length ? 'omitir' : 'cliente'
}

const etiquetasLeidas = computed(() => {
  if (!leido.value) return []
  const mapa = {}
  for (const c of leido.value.contactos) for (const e of c.etiquetas) mapa[e] = (mapa[e] || 0) + 1
  return Object.entries(mapa).map(([nombre, n]) => ({ nombre, n })).sort((a, b) => b.n - a.n)
})
const cuantosSinEtiqueta = computed(() => (leido.value ? leido.value.contactos.filter((c) => !c.etiquetas.length).length : 0))

// Qué pasa con cada contacto según las reglas elegidas.
function destino(c) {
  if (!c.etiquetas.length) return sinEtiqueta.value
  const decisiones = c.etiquetas.map((e) => reglas[e] || 'cliente').filter((d) => d !== 'omitir')
  if (!decisiones.length) return 'omitir'
  return decisiones.includes('distribuidor') ? 'distribuidor' : 'cliente'
}
const seleccion = computed(() => (leido.value ? leido.value.contactos.filter((c) => destino(c) !== 'omitir') : []))
const conNumero = computed(() => seleccion.value.filter((c) => c.telefono))
const resumen = computed(() => {
  const d = conNumero.value.filter((c) => destino(c) === 'distribuidor').length
  return { clientes: conNumero.value.length - d, distribuidores: d, sinNumero: seleccion.value.length - conNumero.value.length }
})
const comoFila = (c) => ({ nombre: c.nombre, telefono: c.telefono, etiquetas: c.etiquetas, tipo: destino(c), origen: linea.value.trim() })

function agregar() {
  const r = importarClientes(conNumero.value.map(comoFila))
  avisar(r.actualizados ? `${r.nuevos} nuevos y ${r.actualizados} actualizados` : `${r.nuevos} contactos agregados`)
  leido.value = null
  ir('clientes')
}
function descargarLeidos() {
  const filas = [['nombre', 'telefono', 'tipo', 'etiquetas', 'origen', 'guardado']]
  for (const c of seleccion.value) {
    const f = comoFila(c)
    filas.push([f.nombre, f.telefono, f.tipo, f.etiquetas.join('; '), f.origen, c.guardado ? 'sí' : 'no'])
  }
  descargar(`contactos-${(linea.value || 'whatsapp').replace(/\W+/g, '-')}-${hoy()}.csv`, aCSV(filas), 'text/csv')
}
async function copiarDiag() {
  avisar((await copiar(JSON.stringify(diag.value, null, 2))) ? 'Diagnóstico copiado' : 'No se pudo copiar')
}
const opcionesRegla = [
  ['omitir', 'No traer'],
  ['cliente', 'Cliente'],
  ['distribuidor', 'Distribuidor'],
]

// ---------- Desde CSV ----------
const csv = reactive({ nombre: '', filas: [], cabecera: [], col: { nombre: -1, apellido: -1, telefono: -1, etiquetas: -1, tipo: -1, origen: -1, notas: -1 }, origen: '', columnas: false })
const campos = [
  ['nombre', 'Nombre'],
  ['apellido', 'Apellido'],
  ['telefono', 'Teléfono'],
  ['etiquetas', 'Etiquetas'],
  ['tipo', 'Tipo'],
  ['origen', 'Origen'],
  ['notas', 'Notas'],
]
const pistas = {
  nombre: /^(nombre|name|first name|given name|contacto|cliente|nombre completo|display name)$/i,
  apellido: /^(apellido|last name|family name|apellidos)$/i,
  telefono: /tel|phone|cel|whats|n[uú]mero|m[oó]vil|movil/i,
  etiquetas: /etiq|label|grupo|group|categor/i,
  tipo: /^tipo$/i,
  origen: /origen|l[ií]nea|fuente|source/i,
  notas: /nota|note|coment|observ/i,
}

async function cargarCSV(ev) {
  const archivo = ev.target.files[0]
  if (!archivo) return
  const filas = leerCSV(await leerArchivo(archivo))
  ev.target.value = ''
  if (filas.length < 2) return avisar('El archivo no tiene filas')
  csv.nombre = archivo.name
  csv.cabecera = filas[0].map((x) => x.trim())
  csv.filas = filas.slice(1)
  for (const [k] of campos) csv.col[k] = csv.cabecera.findIndex((h) => pistas[k].test(h))
  if (csv.col.nombre < 0) csv.col.nombre = 0
  csv.columnas = csv.col.telefono < 0
}
const valor = (fila, k) => (csv.col[k] >= 0 ? String(fila[csv.col[k]] || '').trim() : '')
const filasCSV = computed(() =>
  csv.filas.map((f) => {
    const tipo = valor(f, 'tipo').toLowerCase()
    return {
      nombre: [valor(f, 'nombre'), valor(f, 'apellido')].filter(Boolean).join(' '),
      telefono: valor(f, 'telefono').split(/:::|\//)[0],
      etiquetas: listaDe(valor(f, 'etiquetas').replace(/:::/g, ',')).filter((e) => !/^\*/.test(e)),
      tipo: /distrib|mayor|revend/.test(tipo) ? 'distribuidor' : 'cliente',
      origen: valor(f, 'origen') || csv.origen.trim(),
      notas: valor(f, 'notas'),
    }
  })
)
function importarCSV() {
  const r = importarClientes(filasCSV.value)
  avisar(`${r.nuevos} nuevos, ${r.actualizados} actualizados${r.sinNumero ? `, ${r.sinNumero} sin número` : ''}`)
  csv.filas = []
  ir('clientes')
}
</script>

<template>
  <button class="btn plano chico volver" @click="ir('clientes')"><Icono n="atras" />Clientes</button>
  <section class="columna">
    <h1>Traer contactos</h1>
    <p class="tenue">Trae una línea a la vez. Si un número está en varias líneas, queda como un solo cliente.</p>
  </section>

  <section v-if="enExtension" class="hoja relleno columna">
    <template v-if="!leido">
      <h2>Desde este WhatsApp Web</h2>
      <p class="tenue chico">Leemos tus contactos y etiquetas de la sesión abierta. No leemos tus conversaciones ni enviamos nada.</p>
      <label class="campo">
        <span>¿Qué línea es esta?</span>
        <input v-model="linea" type="text" placeholder="Línea 1" />
        <small>Así sabrás de qué número venía cada cliente.</small>
      </label>
      <button class="btn primario" :disabled="leyendo" @click="leer">{{ leyendo ? 'Leyendo…' : 'Leer contactos' }}</button>
      <p v-if="error" class="aviso-caja">{{ error }}</p>
      <button v-if="error && diag" class="btn chico" style="align-self: flex-start" @click="copiarDiag">Copiar diagnóstico para soporte</button>
    </template>

    <template v-else>
      <div class="fila entre">
        <h2>{{ linea || 'Esta línea' }}</h2>
        <button class="btn plano chico" @click="leido = null">Cambiar</button>
      </div>
      <p class="tenue chico">Encontramos {{ leido.contactos.length.toLocaleString('es') }} contactos. Elige qué traer según su etiqueta de WhatsApp.</p>

      <div class="lista reglas">
        <div v-for="e in etiquetasLeidas" :key="e.nombre" class="item regla">
          <div class="cuerpo">
            <div class="nombre">{{ e.nombre }}</div>
            <div class="detalle">{{ e.n }} {{ e.n === 1 ? 'contacto' : 'contactos' }}</div>
          </div>
          <div class="segmentos mini" role="radiogroup" :aria-label="'Qué hacer con ' + e.nombre">
            <button v-for="[v, t] in opcionesRegla" :key="v" type="button" role="radio" :aria-checked="reglas[e.nombre] === v" :class="{ activo: reglas[e.nombre] === v }" @click="reglas[e.nombre] = v">{{ t }}</button>
          </div>
        </div>
        <div v-if="cuantosSinEtiqueta" class="item regla">
          <div class="cuerpo">
            <div class="nombre">Sin etiqueta</div>
            <div class="detalle">{{ cuantosSinEtiqueta.toLocaleString('es') }} contactos, muchos no son clientes</div>
          </div>
          <div class="segmentos mini" role="radiogroup" aria-label="Qué hacer con los contactos sin etiqueta">
            <button v-for="[v, t] in opcionesRegla" :key="v" type="button" role="radio" :aria-checked="sinEtiqueta === v" :class="{ activo: sinEtiqueta === v }" @click="sinEtiqueta = v">{{ t }}</button>
          </div>
        </div>
      </div>

      <div class="resumen-importar">
        <p v-if="conNumero.length">
          Vas a agregar <b>{{ resumen.clientes.toLocaleString('es') }}</b> {{ resumen.clientes === 1 ? 'cliente' : 'clientes' }}<template v-if="resumen.distribuidores">
            y <b>{{ resumen.distribuidores }}</b> {{ resumen.distribuidores === 1 ? 'distribuidor' : 'distribuidores' }}</template>.
        </p>
        <p v-else>Elige al menos una etiqueta para traer.</p>
        <p v-if="resumen.sinNumero" class="tenue chico">{{ resumen.sinNumero }} no se agregan porque WhatsApp no muestra su número.</p>
      </div>
      <div class="fila envuelve">
        <button class="btn primario" :disabled="!conNumero.length" @click="agregar">Agregar a Cartera</button>
        <button class="btn" :disabled="!seleccion.length" @click="descargarLeidos"><Icono n="exportar" />Descargar CSV</button>
      </div>
    </template>
  </section>

  <section class="hoja relleno columna">
    <h2>Desde un archivo</h2>
    <p class="tenue chico">Un CSV de Google Contactos, Excel u otra herramienta.</p>
    <label class="btn" style="align-self: flex-start">
      <Icono n="importar" />Elegir archivo
      <input type="file" accept=".csv,text/csv" class="oculto" @change="cargarCSV" />
    </label>
    <template v-if="csv.filas.length">
      <p><b>{{ csv.filas.length }}</b> filas en {{ csv.nombre }}</p>
      <div class="lista">
        <div v-for="(f, i) in filasCSV.slice(0, 3)" :key="i" class="item">
          <div class="cuerpo">
            <div class="nombre">{{ f.nombre || 'Sin nombre' }}</div>
            <div class="detalle">{{ f.telefono ? telefonoBonito(f.telefono.replace(/\D/g, '')) : 'Sin número' }}<template v-if="f.etiquetas.length">, {{ f.etiquetas.join(', ') }}</template></div>
          </div>
        </div>
      </div>
      <p v-if="csv.col.telefono < 0" class="aviso-caja">No encontramos la columna del teléfono. Elígela abajo.</p>
      <button v-if="!csv.columnas" class="btn plano chico" style="align-self: flex-start" @click="csv.columnas = true">¿Se ve mal? Ajustar columnas</button>
      <div v-if="csv.columnas" class="dos">
        <label v-for="[k, t] in campos" :key="k" class="campo">
          <span>{{ t }}</span>
          <select v-model="csv.col[k]">
            <option :value="-1">No usar</option>
            <option v-for="(h, i) in csv.cabecera" :key="i" :value="i">{{ h || 'Columna ' + (i + 1) }}</option>
          </select>
        </label>
      </div>
      <label class="campo"><span>¿De qué línea son?</span><input v-model="csv.origen" type="text" placeholder="Opcional" /></label>
      <button class="btn primario" :disabled="csv.col.telefono < 0" @click="importarCSV">Agregar {{ csv.filas.length }} contactos</button>
    </template>
  </section>
  <p v-if="!enExtension" class="tenue chico">Para leer tus etiquetas de WhatsApp, abre Cartera desde la extensión de Chrome al lado de WhatsApp Web.</p>
</template>
