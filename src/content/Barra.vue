<script setup>
import { computed, onMounted, onUnmounted, ref, nextTick } from 'vue'
import { e, avisar, abrirPanel } from './estado'
import { panel, cerrarPanel } from './panel'
import { MODULOS, TODOS } from './comandos'
import { pedirPagina } from './pagina'
import icono from './icono.svg?raw'
import { t, idioma, IDIOMAS, cambiarIdioma } from '../shared/i18n'
import { pedir } from '../shared/licencia'
import { SOPORTE } from '../shared/config'

// ---------- Licencia ----------
const pastilla = computed(() => {
  const l = e.licencia
  if (l.estado === 'esperando') return { texto: t('lic.esperando'), clase: 'neutra' }
  if (l.estado === 'prueba') return { texto: l.dias <= 1 ? t('lic.prueba1') : t('lic.prueba', { n: l.dias }), clase: l.dias <= 2 ? 'alerta' : 'prueba' }
  if (l.estado === 'activa') return { texto: l.planNombre || l.plan, clase: 'ok' }
  if (l.estado === 'sin_conexion' || l.estado === 'sin_verificar') return { texto: t('lic.sinConexion'), clase: 'alerta' }
  return { texto: t('lic.vencida'), clase: 'alerta' }
})
const tituloBloqueo = computed(
  () =>
    ({
      sin_conexion: t('lic.bloqueo.sinConexion'),
      sin_verificar: t('lic.bloqueo.sinConexion'),
      vencida: t('lic.bloqueo.vencida'),
      limite_dispositivos: t('lic.bloqueo.limite'),
      otro_numero: t('lic.bloqueo.otroNumero'),
    })[e.licencia.estado] || t('lic.bloqueo.titulo')
)
const moduloActivo = ref('')
const libres = ['licencia', 'ajustes', 'respaldo', 'exportar']

// ---------- Pestañas: filtran la lista real de chats de WhatsApp ----------
const modo = ref('pestanas') // pestanas | etiquetas | ninguno
const selector = ref(false)
const activa = ref('all')
const datosChats = ref(null)
const DIA = 86400000
const telefonosDe = (fn) => ((e.indice && e.indice.clientes) || []).filter(fn).map((c) => c.telefono).filter(Boolean)
const pestanas = computed(() => {
  const c = (datosChats.value && datosChats.value.conteos) || {}
  const aviso = (e.indice && e.indice.diasAviso) || 3
  const limite = new Date(Date.now() + aviso * DIA).toISOString().slice(0, 10)
  const vencen = telefonosDe((x) => x.vence && x.vence <= limite)
  const deben = telefonosDe((x) => x.saldo > 0)
  const dist = telefonosDe((x) => x.tipo === 'distribuidor')
  return [
    { id: 'all', n: c.all, f: { tipo: 'all' } },
    { id: 'unread', n: c.unread, f: { tipo: 'unread' } },
    { id: 'non_contact', n: c.non_contact, f: { tipo: 'non_contact' } },
    { id: 'personal', n: c.personal, f: { tipo: 'personal' } },
    { id: 'group', n: c.group, f: { tipo: 'group' } },
    { id: 'favorites', f: { tipo: 'favorites' } },
    { id: 'vencen', n: vencen.length, f: { telefonos: vencen }, cartera: true },
    { id: 'deben', n: deben.length, f: { telefonos: deben }, cartera: true },
    { id: 'distribuidores', n: dist.length, f: { telefonos: dist }, cartera: true },
  ]
})
const etiquetasWa = computed(() => (datosChats.value && datosChats.value.etiquetas) || [])
async function recontar() {
  const r = await pedirPagina('conteos')
  if (!r.error) datosChats.value = r
}
async function elegirPestana(id, f) {
  activa.value = id
  if (panel.abierto) cerrarPanel()
  const r = await pedirPagina('filtrar', f)
  if (r.error) avisar(r.error === 'wpp-no-listo' ? t('lic.esperando') : r.error)
}
function cambiarModo(m) {
  modo.value = m
  selector.value = false
  elegirPestana('all', { tipo: 'all' })
}
// Mientras WhatsApp carga se intenta cada 3 s; luego, cada 30 s.
onMounted(() => {
  const ciclo = async () => {
    await recontar()
    setTimeout(ciclo, datosChats.value ? 30000 : 3000)
  }
  ciclo()
})

// ---------- Ejecutar un comando ----------
function ejecutar(c) {
  moduloActivo.value = c.id
  e.menu = ''
  e.paleta = false
  if (!e.licencia.permitido && !libres.includes(c.id)) return (e.ventana = 'bloqueo')
  if (c.fase) return abrirPanel({ tipo: 'ir', vista: 'modulo', modulo: c.id, fase: c.fase })
  if (c.vista) return abrirPanel({ tipo: 'ir', vista: c.vista })
  if (c.accion) return abrirPanel({ tipo: c.accion })
  if (c.herramienta === 'desenfoque') return alternarDesenfoque()
  if (c.herramienta) e.ventana = c.herramienta
}
function alternarDesenfoque() {
  e.desenfoque = !e.desenfoque
  document.documentElement.classList.toggle('cartera-desenfoque', e.desenfoque)
  chrome.storage.local.set({ 'cartera:desenfoque': e.desenfoque })
}

// ---------- Paleta Ctrl+K ----------
const q = ref('')
const elegido = ref(0)
const entrada = ref(null)
const resultados = computed(() => {
  const texto = q.value.trim().toLowerCase()
  const comandos = TODOS.filter((c) => !texto || t('cmd.' + c.id).toLowerCase().includes(texto)).map((c) => ({ tipo: 'cmd', c }))
  const clientes =
    texto.length >= 2 && e.indice
      ? (e.indice.clientes || [])
          .filter((c) => (c.nombre || '').toLowerCase().includes(texto) || (texto.replace(/\D/g, '').length >= 3 && (c.telefono || '').includes(texto.replace(/\D/g, ''))))
          .slice(0, 6)
          .map((c) => ({ tipo: 'cliente', c }))
      : []
  return [...clientes, ...comandos].slice(0, 12)
})
function abrirPaleta() {
  e.menu = ''
  e.perfil = false
  e.paleta = true
  q.value = ''
  elegido.value = 0
  nextTick(() => entrada.value && entrada.value.focus())
}
function elegir(r) {
  if (!r) return
  if (r.tipo === 'cliente') {
    e.paleta = false
    if (!e.licencia.permitido) return (e.ventana = 'bloqueo')
    return abrirPanel({ tipo: 'ficha', clienteId: r.c.id })
  }
  ejecutar(r.c)
}
function teclaPaleta(ev) {
  if (ev.key === 'ArrowDown') {
    elegido.value = Math.min(elegido.value + 1, resultados.value.length - 1)
    ev.preventDefault()
  } else if (ev.key === 'ArrowUp') {
    elegido.value = Math.max(elegido.value - 1, 0)
    ev.preventDefault()
  } else if (ev.key === 'Enter') elegir(resultados.value[elegido.value])
}

function teclaGlobal(ev) {
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
    ev.preventDefault()
    ev.stopPropagation()
    e.paleta ? (e.paleta = false) : abrirPaleta()
  } else if (ev.key === 'Escape' && (e.paleta || e.menu || e.perfil || e.ventana)) {
    e.paleta = false
    e.menu = ''
    e.perfil = false
    if (e.ventana !== 'bloqueo') e.ventana = null
  }
}
function fuera(ev) {
  if (!ev.composedPath().some((n) => n.classList && (n.classList.contains('menu') || n.classList.contains('desplegable')))) {
    e.menu = ''
    e.perfil = false
    selector.value = false
  }
}
onMounted(() => {
  window.addEventListener('keydown', teclaGlobal, true)
  window.addEventListener('mousedown', fuera, true)
})
onUnmounted(() => {
  window.removeEventListener('keydown', teclaGlobal, true)
  window.removeEventListener('mousedown', fuera, true)
})

// ---------- Licencia: insertar y administrar ----------
const clave = ref('')
const ocupado = ref(false)
const errorLic = ref('')
const lista = ref(null)
const mensajesError = (r) => {
  if (r.error === 'red') return t('lic.err.red')
  if (r.error === 'sin_numero') return t('lic.err.sin_numero')
  const k = 'lic.err.' + (r.estado || r.error)
  const texto = t(k, { n: r.maximo || 4 })
  return texto === k ? String(r.estado || r.error) : texto
}
async function activar() {
  if (!clave.value.trim()) return
  ocupado.value = true
  errorLic.value = ''
  const r = await pedir('activar', { clave: clave.value.trim() })
  ocupado.value = false
  if (r.estado === 'activa') {
    avisar(t('lic.ok'))
    e.ventana = null
    clave.value = ''
  } else errorLic.value = mensajesError(r)
}
async function verDispositivos(desvincular) {
  if (!clave.value.trim()) return
  ocupado.value = true
  errorLic.value = ''
  const r = desvincular ? await pedir('desvincular', { clave: clave.value.trim(), id: desvincular }) : await pedir('dispositivos', { clave: clave.value.trim() })
  ocupado.value = false
  if (r.dispositivos) lista.value = r
  else errorLic.value = mensajesError(r)
}

// ---------- Enlace wa.me ----------
const enlace = ref({ numero: '', texto: '' })
const urlEnlace = computed(() => {
  const n = enlace.value.numero.replace(/\D/g, '')
  return n ? `https://wa.me/${n}${enlace.value.texto ? '?text=' + encodeURIComponent(enlace.value.texto) : ''}` : ''
})
async function copiarEnlace() {
  try {
    await navigator.clipboard.writeText(urlEnlace.value)
    avisar('Enlace copiado')
  } catch (err) {
    avisar('No se pudo copiar')
  }
}

// Planes y precios vienen de la base de datos.
const planes = ref([])
pedir('planes').then((r) => (planes.value = Array.isArray(r) ? r.filter((p) => p.id !== 'prueba') : []))

const fechaCorta = (s) => (s ? new Date(s).toLocaleDateString(idioma.value, { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const bannerPrueba = computed(() => e.licencia.estado === 'prueba' && e.licencia.dias <= 3 && !e.bannerOculto)
</script>

<template>
  <div class="barra" role="toolbar" aria-label="TolkToc">
    <button class="logo" :class="{ activa: panel.abierto }" :title="t('abrirPanel')" @click="panel.abierto ? cerrarPanel() : abrirPanel({ tipo: 'ir', vista: 'hoy' })" v-html="icono"></button>
    <div class="menu">
      <button class="selector" :aria-expanded="selector" :title="t('tabs.modo')" @click="selector = !selector; e.perfil = false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="modo === 'etiquetas' ? 'M3 12V4h8l10 10-8 8L3 12Zm5-4h.01' : modo === 'ninguno' ? 'M4 4l16 16M4 6h16M7 12h10M10 18h4' : 'M4 6h16M7 12h10M10 18h4'" /></svg>
        <svg class="flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <div v-if="selector" class="desplegable" role="menu">
        <button v-for="m in ['pestanas', 'etiquetas', 'ninguno']" :key="m" role="menuitemradio" :aria-checked="modo === m" class="opcion" @click="cambiarModo(m)">
          <span>{{ t('tabs.modo.' + m) }}</span><small v-if="modo === m">✓</small>
        </button>
      </div>
    </div>
    <div v-if="modo !== 'ninguno'" class="filtros" role="tablist">
      <template v-if="modo === 'pestanas'">
        <button v-for="p in pestanas" :key="p.id" role="tab" :aria-selected="activa === p.id" class="filtro" :class="{ activo: activa === p.id, cartera: p.cartera }" @click="elegirPestana(p.id, p.f)">
          {{ t('tabs.' + p.id) }}<span v-if="p.n != null" class="n">{{ p.n }}</span>
        </button>
      </template>
      <template v-else>
        <button role="tab" :aria-selected="activa === 'all'" class="filtro" :class="{ activo: activa === 'all' }" @click="elegirPestana('all', { tipo: 'all' })">{{ t('tabs.all') }}</button>
        <button v-for="et in etiquetasWa" :key="et.id" role="tab" :aria-selected="activa === 'l' + et.id" class="filtro" :class="{ activo: activa === 'l' + et.id }" @click="elegirPestana('l' + et.id, { tipo: 'labels', ids: [et.id] })">
          <i v-if="et.color" class="punto" :style="{ background: et.color }"></i>{{ et.nombre }}<span class="n">{{ et.n }}</span>
        </button>
      </template>
    </div>
    <span class="espacio"></span>
    <div v-if="bannerPrueba" class="banner">
      {{ e.licencia.dias <= 1 ? t('lic.banner1') : t('lic.banner', { n: e.licencia.dias }) }}
      <button class="enlace" @click="e.ventana = 'licencia'">{{ t('lic.mejorar') }}</button>
      <button class="x" :aria-label="t('ocultar')" @click="e.bannerOculto = true">×</button>
    </div>
    <button class="pastilla" :class="pastilla.clase" @click="e.ventana = e.licencia.permitido ? 'licencia' : 'bloqueo'">{{ pastilla.texto }}</button>

    <div class="modulos" role="toolbar">
      <button v-for="m in MODULOS" :key="m.id" class="icono" :class="{ activo: panel.abierto && moduloActivo === m.id }" :title="t('cmd.' + m.id) + (m.fase ? ' (' + t('proximamente').toLowerCase() + ')' : '')" :aria-label="t('cmd.' + m.id)" @click="ejecutar(m)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="m.icono" /></svg>
      </button>
    </div>
    <button class="icono" :title="t('buscarComando') + ' (Ctrl K)'" :aria-label="t('buscarComando')" @click="abrirPaleta">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 3-4.3-4.3" /></svg>
    </button>

    <div class="menu">
      <button class="avatar" :aria-expanded="e.perfil" :aria-label="t('perfil.cuenta')" @click="e.perfil = !e.perfil; e.menu = ''">
        {{ (e.cuenta && e.cuenta.nombre ? e.cuenta.nombre : 'C').trim().charAt(0).toUpperCase() }}
      </button>
      <div v-if="e.perfil" class="desplegable derecha perfil" role="menu">
        <div class="cabeza">
          <b>{{ e.cuenta?.nombre || t('perfil.cuenta') }}</b>
          <span>{{ e.cuenta?.numero ? '+' + e.cuenta.numero : t('lic.esperando') }}</span>
          <span class="estado" :class="pastilla.clase">{{ pastilla.texto }}<template v-if="e.licencia.estado === 'activa'">, {{ fechaCorta(e.licencia.vence) }}</template></span>
        </div>
        <button class="opcion" @click="e.perfil = false; e.ventana = 'licencia'">{{ t('perfil.insertar') }}</button>
        <button class="opcion" @click="e.perfil = false; e.ventana = 'administrar'; lista = null">{{ t('perfil.administrar') }}</button>
        <button class="opcion" @click="e.perfil = false; abrirPanel({ tipo: 'ir', vista: 'ajustes' })">{{ t('perfil.ajustes') }}</button>
        <div class="idiomas">
          <span>{{ t('perfil.idioma') }}</span>
          <button v-for="[v, n] in IDIOMAS" :key="v" :class="{ activo: idioma === v }" @click="cambiarIdioma(v)">{{ n }}</button>
        </div>
        <a class="opcion" :href="'mailto:' + SOPORTE.correo">{{ t('perfil.contacto') }}<small>{{ SOPORTE.correo }}</small></a>
      </div>
    </div>
  </div>

  <!-- Paleta Ctrl+K -->
  <div v-if="e.paleta" class="velo" @mousedown.self="e.paleta = false">
    <div class="paleta" role="dialog" aria-modal="true" :aria-label="t('buscarComando')">
      <input ref="entrada" v-model="q" :placeholder="t('buscarComando')" @input="elegido = 0" @keydown="teclaPaleta" />
      <div class="resultados" role="listbox">
        <button v-for="(r, i) in resultados" :key="r.tipo + (r.c.id || i)" role="option" :aria-selected="i === elegido" class="resultado" :class="{ elegido: i === elegido }" @mouseenter="elegido = i" @click="elegir(r)">
          <template v-if="r.tipo === 'cliente'">
            <span>{{ r.c.nombre }}</span><small>{{ t('clientes') }}</small>
          </template>
          <template v-else>
            <span>{{ t('cmd.' + r.c.id) }}</span><small>{{ r.c.fase ? t('proximamente') : t('acciones') }}</small>
          </template>
        </button>
        <p v-if="!resultados.length" class="vacio">{{ t('sinResultados', { q }) }}</p>
      </div>
    </div>
  </div>

  <!-- Ventanas -->
  <div v-if="e.ventana" class="velo" @mousedown.self="e.ventana !== 'bloqueo' && (e.ventana = null)">
    <div class="ventana" role="dialog" aria-modal="true">
      <template v-if="e.ventana === 'licencia' || e.ventana === 'bloqueo'">
        <h2>{{ e.ventana === 'bloqueo' ? tituloBloqueo : t('perfil.insertar') }}</h2>
        <p v-if="e.ventana === 'bloqueo'" class="tenue">{{ ['sin_conexion', 'sin_verificar'].includes(e.licencia.estado) ? t('lic.bloqueo.sinConexionTexto') : t('lic.bloqueo.texto') }}</p>
        <p v-else-if="e.licencia.estado === 'activa'" class="tenue">{{ t('lic.activa', { plan: e.licencia.planNombre || e.licencia.plan, fecha: fechaCorta(e.licencia.vence) }) }}</p>
        <label class="campo">
          <span>{{ t('lic.clave') }}</span>
          <input v-model="clave" placeholder="CART-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false" @keydown.enter="activar" />
        </label>
        <p v-if="errorLic" class="error" role="alert">{{ errorLic }}</p>
        <div v-if="planes.length" class="planes">
          <div v-for="p in planes" :key="p.id">
            <b>{{ p.nombre }}</b>
            <span>{{ t(p.intervalo === 'año' ? 'lic.porAnio' : 'lic.porMes', { precio: 'USD ' + Number(p.precio_usd) }) }}</span>
          </div>
        </div>
        <p class="tenue chico">{{ t('lic.comprar') }} <a :href="'mailto:' + SOPORTE.correo">{{ SOPORTE.correo }}</a></p>
        <footer>
          <button v-if="e.ventana === 'bloqueo'" class="btn" @click="abrirPanel({ tipo: 'ir', vista: 'ajustes' })">{{ t('cmd.respaldo') }}</button>
          <button v-else class="btn" @click="e.ventana = null">{{ t('cancelar') }}</button>
          <button class="btn primario" :disabled="ocupado || !clave.trim()" @click="activar">{{ ocupado ? t('lic.activando') : t('lic.activar') }}</button>
        </footer>
      </template>

      <template v-else-if="e.ventana === 'administrar'">
        <h2>{{ t('perfil.administrar') }}</h2>
        <label class="campo">
          <span>{{ t('lic.clave') }}</span>
          <input v-model="clave" placeholder="CART-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false" @keydown.enter="verDispositivos()" />
        </label>
        <p v-if="errorLic" class="error" role="alert">{{ errorLic }}</p>
        <div v-if="lista" class="lista">
          <p class="tenue chico">{{ t('lic.dispositivos') }}: {{ lista.dispositivos.length }} / {{ lista.maximo }}</p>
          <div v-for="d in lista.dispositivos" :key="d.id" class="fila">
            <div>
              <b>{{ d.nombre }}</b><small v-if="d.este"> ({{ t('lic.este') }})</small>
              <span class="tenue chico">{{ fechaCorta(d.visto) }}</span>
            </div>
            <button class="btn chico" :disabled="ocupado" @click="verDispositivos(d.id)">{{ t('lic.desvincular') }}</button>
          </div>
        </div>
        <footer>
          <button class="btn" @click="e.ventana = null">{{ t('cerrar') }}</button>
          <button class="btn primario" :disabled="ocupado || !clave.trim()" @click="verDispositivos()">{{ t('lic.buscar') }}</button>
        </footer>
      </template>

      <template v-else-if="e.ventana === 'enlace'">
        <h2>{{ t('cmd.enlace') }}</h2>
        <label class="campo"><span>Número con indicativo</span><input v-model="enlace.numero" inputmode="tel" placeholder="57 300 123 4567" /></label>
        <label class="campo"><span>Mensaje (opcional)</span><textarea v-model="enlace.texto" rows="3"></textarea></label>
        <code v-if="urlEnlace" class="url">{{ urlEnlace }}</code>
        <footer>
          <button class="btn" @click="e.ventana = null">{{ t('cerrar') }}</button>
          <button class="btn primario" :disabled="!urlEnlace" @click="copiarEnlace">Copiar enlace</button>
        </footer>
      </template>
    </div>
  </div>

  <div v-if="e.aviso" class="aviso" role="status">{{ e.aviso }}</div>
</template>
