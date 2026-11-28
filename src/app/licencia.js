// Estado de la licencia para el panel.
import { reactive } from 'vue'
import { leer, evaluar, alCambiar, pedir } from '../shared/licencia'
import { enExtension } from './wa'

export const lic = reactive({ permitido: true, estado: 'esperando', cuenta: null })

export async function iniciarLicencia() {
  if (!enExtension) return
  const actualizar = async () => Object.assign(lic, { plan: null, planNombre: null, vence: null, dias: null }, await evaluar(await leer()))
  await actualizar()
  alCambiar(actualizar)
  const r = await chrome.storage.local.get('cartera:wa')
  lic.cuenta = r['cartera:wa'] || null
  chrome.storage.onChanged.addListener((c, area) => {
    if (area === 'local' && c['cartera:wa']) lic.cuenta = c['cartera:wa'].newValue || null
  })
  pedir('validar') // revisa al abrir el panel
}

export const revisar = () => pedir('validar')
