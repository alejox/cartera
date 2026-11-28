// Service worker de Cartera: ícono, licencia, alarmas y novedades.
import { validar, activar, dispositivos, planes, novedades } from './licencia'

// El ícono abre o cierra el panel dentro de WhatsApp Web (o abre WhatsApp Web).
chrome.action.onClicked.addListener(async (pestana) => {
  if (pestana && /^https:\/\/web\.whatsapp\.com\//.test(pestana.url || '')) {
    chrome.tabs.sendMessage(pestana.id, { t: 'cartera:alternar-panel' }).catch(() => chrome.tabs.reload(pestana.id))
  } else {
    const [wa] = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' })
    if (wa) chrome.tabs.update(wa.id, { active: true })
    else chrome.tabs.create({ url: 'https://web.whatsapp.com/' })
  }
})

function programar() {
  chrome.alarms.create('cartera-licencia', { periodInMinutes: 24 * 60, delayInMinutes: 1 })
}

chrome.runtime.onInstalled.addListener((info) => {
  programar()
  if (info.reason === 'update') chrome.storage.local.set({ 'cartera:novedades': chrome.runtime.getManifest().version })
})
chrome.runtime.onStartup.addListener(() => {
  programar()
  validar()
})

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'cartera-licencia') validar()
})

chrome.runtime.onMessage.addListener((msg, remitente, responder) => {
  if (!msg || !msg.t) return
  // La página reporta la cuenta de WhatsApp conectada.
  if (msg.t === 'wa:cuenta' && msg.cuenta && msg.cuenta.numero) {
    chrome.storage.local.get('cartera:wa').then(async (r) => {
      const antes = r['cartera:wa'] && r['cartera:wa'].numero
      await chrome.storage.local.set({ 'cartera:wa': msg.cuenta })
      if (antes !== msg.cuenta.numero) validar()
    })
    return
  }
  const acciones = {
    'licencia:validar': () => validar(),
    'licencia:activar': () => activar(String(msg.clave || '')),
    'licencia:dispositivos': () => dispositivos(String(msg.clave || '')),
    'licencia:desvincular': () => dispositivos(String(msg.clave || ''), msg.id),
    'licencia:planes': () => planes(),
    'licencia:novedades': () => novedades(String(msg.version || '')),
  }
  if (acciones[msg.t]) {
    acciones[msg.t]().then(responder, (e) => responder({ error: String(e) }))
    return true
  }
})
