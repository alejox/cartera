// Estado de la licencia: lo escribe el service worker y lo leen el panel y la
// barra dentro de WhatsApp Web. El token viene firmado por el servidor y se
// verifica con la llave pública, así que editarlo a mano no lo vuelve válido.
import llavePublica from './llave-publica.json'

export const CLAVE = 'cartera:licencia'
const decodificar = (s) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}

let llave = null
export async function verificarToken(token) {
  try {
    const [h, p, f] = String(token || '').split('.')
    if (!f) return null
    llave = llave || (await crypto.subtle.importKey('jwk', llavePublica, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']))
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, llave, decodificar(f), new TextEncoder().encode(h + '.' + p))
    return ok ? JSON.parse(new TextDecoder().decode(decodificar(p))) : null
  } catch (e) {
    return null
  }
}

const DIA = 86400000
// Resume lo guardado en algo que la UI puede mostrar y decidir.
export async function evaluar(lic) {
  if (!lic) return { permitido: true, estado: 'esperando' } // aún no sabemos el número: no bloqueamos
  if (['limite_dispositivos', 'otro_numero', 'invalida'].includes(lic.estado)) return { permitido: false, estado: lic.estado }
  if (lic.estado === 'prueba_vencida' || ['vencida', 'suspendida', 'revocada'].includes(lic.estado))
    return { permitido: false, estado: lic.estado === 'prueba_vencida' ? 'prueba_vencida' : lic.estado }
  const carga = await verificarToken(lic.token)
  if (!carga || carga.estado !== lic.estado) return { permitido: false, estado: 'sin_verificar' }
  if (carga.exp * 1000 < Date.now()) return { permitido: false, estado: 'sin_conexion' }
  const vence = new Date(carga.vence).getTime()
  if (vence < Date.now()) return { permitido: false, estado: carga.estado === 'prueba' ? 'prueba_vencida' : 'vencida' }
  return {
    permitido: true,
    estado: carga.estado,
    plan: carga.plan,
    planNombre: lic.plan_nombre,
    vence: carga.vence,
    dias: Math.max(0, Math.ceil((vence - Date.now()) / DIA)),
    funciones: carga.funciones || [],
    numero: carga.sub,
  }
}

export const tieneFuncion = (ev, f) => ev.permitido && (ev.funciones || []).some((x) => x === 'todo' || x === f)

export function pedir(tipo, datos = {}) {
  return new Promise((resolver) => {
    try {
      chrome.runtime.sendMessage({ t: 'licencia:' + tipo, ...datos }, (r) => resolver(r || { error: 'sin-respuesta' }))
    } catch (e) {
      resolver({ error: 'extension-recargada' })
    }
  })
}

export async function leer() {
  const r = await chrome.storage.local.get(CLAVE)
  return r[CLAVE] || null
}
export function alCambiar(fn) {
  chrome.storage.onChanged.addListener((c, area) => {
    if (area === 'local' && c[CLAVE]) fn(c[CLAVE].newValue || null)
  })
}
