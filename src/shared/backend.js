// Datos locales primero: todo se guarda en IndexedDB y la app funciona sin
// cuenta ni conexión. La nube (sync.js) es opcional y se suma encima.
import { TABLAS } from './tablas'
import * as idb from './idb'
export { TABLAS }

const PREFIJO = 'cartera:'
const CLAVES = [...TABLAS, 'ajustes', 'borrados'].map((t) => PREFIJO + t)
const enExtension = typeof chrome !== 'undefined' && !!(chrome.storage && chrome.storage.local)
const canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('cartera-datos') : null

// Almacén: IndexedDB; si el navegador no lo permite (p. ej. una vista previa), localStorage.
let usarIdb = typeof indexedDB !== 'undefined'
const almacen = {
  async leerTodo() {
    if (usarIdb)
      try {
        return await idb.leerVarias(CLAVES)
      } catch (e) {
        usarIdb = false
      }
    const r = {}
    for (const c of CLAVES)
      try {
        const v = localStorage.getItem(c)
        if (v) r[c] = JSON.parse(v)
      } catch (e) {
        /* dato dañado o sin almacenamiento */
      }
    return r
  },
  async escribir(clave, valor) {
    if (usarIdb)
      try {
        return await idb.escribir(clave, valor)
      } catch (e) {
        usarIdb = false
      }
    try {
      localStorage.setItem(clave, JSON.stringify(valor))
    } catch (e) {
      /* sin almacenamiento: vive solo en esta sesión */
    }
  },
  async borrar(claves) {
    if (usarIdb)
      try {
        return await idb.borrar(claves)
      } catch (e) {
        usarIdb = false
      }
    try {
      claves.forEach((c) => localStorage.removeItem(c))
    } catch (e) {
      /* nada */
    }
  },
}

// Las versiones 0.1 a 0.3 guardaban en chrome.storage: se pasan una sola vez.
async function migrarDesdeChromeStorage(crudo) {
  if (!enExtension || Object.keys(crudo).length) return crudo
  const viejo = await chrome.storage.local.get(CLAVES)
  if (!Object.keys(viejo).length) return crudo
  for (const [c, v] of Object.entries(viejo)) await almacen.escribir(c, v)
  await chrome.storage.local.remove(CLAVES)
  return viejo
}

export const local = {
  async cargar() {
    const crudo = await migrarDesdeChromeStorage(await almacen.leerTodo())
    const datos = {}
    for (const t of TABLAS) datos[t] = Array.isArray(crudo[PREFIJO + t]) ? crudo[PREFIJO + t] : []
    datos.ajustes = crudo[PREFIJO + 'ajustes'] || null
    datos.borrados = crudo[PREFIJO + 'borrados'] || {}
    return datos
  },
  async guardar(tabla, valor) {
    await almacen.escribir(PREFIJO + tabla, valor)
    if (canal) canal.postMessage({ tabla, valor })
  },
  async borrarTodo() {
    await almacen.borrar(CLAVES)
    if (canal) canal.postMessage({ tabla: '*' })
  },
  // Otra ventana de la extensión (panel o pestaña) cambió los datos.
  alCambiar(fn) {
    if (canal) canal.onmessage = (ev) => fn(ev.data.tabla, ev.data.valor)
  },
}

export const backend = local
