// Capa de datos. Hoy guarda en el navegador (chrome.storage en la extensión,
// localStorage fuera de ella). Para pasar a la nube basta con escribir otro
// objeto con estas mismas cuatro funciones.
import { TABLAS } from './tablas'
import { hayNube, nube } from './nube'
export { TABLAS }
const PREFIJO = 'cartera:'
const enExtension = typeof chrome !== 'undefined' && !!(chrome.storage && chrome.storage.local)

export const local = {
  async cargar() {
    const claves = [...TABLAS, 'ajustes'].map((t) => PREFIJO + t)
    let crudo = {}
    if (enExtension) crudo = await chrome.storage.local.get(claves)
    else
      for (const c of claves) {
        try {
          const v = localStorage.getItem(c)
          if (v) crudo[c] = JSON.parse(v)
        } catch (e) {
          /* dato dañado: se ignora */
        }
      }
    const datos = {}
    for (const t of TABLAS) datos[t] = Array.isArray(crudo[PREFIJO + t]) ? crudo[PREFIJO + t] : []
    datos.ajustes = crudo[PREFIJO + 'ajustes'] || null
    return datos
  },
  async guardar(tabla, valor) {
    if (enExtension) await chrome.storage.local.set({ [PREFIJO + tabla]: valor })
    else
      try {
        localStorage.setItem(PREFIJO + tabla, JSON.stringify(valor))
      } catch (e) {
        /* sin almacenamiento: los datos viven solo en esta sesión */
      }
  },
  async borrarTodo() {
    const claves = [...TABLAS, 'ajustes'].map((t) => PREFIJO + t)
    if (enExtension) await chrome.storage.local.remove(claves)
    else
      try {
        claves.forEach((c) => localStorage.removeItem(c))
      } catch (e) {
        /* nada */
      }
  },
  // Avisa cuando otra ventana de la extensión (panel o pestaña) cambió los datos.
  alCambiar(fn) {
    if (enExtension)
      chrome.storage.onChanged.addListener((cambios, area) => {
        if (area !== 'local') return
        for (const clave of Object.keys(cambios))
          if (clave.startsWith(PREFIJO)) fn(clave.slice(PREFIJO.length), cambios[clave].newValue)
      })
    else
      window.addEventListener('storage', (ev) => {
        if (!ev.key || !ev.key.startsWith(PREFIJO)) return
        try {
          fn(ev.key.slice(PREFIJO.length), ev.newValue ? JSON.parse(ev.newValue) : undefined)
        } catch (e) {
          /* nada */
        }
      })
  },
}

export const backend = hayNube ? nube : local
