// Puente entre el panel de la extensión y el script que corre dentro de la página.
// No lee ni envía nada por su cuenta: solo reenvía mensajes.
(() => {
  const pendientes = new Map()

  chrome.runtime.onMessage.addListener((msg, _remitente, responder) => {
    if (!msg || msg.para !== 'cartera-pagina') return
    const id = Math.random().toString(36).slice(2)
    pendientes.set(id, responder)
    window.postMessage({ __cartera: 'pedido', id, cmd: msg.cmd, args: msg.args || {} }, location.origin)
    setTimeout(() => {
      if (pendientes.has(id)) {
        pendientes.get(id)({ error: 'sin-respuesta' })
        pendientes.delete(id)
      }
    }, 20000)
    return true
  })

  window.addEventListener('message', (ev) => {
    if (ev.source !== window || !ev.data || !ev.data.__cartera) return
    const d = ev.data
    if (d.__cartera === 'respuesta') {
      const responder = pendientes.get(d.id)
      if (responder) {
        responder(d.datos)
        pendientes.delete(d.id)
      }
    } else if (d.__cartera === 'cuenta') {
      try {
        chrome.runtime.sendMessage({ t: 'wa:cuenta', cuenta: d.cuenta }).catch(() => {})
      } catch (e) {
        /* la extensión se recargó */
      }
    } else if (d.__cartera === 'chat') {
      try {
        chrome.runtime.sendMessage({ t: 'cartera:chat', chat: d.chat }).catch(() => {})
      } catch (e) {
        /* la extensión se recargó: hay que recargar la pestaña */
      }
    }
  })
})()
