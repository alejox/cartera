<script setup>
import { reactive } from 'vue'
import { s, guardarAjustes, editar, crear, borrar, respaldo, restaurar, borrarTodo, preguntar, avisar, ir, cerrarSesion } from '../store'
import { descargar, leerArchivo, hoy, copiar } from '../util'
import { enExtension, abrirEnPestana } from '../wa'
import Icono from '../components/Icono.vue'

const f = reactive({
  negocio: s.ajustes.negocio,
  numero: s.ajustes.numero,
  moneda: s.ajustes.moneda,
  prefijo: s.ajustes.prefijo,
  diasAviso: s.ajustes.diasAviso,
  topeDiario: s.ajustes.topeDiario,
})
function guardar() {
  guardarAjustes({ ...f, diasAviso: Number(f.diasAviso) || 3, topeDiario: Number(f.topeDiario) || 40, prefijo: String(f.prefijo).replace(/\D/g, '') })
  avisar('Ajustes guardados')
}
function nuevaPlantilla() {
  crear('plantillas', { clave: 'p' + Date.now().toString(36), nombre: 'Nueva plantilla', texto: 'Hola {nombre}, ' })
}
function exportar() {
  const json = respaldo()
  descargar(`cartera-respaldo-${hoy()}.json`, json, 'application/json')
}
async function copiarRespaldo() {
  avisar((await copiar(respaldo())) ? 'Respaldo copiado' : 'No se pudo copiar')
}
async function importar(ev) {
  const archivo = ev.target.files[0]
  if (!archivo) return
  const texto = await leerArchivo(archivo)
  ev.target.value = ''
  preguntar('¿Reemplazar todos tus datos actuales por los del respaldo?', 'Restaurar', () => {
    try {
      restaurar(texto)
      avisar('Respaldo restaurado')
    } catch (e) {
      avisar(e.message)
    }
  })
}
function reiniciar() {
  preguntar('¿Borrar todos los clientes, ventas, pagos y ajustes de este navegador? Descarga un respaldo antes.', 'Borrar todo', async () => {
    await borrarTodo()
    avisar('Datos borrados')
  })
}
</script>

<template>
  <h1>Ajustes</h1>

  <form class="hoja relleno columna" @submit.prevent="guardar">
    <h2>Tu negocio</h2>
    <label class="campo"><span>Nombre</span><input v-model="f.negocio" type="text" /></label>
    <label class="campo">
      <span>Tu número de WhatsApp</span>
      <input v-model="f.numero" type="tel" />
      <small>Se usa en {numero}, por ejemplo al avisar el cambio de línea.</small>
    </label>
    <div class="dos">
      <label class="campo"><span>Moneda</span>
        <select v-model="f.moneda">
          <option v-for="x in ['COP', 'MXN', 'PEN', 'CLP', 'ARS', 'USD', 'EUR']" :key="x">{{ x }}</option>
        </select>
      </label>
      <label class="campo"><span>Indicativo del país</span><input v-model="f.prefijo" type="text" inputmode="numeric" /></label>
      <label class="campo"><span>Avisarme con (días)</span><input v-model="f.diasAviso" type="number" min="0" /></label>
      <label class="campo"><span>Chats nuevos por día</span><input v-model="f.topeDiario" type="number" min="1" /></label>
    </div>
    <button class="btn primario" style="align-self: flex-start">Guardar ajustes</button>
  </form>

  <section class="hoja relleno columna">
    <h2>Apariencia</h2>
    <div class="segmentos" role="radiogroup" aria-label="Tema">
      <button v-for="[v, t] in [['auto', 'Como el sistema'], ['claro', 'Claro'], ['oscuro', 'Oscuro']]" :key="v" type="button" role="radio" :aria-checked="(s.ajustes.tema || 'auto') === v" :class="{ activo: (s.ajustes.tema || 'auto') === v }" @click="guardarAjustes({ tema: v })">{{ t }}</button>
    </div>
  </section>

  <section class="hoja relleno columna">
    <h2>Dentro de WhatsApp Web</h2>
    <label class="fila">
      <input type="checkbox" :checked="s.ajustes.integracion !== false" @change="guardarAjustes({ integracion: $event.target.checked })" />
      <span>Mostrar etiquetas, vencimientos y saldos en la lista de chats, filtros arriba y una franja con acciones en el chat abierto</span>
    </label>
  </section>

  <section class="seccion">
    <header><h2>Plantillas</h2><button class="btn chico" @click="nuevaPlantilla"><Icono n="mas" />Nueva</button></header>
    <p class="tenue chico">Puedes usar {nombre}, {producto}, {vence}, {saldo}, {datos}, {negocio} y {numero}.</p>
    <div v-for="p in s.plantillas" :key="p.id" class="hoja relleno columna">
      <div class="fila">
        <input :value="p.nombre" type="text" aria-label="Nombre de la plantilla" @change="editar('plantillas', p.id, { nombre: $event.target.value })" />
        <button v-if="!['vence', 'cobro', 'datos', 'cambio'].includes(p.clave)" class="btn plano chico" aria-label="Borrar plantilla" @click="borrar('plantillas', p.id)"><Icono n="basura" /></button>
      </div>
      <textarea :value="p.texto" aria-label="Texto de la plantilla" @change="editar('plantillas', p.id, { texto: $event.target.value })"></textarea>
    </div>
  </section>

  <section class="hoja relleno columna">
    <h2>Tus datos</h2>
    <p v-if="s.nube" class="tenue chico">Se guarda en tu cuenta ({{ s.usuario?.email }}) y se sincroniza entre tus dispositivos. Plan {{ s.ajustes.plan || 'gratis' }}.</p>
    <p v-else class="tenue chico">Todo se guarda en este navegador. Descarga un respaldo de vez en cuando; si desinstalas la extensión, se borra.</p>
    <div class="fila envuelve">
      <button class="btn" @click="exportar"><Icono n="exportar" />Descargar respaldo</button>
      <button v-if="!enExtension" class="btn" @click="copiarRespaldo"><Icono n="copiar" />Copiar respaldo</button>
      <label class="btn"><Icono n="importar" />Restaurar<input type="file" accept=".json,application/json" class="oculto" @change="importar" /></label>
    </div>
    <div class="fila envuelve">
      <button class="btn" @click="ir('importar')">Traer contactos</button>
      <button v-if="enExtension" class="btn" @click="abrirEnPestana"><Icono n="pestana" />Abrir en pestaña</button>
      <button v-if="s.nube" class="btn" @click="cerrarSesion">Cerrar sesión</button>
      <button class="btn peligro plano" @click="reiniciar">Borrar todo</button>
    </div>
  </section>

  <p class="tenue chico">Cartera 0.1. Herramienta independiente, no afiliada ni respaldada por WhatsApp o Meta.</p>
</template>
