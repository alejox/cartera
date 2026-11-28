export const uid = () =>
  crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)

const dos = (n) => String(n).padStart(2, '0')
export const aISO = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
export const hoy = () => aISO(new Date())
export const deISO = (s) => {
  const [a, m, d] = String(s).split('-').map(Number)
  return new Date(a, m - 1, d)
}
export const sumarDias = (s, n) => {
  const d = deISO(s)
  d.setDate(d.getDate() + Number(n || 0))
  return aISO(d)
}
export const difDias = (a, b) => Math.round((deISO(a) - deISO(b)) / 864e5)
export const fechaCorta = (s) => (s ? deISO(s).toLocaleDateString('es', { day: 'numeric', month: 'short' }) : '')
export const fechaLarga = (s) =>
  s ? deISO(s).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }) : ''

// "vence en 2 días", "venció ayer"...
export function plazo(fecha) {
  const d = difDias(fecha, hoy())
  if (d === 0) return 'vence hoy'
  if (d === 1) return 'vence mañana'
  if (d > 1) return `vence en ${d} días`
  if (d === -1) return 'venció ayer'
  return `venció hace ${-d} días`
}

const SIN_DECIMALES = ['COP', 'CLP', 'PYG', 'ARS', 'VES']
export function dinero(n, moneda = 'COP') {
  try {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: moneda,
      maximumFractionDigits: SIN_DECIMALES.includes(moneda) ? 0 : 2,
    }).format(Number(n) || 0)
  } catch (e) {
    return '$' + (Number(n) || 0)
  }
}

// Deja solo dígitos y antepone el indicativo del país cuando falta.
export function telefono(crudo, prefijo = '') {
  let d = String(crudo || '').replace(/\D/g, '').replace(/^00/, '')
  if (!d) return ''
  if (prefijo && d.length <= 10) d = prefijo + d.replace(/^0+/, '')
  return d
}

export const telefonoBonito = (t) => (t ? '+' + t : 'Sin número')

export const esSensible = (campo) => /contrase|clave|pin|password|pass\b|token/i.test(campo)

export const listaDe = (texto) =>
  String(texto || '')
    .split(/[,;|\n]/)
    .map((x) => x.trim())
    .filter(Boolean)

export function rellenar(texto, valores) {
  return String(texto || '').replace(/\{(\w+)\}/g, (todo, clave) => (valores[clave] != null ? valores[clave] : todo))
}

// ---------- CSV ----------
export function leerCSV(texto) {
  texto = String(texto || '').replace(/^﻿/, '')
  const primera = texto.split(/\r?\n/)[0] || ''
  const sep = (primera.match(/;/g) || []).length > (primera.match(/,/g) || []).length ? ';' : ','
  const filas = []
  let fila = []
  let celda = ''
  let comillas = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') {
        celda += '"'
        i++
      } else if (c === '"') comillas = false
      else celda += c
    } else if (c === '"') comillas = true
    else if (c === sep) {
      fila.push(celda)
      celda = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++
      fila.push(celda)
      celda = ''
      if (fila.some((x) => x !== '')) filas.push(fila)
      fila = []
    } else celda += c
  }
  fila.push(celda)
  if (fila.some((x) => x !== '')) filas.push(fila)
  return filas
}

export function aCSV(filas) {
  const celda = (v) => {
    const s = v == null ? '' : String(v)
    return /[",;\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
  }
  return '﻿' + filas.map((f) => f.map(celda).join(',')).join('\r\n')
}

export function descargar(nombre, contenido, tipo = 'text/plain') {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo + ';charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function leerArchivo(archivo) {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader()
    lector.onload = () => resolver(String(lector.result))
    lector.onerror = () => rechazar(lector.error)
    lector.readAsText(archivo)
  })
}

export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch (e) {
    return false
  }
}

// JSON con las claves ordenadas, para comparar registros sin importar el orden.
export function estable(v) {
  if (Array.isArray(v)) return '[' + v.map(estable).join(',') + ']'
  if (v && typeof v === 'object')
    return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + estable(v[k])).join(',') + '}'
  return JSON.stringify(v === undefined ? null : v)
}
