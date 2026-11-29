// IndexedDB mínimo: un almacén clave/valor. Es la base local de TolkToc.
const NOMBRE = 'cartera'
let abierta = null

function abrir() {
  if (abierta) return abierta
  abierta = new Promise((resolver, rechazar) => {
    const pedido = indexedDB.open(NOMBRE, 1)
    pedido.onupgradeneeded = () => pedido.result.createObjectStore('kv')
    pedido.onsuccess = () => resolver(pedido.result)
    pedido.onerror = () => rechazar(pedido.error)
  })
  return abierta
}

async function transaccion(modo, fn) {
  const db = await abrir()
  return new Promise((resolver, rechazar) => {
    const t = db.transaction('kv', modo)
    const resultado = fn(t.objectStore('kv'))
    t.oncomplete = () => resolver(resultado && 'result' in resultado ? resultado.result : undefined)
    t.onerror = () => rechazar(t.error)
    t.onabort = () => rechazar(t.error)
  })
}

export const leer = (clave) => transaccion('readonly', (a) => a.get(clave))
export const escribir = (clave, valor) => transaccion('readwrite', (a) => a.put(valor, clave))
export const borrar = (claves) => transaccion('readwrite', (a) => claves.forEach((c) => a.delete(c)))

export async function leerVarias(claves) {
  const db = await abrir()
  return new Promise((resolver, rechazar) => {
    const t = db.transaction('kv', 'readonly')
    const a = t.objectStore('kv')
    const salida = {}
    for (const c of claves) {
      const p = a.get(c)
      p.onsuccess = () => {
        if (p.result !== undefined) salida[c] = p.result
      }
    }
    t.oncomplete = () => resolver(salida)
    t.onerror = () => rechazar(t.error)
  })
}
