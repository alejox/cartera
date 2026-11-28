// Traducciones: español por defecto, inglés listo. El idioma se guarda en chrome.storage.
import { ref } from 'vue'
import es from './es.json'
import en from './en.json'

const textos = { es, en }
export const idioma = ref('es')
export const IDIOMAS = [
  ['es', 'Español'],
  ['en', 'English'],
]

export function t(clave, valores = {}) {
  const base = textos[idioma.value] || es
  const texto = base[clave] ?? es[clave] ?? clave
  return texto.replace(/\{(\w+)\}/g, (todo, k) => (valores[k] != null ? valores[k] : todo))
}

export async function cargarIdioma() {
  try {
    const r = await chrome.storage.local.get('cartera:idioma')
    if (r['cartera:idioma']) idioma.value = r['cartera:idioma']
    else idioma.value = (navigator.language || 'es').startsWith('en') ? 'en' : 'es'
    chrome.storage.onChanged.addListener((c, area) => {
      if (area === 'local' && c['cartera:idioma']) idioma.value = c['cartera:idioma'].newValue
    })
  } catch (e) {
    /* fuera de la extensión */
  }
}
export function cambiarIdioma(v) {
  idioma.value = v
  try {
    chrome.storage.local.set({ 'cartera:idioma': v })
  } catch (e) {
    /* nada */
  }
}
