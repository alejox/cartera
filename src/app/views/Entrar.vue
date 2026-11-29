<script setup>
import logo from '../assets/logo.svg'
import { reactive } from 'vue'
import { entrar, registrarse, recuperar } from '../../shared/nube'
import { s, sincronizar, avisar, ir } from '../store'
import Icono from '../components/Icono.vue'

const f = reactive({ modo: 'entrar', correo: '', clave: '', clave2: '', ver: false, ocupado: false, error: '', listo: '' })
function cambiar(modo) {
  Object.assign(f, { modo, clave: '', clave2: '', error: '', listo: '' })
}

async function enviar() {
  f.error = ''
  f.listo = ''
  if (!f.correo.trim()) return (f.error = 'Escribe tu correo')
  if (f.modo === 'crear') {
    if (f.clave.length < 6) return (f.error = 'La contraseña debe tener al menos 6 caracteres')
    if (f.clave !== f.clave2) return (f.error = 'Las contraseñas no coinciden')
  }
  f.ocupado = true
  try {
    if (f.modo === 'recuperar') {
      await recuperar(f.correo.trim())
      f.listo = 'Te enviamos un enlace para cambiar la contraseña.'
    } else if (f.modo === 'crear') {
      const r = await registrarse(f.correo.trim(), f.clave)
      if (r.conSesion) await listo(r.usuario)
      else f.listo = 'Te enviamos un correo. Abre el enlace para confirmar y luego inicia sesión aquí.'
    } else {
      await listo(await entrar(f.correo.trim(), f.clave))
    }
  } catch (e) {
    f.error = e.message
  } finally {
    f.ocupado = false
  }
}
async function listo(usuario) {
  s.usuario = usuario
  await sincronizar()
  avisar(s.ajustes.listo ? 'Tus datos quedaron sincronizados' : 'Sesión iniciada')
  ir(s.ajustes.listo ? 'ajustes' : 'hoy')
}
const textos = { entrar: 'Iniciar sesión', crear: 'Crear cuenta', recuperar: 'Enviar enlace' }
</script>

<template>
  <div class="bienvenida">
    <button class="btn plano chico volver" @click="ir(s.ajustes.listo ? 'ajustes' : 'hoy')">Volver</button>
    <img class="marca" :src="logo" alt="TolkToc" />
    <div class="columna">
      <h1>{{ f.modo === 'crear' ? 'Crea tu cuenta' : f.modo === 'recuperar' ? 'Recupera tu acceso' : 'Hola de nuevo' }}</h1>
      <p class="tenue">Con una cuenta, tus datos quedan en la nube: no se pierden si desinstalas y los ves en otros equipos.</p>
    </div>
    <form class="columna" @submit.prevent="enviar">
      <label class="campo"><span>Correo</span><input v-model="f.correo" type="text" inputmode="email" autocomplete="email" /></label>
      <label v-if="f.modo !== 'recuperar'" class="campo">
        <span>Contraseña</span>
        <span class="clave">
          <input v-model="f.clave" aria-label="Contraseña" :type="f.ver ? 'text' : 'password'" :autocomplete="f.modo === 'crear' ? 'new-password' : 'current-password'" />
          <button type="button" class="btn plano chico" :aria-label="f.ver ? 'Ocultar contraseña' : 'Mostrar contraseña'" :aria-pressed="f.ver" @click="f.ver = !f.ver">
            <Icono :n="f.ver ? 'ojoNo' : 'ojo'" />
          </button>
        </span>
        <small v-if="f.modo === 'crear'">Mínimo 6 caracteres.</small>
      </label>
      <label v-if="f.modo === 'crear'" class="campo">
        <span>Confirmar contraseña</span>
        <input v-model="f.clave2" :type="f.ver ? 'text' : 'password'" autocomplete="new-password" />
        <small v-if="f.clave2 && f.clave !== f.clave2" class="debe">No coincide con la contraseña.</small>
      </label>
      <p v-if="f.error" class="aviso-caja" role="alert">{{ f.error }}</p>
      <p v-if="f.listo" class="aviso-caja info" role="status">{{ f.listo }}</p>
      <button class="btn primario ancho" :disabled="f.ocupado">{{ f.ocupado ? 'Un momento…' : textos[f.modo] }}</button>
      <div class="fila entre envuelve">
        <button v-if="f.modo !== 'crear'" type="button" class="btn plano chico" @click="cambiar('crear')">Crear una cuenta nueva</button>
        <button v-if="f.modo !== 'entrar'" type="button" class="btn plano chico" @click="cambiar('entrar')">Ya tengo cuenta</button>
        <button v-if="f.modo === 'entrar'" type="button" class="btn plano chico" @click="cambiar('recuperar')">Olvidé mi contraseña</button>
      </div>
    </form>
    <p class="tenue chico">TolkToc es independiente y no está afiliada a WhatsApp.</p>
  </div>
</template>
