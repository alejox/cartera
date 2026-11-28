// Al hacer clic en el ícono se abre el panel lateral.
const activar = () =>
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})

chrome.runtime.onInstalled.addListener(activar)
chrome.runtime.onStartup.addListener(activar)
activar()

// Los botones dentro de WhatsApp Web abren el panel lateral.
chrome.runtime.onMessage.addListener((msg, remitente) => {
  if (msg && msg.t === 'cartera:abrir-panel' && remitente.tab) {
    chrome.sidePanel.open({ tabId: remitente.tab.id }).catch(() => {})
  }
})
