<script setup>
import { ref, computed, watch, onUnmounted } from 'vue'
import { s, crear, armarMensaje, todasLasEtiquetas, todosLosOrigenes, editar, reemplazar, ir, avisar } from '../store'
import { avisosDeHoy, registrarAviso } from '../pendientes'
import { abrirChat } from '../wa'
import { hoy, telefonoBonito } from '../util'

const clave = ref('cambio')
const tipo = ref('todos')
const etiqueta = ref('')
const origen = ref('')
const forzar = ref(false)
const espera = ref(0)
let reloj = null

const plantilla = computed(() => s.plantillas.find((p) => p.clave === clave.value))
const texto = ref('')
watch(plantilla, (p) => (texto.value = p ? p.texto : ''), { immediate: true })
const opciones = computed(() => s.plantillas.filter((p) => !['vence', 'datos'].includes(p.clave)))
const etiquetas = computed(todasLasEtiquetas)
const origenes = computed(todosLosOrigenes)

const yaAvisado = (c) => s.avisos.some((a) => a.cliente_id === c.id && a.clave === clave.value)
const grupo = computed(() =>
  s.clientes
    .filter((c) => c.telefono)
    .filter((c) => tipo.value === 'todos' || c.tipo === tipo.value)
    .filter((c) => !etiqueta.value || (c.etiquetas || []).includes(etiqueta.value))
    .filter((c) => !origen.value || String(c.origen || '').includes(origen.value))
)
const pendientes = computed(() => grupo.value.filter((c) => !yaAvisado(c)))
const hechos = computed(() => grupo.value.length - pendientes.value.length)
const siguiente = computed(() => pendientes.value[0] || null)
const tope = computed(() => Number(s.ajustes.topeDiario) || 40)
const llegoAlTope = computed(() => avisosDeHoy.value >= tope.value && !forzar.value)
const vista = computed(() => (siguiente.value ? armarMensaje(texto.value, { cliente: siguiente.value }) : ''))
const sinNumeroNegocio = computed(() => clave.value === 'cambio' && !s.ajustes.numero)

function guardarTexto() {
  if (plantilla.value && plantilla.value.texto !== texto.value) {
    editar('plantillas', plantilla.value.id, { texto: texto.value })
    avisar('Plantilla guardada')
  }
}

function pausa() {
  // Un respiro variable entre chats para que el ritmo sea el de una persona.
  espera.value = 15 + Math.floor(Math.random() * 26)
  clearInterval(reloj)
  reloj = setInterval(() => {
    espera.value--
    if (espera.value <= 0) clearInterval(reloj)
  }, 1000)
}
onUnmounted(() => clearInterval(reloj))

async function abrirSiguiente() {
  const c = siguiente.value
  if (!c) return
  guardarTexto()
  if (await abrirChat(c.telefono, vista.value)) {
    registrarAviso({ clienteId: c.id, clave: clave.value })
    pausa()
  }
}
function saltar() {
  const c = siguiente.value
  if (c) crear('avisos', { cliente_id: c.id, clave: clave.value, venta_id: null, fecha: hoy(), omitido: true })
}
function reiniciar() {
  const ids = new Set(grupo.value.map((c) => c.id))
  reemplazar('avisos', s.avisos.filter((a) => !(a.clave === clave.value && ids.has(a.cliente_id))))
  avisar('Lista reiniciada para este grupo')
}
</script>

<template>
  <section class="columna">
    <h1>Envíos</h1>
    <p class="tenue">Escríbele a un grupo, uno por uno. Cartera abre cada chat con el mensaje listo y tú pulsas enviar.</p>
  </section>

  <section class="columna">
    <div class="chips">
      <button v-for="p in opciones" :key="p.id" class="chip" :class="{ activo: clave === p.clave }" @click="clave = p.clave">{{ p.nombre }}</button>
    </div>
    <label class="campo">
      <span>Mensaje</span>
      <textarea v-model="texto" rows="4" @blur="guardarTexto"></textarea>
      <small>Usa {nombre}, {negocio} y {numero}; se reemplazan por cada persona.</small>
    </label>
    <p v-if="sinNumeroNegocio" class="aviso-caja">
      Falta tu número nuevo para {numero}.
      <a href="#" @click.prevent="ir('ajustes')">Agrégalo en Ajustes</a>.
    </p>
  </section>

  <section class="columna">
    <h2>A quién</h2>
    <div class="segmentos">
      <button :class="{ activo: tipo === 'todos' }" @click="tipo = 'todos'">Todos</button>
      <button :class="{ activo: tipo === 'cliente' }" @click="tipo = 'cliente'">Clientes</button>
      <button :class="{ activo: tipo === 'distribuidor' }" @click="tipo = 'distribuidor'">Distribuidores</button>
    </div>
    <div class="chips">
      <button v-for="e in etiquetas" :key="e" class="chip" :class="{ activo: etiqueta === e }" @click="etiqueta = etiqueta === e ? '' : e">{{ e }}</button>
      <button v-for="o in origenes" :key="'o' + o" class="chip" :class="{ activo: origen === o }" @click="origen = origen === o ? '' : o">{{ o }}</button>
    </div>
  </section>

  <section class="hoja relleno columna">
    <div class="fila entre">
      <h3>{{ hechos }} de {{ grupo.length }} avisados</h3>
      <span class="tenue chico">Hoy llevas {{ avisosDeHoy }} de {{ tope }}</span>
    </div>
    <div class="barra-progreso"><div :style="{ width: (grupo.length ? (hechos / grupo.length) * 100 : 0) + '%' }"></div></div>

    <template v-if="siguiente">
      <div class="item" style="padding: 4px 0; min-height: 0">
        <div class="cuerpo">
          <div class="nombre">{{ siguiente.nombre }}</div>
          <div class="detalle">{{ telefonoBonito(siguiente.telefono) }}<template v-if="siguiente.origen">, de {{ siguiente.origen }}</template></div>
        </div>
      </div>
      <p class="chico" style="white-space: pre-wrap; background: #f1f8f4; border-radius: 10px; padding: 10px 12px">{{ vista }}</p>
      <div v-if="llegoAlTope" class="aviso-caja">
        Llegaste al tope de {{ tope }} chats nuevos hoy. Seguir mañana protege tu número.
        <a href="#" @click.prevent="forzar = true">Continuar igual</a>
      </div>
      <div class="fila">
        <button class="btn wa espacio" :disabled="llegoAlTope || espera > 0" @click="abrirSiguiente">
          {{ espera > 0 ? `Siguiente en ${espera} s` : 'Abrir chat' }}
        </button>
        <button class="btn" @click="saltar">Saltar</button>
      </div>
    </template>
    <div v-else-if="grupo.length" class="vacio">
      <h3>Listo, avisaste a todo este grupo</h3>
      <button class="btn chico" @click="reiniciar">Empezar de nuevo con este grupo</button>
    </div>
    <p v-else class="tenue">No hay clientes con número en este grupo.</p>
  </section>

  <p class="aviso-caja info">
    Para cuidar tu número: empieza con pocos chats al día, escribe a gente que ya te conoce y pide una respuesta corta. WhatsApp bloquea más por reportes y mensajes sin respuesta que por volumen.
  </p>
</template>
