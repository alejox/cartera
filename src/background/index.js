// Service worker de Cartera: panel lateral, licencia, alarmas y novedades.
import { validar, activar, dispositivos, planes, novedades } from './licencia'

const activarPanel = () => chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})

function programar() {
  chrome.alarms.create('cartera-licencia', { periodInMinutes: 24 * 60, delayInMinutes: 1 })
}

chrome.runtime.onInstalled.addListener((info) => {
  activarPanel()
  programar()
  if (info.reason === 'update') chrome.storage.local.set({ 'cartera:novedades': chrome.runtime.getManifest().version })
})
chrome.runtime.onStartup.addListener(() => {
  activarPanel()
  programar()
  validar()
})
activarPanel()

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'cartera-licencia') validar()
})

chrome.runtime.onMessage.addListener((msg, remitente, responder) => {
  if (!msg || !msg.t) return
  // Los botones dentro de WhatsApp Web abren el panel lateral.
  if (msg.t === 'cartera:abrir-panel' && remitente.tab) {
    chrome.sidePanel.open({ tabId: remitente.tab.id }).catch(() => {})
    return
  }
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
