// Script de contenido de TolkToc en WhatsApp Web: puente con la página,
// insignias en la lista de chats y la barra superior (Vue en Shadow DOM).
import { createApp } from 'vue'
import './puente.js'
import './panel.js'
import './insignias.js'
import cssInsignias from './insignias.css?inline'
import cssBarra from './barra.css?inline'
import Barra from './Barra.vue'
import { e, iniciarEstado } from './estado'
import { cargarIdioma } from '../shared/i18n'

// Estilos que viven en la página: insignias, espacio para la barra y desenfoque.
const ALTO = 40
const estiloPagina = document.createElement('style')
estiloPagina.id = 'cartera-estilos'
estiloPagina.textContent =
  cssInsignias +
  `
html.cartera-con-barra body { overflow: hidden; }
html.cartera-con-barra #app { position: fixed !important; top: ${ALTO}px !important; left: 0; right: 0; bottom: 0; height: auto !important; }
html.cartera-desenfoque #pane-side span[title], html.cartera-desenfoque #pane-side img,
html.cartera-desenfoque #main .copyable-text, html.cartera-desenfoque #main header img, html.cartera-desenfoque #main header span[dir="auto"] { filter: blur(6px); transition: filter .15s; }
html.cartera-desenfoque #pane-side [role="listitem"]:hover span[title], html.cartera-desenfoque #pane-side [role="listitem"]:hover img,
html.cartera-desenfoque #main .copyable-text:hover { filter: none; }
`
;(document.head || document.documentElement).appendChild(estiloPagina)

async function montar() {
  if (document.getElementById('cartera-raiz')) return
  const host = document.createElement('div')
  host.id = 'cartera-raiz'
  document.documentElement.appendChild(host)
  const sombra = host.attachShadow({ mode: 'open' })
  const estilo = document.createElement('style')
  estilo.textContent = cssBarra
  sombra.appendChild(estilo)
  const contenedor = document.createElement('div')
  sombra.appendChild(contenedor)

  // Tema igual al de WhatsApp (clase "dark" en el body).
  const tema = () => {
    const valor = document.body.classList.contains('dark') ? 'oscuro' : 'claro'
    host.setAttribute('data-tema', valor)
    chrome.storage.local.set({ 'cartera:tema-wa': valor })
  }
  tema()
  new MutationObserver(tema).observe(document.body, { attributes: true, attributeFilter: ['class'] })

  await cargarIdioma()
  await iniciarEstado()
  document.documentElement.classList.add('cartera-con-barra')
  document.documentElement.classList.toggle('cartera-desenfoque', e.desenfoque)
  createApp(Barra).mount(contenedor)
}

try {
  if (chrome.runtime && chrome.runtime.id) montar()
} catch (err) {
  /* la extensión se actualizó: hace falta recargar la pestaña */
}
