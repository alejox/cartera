import { createApp } from 'vue'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import './style.css'
import App from './App.vue'
import { iniciar } from './store'
import { iniciarWa } from './wa'
import { iniciarIndice } from './indice'

createApp(App).mount('#app')
iniciarWa()
iniciarIndice()
iniciar().catch((e) => {
  console.error(e)
  document.body.insertAdjacentHTML('beforeend', '<p style="padding:24px;font:15px system-ui">No se pudieron cargar tus datos: ' + (e.message || e) + '. Revisa tu conexión y recarga.</p>')
})
