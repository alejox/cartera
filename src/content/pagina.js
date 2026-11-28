// Pedidos directos del script de contenido al script de la página (WPP).
export function pedirPagina(cmd, args = {}) {
  return new Promise((resolver) => {
    const id = 'c' + Math.random().toString(36).slice(2)
    const fin = setTimeout(() => {
      window.removeEventListener('message', oir)
      resolver({ error: 'sin-respuesta' })
    }, 20000)
    function oir(ev) {
      if (ev.source !== window || !ev.data || ev.data.__cartera !== 'respuesta' || ev.data.id !== id) return
      clearTimeout(fin)
      window.removeEventListener('message', oir)
      resolver(ev.data.datos)
    }
    window.addEventListener('message', oir)
    window.postMessage({ __cartera: 'pedido', id, cmd, args }, location.origin)
  })
}
