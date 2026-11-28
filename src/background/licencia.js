// Licencia en el service worker: valida contra Supabase, guarda el resultado
// firmado y lo renueva una vez al día. Sin conexión, el token sigue sirviendo
// hasta 72 horas desde la última validación.
import { URL_LICENCIA, SUPABASE_KEY } from '../shared/config'
import { CLAVE, verificarToken } from '../shared/licencia'

async function huella() {
  const r = await chrome.storage.local.get('cartera:huella')
  if (r['cartera:huella']) return r['cartera:huella']
  const nueva = crypto.randomUUID()
  await chrome.storage.local.set({ 'cartera:huella': nueva })
  return nueva
}

function nombreDispositivo() {
  const p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || ''
  const so = /mac/i.test(p) ? 'Mac' : /win/i.test(p) ? 'Windows' : /linux|cros/i.test(p) ? 'Linux' : p || 'equipo'
  return 'Chrome en ' + so
}

async function numeroActual() {
  const r = await chrome.storage.local.get('cartera:wa')
  return (r['cartera:wa'] && r['cartera:wa'].numero) || ''
}

async function llamar(cuerpo) {
  if (!URL_LICENCIA) return { error: 'sin-servidor' }
  try {
    const res = await fetch(URL_LICENCIA, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
      body: JSON.stringify(cuerpo),
    })
    return await res.json()
  } catch (e) {
    return { error: 'red' }
  }
}

// Guarda solo respuestas con token válido para este número y este equipo.
async function guardar(r, numero, fp) {
  if (r.token) {
    const carga = await verificarToken(r.token)
    if (!carga || carga.sub !== numero || carga.fp !== fp) return { error: 'token-invalido' }
  }
  await chrome.storage.local.set({ [CLAVE]: { ...r, numero, revisado_en: new Date().toISOString() } })
  return r
}

export async function validar() {
  const numero = await numeroActual()
  if (!numero) return { error: 'sin_numero' }
  const fp = await huella()
  const r = await llamar({ wa_number: numero, fingerprint: fp, device_name: nombreDispositivo() })
  if (r.error) return r // sin conexión: se conserva lo anterior
  return guardar(r, numero, fp)
}

export async function activar(clave) {
  const numero = await numeroActual()
  if (!numero) return { error: 'sin_numero' }
  const fp = await huella()
  const r = await llamar({ wa_number: numero, fingerprint: fp, device_name: nombreDispositivo(), clave })
  if (r.error) return r
  if (r.estado !== 'activa') return r // clave rechazada: no se pisa la prueba vigente
  return guardar(r, numero, fp)
}

export async function dispositivos(clave, desvincularId) {
  const r = await llamar({ accion: desvincularId ? 'desvincular' : 'dispositivos', clave, dispositivo_id: desvincularId, fingerprint: await huella() })
  return r
}

export async function planes() {
  if (!URL_LICENCIA) return []
  try {
    const base = URL_LICENCIA.replace('/functions/v1/validate-license', '')
    const res = await fetch(base + '/rest/v1/plans?select=id,nombre,precio_usd,intervalo,dias&activo=eq.true&order=orden', {
      headers: { apikey: SUPABASE_KEY },
    })
    return await res.json()
  } catch (e) {
    return []
  }
}

export async function novedades(version) {
  if (!URL_LICENCIA) return null
  try {
    const base = URL_LICENCIA.replace('/functions/v1/validate-license', '')
    const res = await fetch(base + '/rest/v1/release_notes?select=*&version=eq.' + encodeURIComponent(version), { headers: { apikey: SUPABASE_KEY } })
    const filas = await res.json()
    return filas[0] || null
  } catch (e) {
    return null
  }
}
