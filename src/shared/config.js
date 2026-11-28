// Configuración común de la extensión.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || ''
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || ''
export const URL_LICENCIA = SUPABASE_URL ? SUPABASE_URL + '/functions/v1/validate-license' : ''
export const SOPORTE = { correo: 'alejoxcode@gmail.com' }
export const VERSION = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest ? chrome.runtime.getManifest().version : 'dev'
