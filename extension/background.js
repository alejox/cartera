// Al hacer clic en el ícono se abre el panel lateral.
const activar = () =>
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})

chrome.runtime.onInstalled.addListener(activar)
chrome.runtime.onStartup.addListener(activar)
activar()
