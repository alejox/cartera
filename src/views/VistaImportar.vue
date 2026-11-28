<script setup>
import { ref, reactive, computed } from 'vue'
import { s, ir, importarClientes, avisar } from '../store'
import { leerContactos, enExtension } from '../wa'
import { leerCSV, leerArchivo, aCSV, descargar, copiar, hoy, listaDe, telefonoBonito } from '../util'
import Icono from '../components/Icono.vue'

// ---------- Desde WhatsApp Web ----------
const linea = ref('')
const leyendo = ref(false)
const leido = ref(null)
const error = ref('')
const diag = ref(null)
const elegidas = ref([])
const distribuidoras = ref([])
const incluirSinEtiqueta = ref(true)

const mensajesError = {
  'sin-pestana': 'Abre web.whatsapp.com en esta ventana de Chrome e inicia sesión.',
  'sin-puente': 'Recarga la pestaña de WhatsApp Web (F5) y vuelve a intentar.',
  'sin-respuesta': 'WhatsApp Web no respondió. Espera a que carguen tus chats y vuelve a intentar.',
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
  const conteo = etiquetasLeidas.value.map((x) => x.nombre)
  elegidas.value = conteo
  distribuidoras.value = conteo.filter((e) => /distrib|mayor/i.test(e))
}

const etiquetasLeidas = computed(() => {
  if (!leido.value) return []
  const mapa = {}
  for (const c of leido.value.contactos) for (const e of c.etiquetas) mapa[e] = (mapa[e] || 0) + 1
  return Object.entries(mapa).map(([nombre, n]) => ({ nombre, n })).sort((a, b) => b.n - a.n)
})
const seleccion = computed(() => {
  if (!leido.value) return []
  return leido.value.contactos.filter((c) =>
    c.etiquetas.length ? c.etiquetas.some((e) => elegidas.value.includes(e)) : incluirSinEtiqueta.value
  )
})
const sinNumero = computed(() => seleccion.value.filter((c) => !c.telefono).length)
const alternar = (lista, e) => {
  const i = lista.value.indexOf(e)
  if (i < 0) lista.value.push(e)
  else lista.value.splice(i, 1)
}
const comoFila = (c) => ({
  nombre: c.nombre,
  telefono: c.telefono,
  etiquetas: c.etiquetas,
  tipo: c.etiquetas.some((e) => distribuidoras.value.includes(e)) ? 'distribuidor' : 'cliente',
  origen: linea.value.trim(),
})

function agregar() {
  const r = importarClientes(seleccion.value.map(comoFila))
  avisar(`${r.nuevos} nuevos, ${r.actualizados} ya estaban`)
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

// ---------- Desde CSV ----------
const csv = reactive({ nombre: '', filas: [], cabecera: [], col: { nombre: -1, apellido: -1, telefono: -1, etiquetas: -1, tipo: -1, origen: -1, notas: -1 }, origen: '' })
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
  if (filas.length < 2) return avisar('El archivo no tiene filas')
  csv.nombre = archivo.name
  csv.cabecera = filas[0].map((x) => x.trim())
  csv.filas = filas.slice(1)
  for (const [k] of campos) {
    const i = csv.cabecera.findIndex((h) => pistas[k].test(h))
    csv.col[k] = i
  }
  if (csv.col.nombre < 0) csv.col.nombre = 0
  ev.target.value = ''
}
const valor = (fila, k) => (csv.col[k] >= 0 ? String(fila[csv.col[k]] || '').trim() : '')
const filasCSV = computed(() =>
  csv.filas.map((f) => {
    const tipo = valor(f, 'tipo').toLowerCase()
    return {
      nombre: [valor(f, 'nombre'), valor(f, 'apellido')].filter(Boolean).join(' '),
      telefono: valor(f, 'telefono').split(/:::|\//)[0],
      etiquetas: listaDe(valor(f, 'etiquetas').replace(/:::/g, ',')).filter((e) => !/^\*/.test(e)),
      tipo: /distrib|mayor/.test(tipo) ? 'distribuidor' : 'cliente',
      origen: valor(f, 'origen') || csv.origen.trim(),
      notas: valor(f, 'notas'),
    }
  })
)
function importarCSV() {
  const r = importarClientes(filasCSV.value)
  avisar(`${r.nuevos} nuevos, ${r.actualizados} ya estaban${r.sinNumero ? `, ${r.sinNumero} sin número` : ''}`)
  csv.filas = []
  ir('clientes')
}
</script>

<template>
  <button class="btn plano chico" style="align-self: flex-start; margin: -6px 0 -10px -8px" @click="ir('clientes')"><Icono n="atras" />Clientes</button>
  <section class="columna">
    <h1>Traer contactos</h1>
    <p class="tenue">Si tienes varias líneas, trae una a la vez y ponle nombre. Los números repetidos se unen en un solo cliente.</p>
  </section>

  <section class="hoja relleno columna">
    <h2>Desde WhatsApp Web</h2>
    <template v-if="enExtension">
      <p class="tenue chico">Lee tus chats, contactos y etiquetas de la sesión abierta. No envía nada ni lee tus conversaciones.</p>
      <label class="campo">
        <span>Nombre de esta línea</span>
        <input v-model="linea" type="text" placeholder="Ej.: Línea 1" />
      </label>
      <button class="btn primario" :disabled="leyendo" @click="leer">{{ leyendo ? 'Leyendo…' : 'Leer contactos' }}</button>
      <p v-if="error" class="aviso-caja">{{ error }}</p>
      <button v-if="error && diag" class="btn chico" @click="copiarDiag">Copiar diagnóstico</button>

      <template v-if="leido">
        <p><b>{{ leido.contactos.length }}</b> contactos encontrados<template v-if="etiquetasLeidas.length">, con {{ etiquetasLeidas.length }} etiquetas</template>.</p>
        <div v-if="etiquetasLeidas.length" class="campo">
          <span>Etiquetas a traer</span>
          <div class="chips">
            <button v-for="e in etiquetasLeidas" :key="e.nombre" class="chip" :class="{ activo: elegidas.includes(e.nombre) }" @click="alternar(elegidas, e.nombre)">{{ e.nombre }} ({{ e.n }})</button>
          </div>
          <label class="fila chico"><input v-model="incluirSinEtiqueta" type="checkbox" /> Incluir contactos sin etiqueta</label>
        </div>
        <div v-if="etiquetasLeidas.length" class="campo">
          <span>Estas etiquetas son distribuidores</span>
          <div class="chips">
            <button v-for="e in etiquetasLeidas" :key="'d' + e.nombre" class="chip" :class="{ activo: distribuidoras.includes(e.nombre) }" @click="alternar(distribuidoras, e.nombre)">{{ e.nombre }}</button>
          </div>
        </div>
        <p v-if="sinNumero" class="aviso-caja">{{ sinNumero }} contactos no muestran su número (WhatsApp los oculta en algunos chats). Se descargan en el CSV pero no se agregan.</p>
        <div class="fila envuelve">
          <button class="btn primario" :disabled="!seleccion.length" @click="agregar">Agregar {{ seleccion.length - sinNumero }} a Cartera</button>
          <button class="btn" :disabled="!seleccion.length" @click="descargarLeidos"><Icono n="exportar" />Descargar CSV</button>
        </div>
      </template>
    </template>
    <p v-else class="tenue">Instala la extensión de Cartera en Chrome y ábrela al lado de WhatsApp Web para leer tus contactos con sus etiquetas.</p>
  </section>

  <section class="hoja relleno columna">
    <h2>Desde un archivo CSV</h2>
    <p class="tenue chico">Sirve el que descargas de Google Contactos, de Excel o de otra herramienta.</p>
    <label class="btn" style="align-self: flex-start">
      <Icono n="importar" />Elegir archivo
      <input type="file" accept=".csv,text/csv" class="oculto" @change="cargarCSV" />
    </label>
    <template v-if="csv.filas.length">
      <p><b>{{ csv.filas.length }}</b> filas en {{ csv.nombre }}</p>
      <div class="dos">
        <label v-for="[k, t] in campos" :key="k" class="campo">
          <span>{{ t }}</span>
          <select v-model="csv.col[k]">
            <option :value="-1">No usar</option>
            <option v-for="(h, i) in csv.cabecera" :key="i" :value="i">{{ h || 'Columna ' + (i + 1) }}</option>
          </select>
        </label>
      </div>
      <label class="campo"><span>Origen para todas</span><input v-model="csv.origen" type="text" placeholder="Ej.: Línea 2" /></label>
      <div class="lista">
        <div v-for="(f, i) in filasCSV.slice(0, 3)" :key="i" class="item">
          <div class="cuerpo">
            <div class="nombre">{{ f.nombre || 'Sin nombre' }}</div>
            <div class="detalle">{{ f.telefono ? telefonoBonito(f.telefono.replace(/\D/g, '')) : 'Sin número' }}<template v-if="f.etiquetas.length">, {{ f.etiquetas.join(', ') }}</template></div>
          </div>
        </div>
      </div>
      <button class="btn primario" @click="importarCSV">Importar {{ csv.filas.length }} contactos</button>
    </template>
  </section>
</template>
