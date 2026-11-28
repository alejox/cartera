<script setup>
import { reactive } from 'vue'
import { entrar, registrarse, recuperar } from '../nube'
import { iniciar, avisar } from '../store'

const f = reactive({ modo: 'entrar', correo: '', clave: '', ocupado: false, error: '', listo: '' })

async function enviar() {
  f.error = ''
  f.listo = ''
  if (!f.correo.trim()) return (f.error = 'Escribe tu correo')
  f.ocupado = true
  try {
    if (f.modo === 'recuperar') {
      await recuperar(f.correo.trim())
      f.listo = 'Te enviamos un enlace para cambiar la contraseña.'
    } else if (f.modo === 'crear') {
      const r = await registrarse(f.correo.trim(), f.clave)
      if (r.conSesion) await iniciar()
      else f.listo = 'Te enviamos un correo. Abre el enlace para confirmar y luego inicia sesión aquí.'
    } else {
      await entrar(f.correo.trim(), f.clave)
      await iniciar()
      avisar('Sesión iniciada')
    }
  } catch (e) {
    f.error = e.message
  } finally {
    f.ocupado = false
  }
}
const textos = { entrar: 'Iniciar sesión', crear: 'Crear cuenta', recuperar: 'Enviar enlace' }
</script>

<template>
  <div class="bienvenida">
    <span class="marca">Carter<i>a</i></span>
    <div class="columna">
      <h1>{{ f.modo === 'crear' ? 'Crea tu cuenta' : f.modo === 'recuperar' ? 'Recupera tu acceso' : 'Hola de nuevo' }}</h1>
      <p class="tenue">Tus clientes quedan guardados en tu cuenta y los ves desde cualquier computador o celular.</p>
    </div>
    <form class="columna" @submit.prevent="enviar">
      <label class="campo"><span>Correo</span><input v-model="f.correo" type="text" inputmode="email" autocomplete="email" /></label>
      <label v-if="f.modo !== 'recuperar'" class="campo">
        <span>Contraseña</span>
        <input v-model="f.clave" type="password" :autocomplete="f.modo === 'crear' ? 'new-password' : 'current-password'" />
        <small v-if="f.modo === 'crear'">Mínimo 6 caracteres.</small>
      </label>
      <p v-if="f.error" class="aviso-caja" role="alert">{{ f.error }}</p>
      <p v-if="f.listo" class="aviso-caja info" role="status">{{ f.listo }}</p>
      <button class="btn primario ancho" :disabled="f.ocupado">{{ f.ocupado ? 'Un momento…' : textos[f.modo] }}</button>
      <div class="fila entre envuelve">
        <button v-if="f.modo !== 'crear'" type="button" class="btn plano chico" @click="f.modo = 'crear'">Crear una cuenta nueva</button>
        <button v-if="f.modo !== 'entrar'" type="button" class="btn plano chico" @click="f.modo = 'entrar'">Ya tengo cuenta</button>
        <button v-if="f.modo === 'entrar'" type="button" class="btn plano chico" @click="f.modo = 'recuperar'">Olvidé mi contraseña</button>
      </div>
    </form>
    <p class="tenue chico">Cartera es independiente y no está afiliada a WhatsApp.</p>
  </div>
</template>
