// Estado compartido de la UI dentro de WhatsApp Web.
import { reactive } from 'vue'
import { leer, evaluar, alCambiar as alCambiarLicencia } from '../shared/licencia'

export const e = reactive({
  menu: '', // menú abierto
  paleta: false,
  perfil: false,
  ventana: null, // 'licencia' | 'administrar' | 'enlace' | 'bloqueo' | 'novedades'
  aviso: '',
  licencia: { permitido: true, estado: 'esperando' },
  cuenta: null, // { numero, nombre, negocio }
  indice: null, // resumen de clientes que escribe el panel
  tema: 'oscuro',
  desenfoque: false,
  bannerOculto: false,
  novedades: null,
})

let reloj
export function avisar(texto) {
  e.aviso = texto
  clearTimeout(reloj)
  reloj = setTimeout(() => (e.aviso = ''), 3200)
}

// Abre el panel lateral con una acción pendiente.
export function abrirPanel(accion) {
  try {
    chrome.runtime.sendMessage({ t: 'cartera:abrir-panel' }).catch(() => {})
    if (accion) chrome.storage.local.set({ 'cartera:accion': { ...accion, en: Date.now() } })
  } catch (err) {
    avisar('Cartera se actualizó: recarga esta pestaña')
  }
}

export async function iniciarEstado() {
  const r = await chrome.storage.local.get(['cartera:wa', 'cartera:indice', 'cartera:desenfoque', 'cartera:novedades'])
  e.cuenta = r['cartera:wa'] || null
  e.indice = r['cartera:indice'] || null
  e.desenfoque = !!r['cartera:desenfoque']
  e.novedades = r['cartera:novedades'] || null
  e.licencia = await evaluar(await leer())
  alCambiarLicencia(async (lic) => (e.licencia = await evaluar(lic)))
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== 'local') return
    if (c['cartera:wa']) e.cuenta = c['cartera:wa'].newValue || null
    if (c['cartera:indice']) e.indice = c['cartera:indice'].newValue || null
  })
  // Revalidar cada hora por si el token venció estando abierta la pestaña.
  setInterval(async () => (e.licencia = await evaluar(await leer())), 3600000)
}
