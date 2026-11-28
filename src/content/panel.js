// Panel de Cartera acoplado dentro de WhatsApp Web: ocupa el área del chat
// (a la derecha de la lista) como un módulo, sin abrir el panel lateral de Chrome.
import { reactive } from 'vue'

export const panel = reactive({ abierto: false })
const ALTO_BARRA = 40
let marco = null
let observador = null

function columnaLista() {
  const lado = document.getElementById('side')
  return lado ? lado.parentElement || lado : null
}

function ubicar() {
  if (!marco) return
  const col = columnaLista()
  const izquierda = col ? Math.round(col.getBoundingClientRect().right) : 0
  // Un iframe no se estira con left/right: hay que darle ancho y alto.
  Object.assign(marco.style, { left: izquierda + 'px', top: ALTO_BARRA + 'px', width: `calc(100vw - ${izquierda}px)`, height: `calc(100vh - ${ALTO_BARRA}px)` })
}

function crear() {
  marco = document.createElement('iframe')
  marco.id = 'cartera-panel'
  marco.src = chrome.runtime.getURL('app/index.html?incrustado=1')
  marco.setAttribute('allow', 'clipboard-write')
  marco.title = 'Cartera'
  Object.assign(marco.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    border: '0',
    zIndex: '2147482990',
    background: 'transparent',
    colorScheme: 'normal',
  })
  document.documentElement.appendChild(marco)
  ubicar()
  window.addEventListener('resize', ubicar)
  const col = columnaLista()
  if (col && window.ResizeObserver) {
    observador = new ResizeObserver(ubicar)
    observador.observe(col)
  }
}

export function abrirPanel(accion) {
  if (accion) chrome.storage.local.set({ 'cartera:accion': { ...accion, en: Date.now() } })
  if (!marco) crear()
  marco.style.display = 'block'
  ubicar()
  panel.abierto = true
}

export function cerrarPanel() {
  if (marco) marco.style.display = 'none'
  panel.abierto = false
}

export function alternarPanel(accion) {
  panel.abierto ? cerrarPanel() : abrirPanel(accion)
}

// El panel (página de la extensión) pide cerrarse, p. ej. al abrir un chat.
window.addEventListener('message', (ev) => {
  if (ev.origin !== 'chrome-extension://' + chrome.runtime.id || !ev.data) return
  if (ev.data.__carteraPanel === 'cerrar') cerrarPanel()
})
// Las insignias y la franja del chat piden abrirlo.
window.addEventListener('cartera:abrir', (ev) => abrirPanel(ev.detail))
// Clic en el ícono de la extensión.
chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.t === 'cartera:alternar-panel') alternarPanel({ tipo: 'ir', vista: 'hoy' })
})
