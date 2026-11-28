// Comunicación con la pestaña de WhatsApp Web (solo dentro de la extensión).
import { s, avisar } from './store'

const URL_WA = 'https://web.whatsapp.com/*'
export const incrustado = typeof location !== 'undefined' && new URLSearchParams(location.search).has('incrustado')
// Dentro de WhatsApp Web: pide a la página cerrar el panel (p. ej. para ver el chat).
export function cerrarIncrustado() {
  if (incrustado) window.parent.postMessage({ __carteraPanel: 'cerrar' }, 'https://web.whatsapp.com')
}
export const enExtension = typeof chrome !== 'undefined' && !!(chrome.runtime && chrome.runtime.id && chrome.tabs)

async function pestanaWa() {
  if (!enExtension) return null
  const [activa] = await chrome.tabs.query({ active: true, currentWindow: true, url: URL_WA })
  if (activa) return activa
  const todas = await chrome.tabs.query({ url: URL_WA })
  return todas[0] || null
}

async function pedir(cmd, args) {
  const pestana = await pestanaWa()
  if (!pestana) return { error: 'sin-pestana' }
  try {
    const r = await chrome.tabs.sendMessage(pestana.id, { para: 'cartera-pagina', cmd, args })
    return r || { error: 'sin-respuesta' }
  } catch (e) {
    return { error: 'sin-puente' }
  }
}

export const leerContactos = () => pedir('contactos')

export async function revisarConexion() {
  if (!enExtension) return
  const [activa] = await chrome.tabs.query({ active: true, currentWindow: true, url: URL_WA })
  s.enWa = !!activa
  if (!activa) {
    s.puente = false
    s.chat = null
    return
  }
  const r = await pedir('ping')
  s.puente = !!(r && r.ok)
  if (s.puente) {
    const chat = await pedir('chatActivo')
    s.chat = chat && !chat.error ? chat : null
  }
}

export function iniciarWa() {
  if (!enExtension) return
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.t === 'cartera:chat') {
      s.chat = msg.chat || null
      s.puente = true
    }
  })
  chrome.tabs.onActivated.addListener(revisarConexion)
  chrome.tabs.onUpdated.addListener((_id, cambio) => {
    if (cambio.status === 'complete') revisarConexion()
  })
  revisarConexion()
}

export const enlaceWa = (tel, texto) => `https://wa.me/${tel}${texto ? '?text=' + encodeURIComponent(texto) : ''}`

// Abre el chat con el mensaje ya escrito. Enviar siempre lo hace la persona.
export async function abrirChat(tel, texto = '') {
  if (!tel) {
    avisar('Este cliente no tiene número')
    return false
  }
  if (enExtension) {
    const pestana = await pestanaWa()
    if (pestana) {
      const r = await pedir('abrirChat', { telefono: tel, texto })
      if (r && r.ok) {
        if (!pestana.active) chrome.tabs.update(pestana.id, { active: true })
        cerrarIncrustado()
        return true
      }
      chrome.tabs.update(pestana.id, {
        active: true,
        url: `https://web.whatsapp.com/send?phone=${tel}&text=${encodeURIComponent(texto)}`,
      })
      return true
    }
    chrome.tabs.create({ url: `https://web.whatsapp.com/send?phone=${tel}&text=${encodeURIComponent(texto)}` })
    return true
  }
  const a = document.createElement('a')
  a.href = enlaceWa(tel, texto)
  a.target = '_blank'
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  return true
}

export function abrirEnPestana() {
  if (enExtension) chrome.tabs.create({ url: chrome.runtime.getURL('app/index.html?pestana=1') })
}
