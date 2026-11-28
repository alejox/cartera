// Backend en Supabase. Mantiene la misma forma que el local (cargar, guardar,
// borrarTodo, alCambiar) y además maneja la sesión y el negocio.
import { createClient } from '@supabase/supabase-js'
import { TABLAS } from './tablas'
import { estable } from './util'

const URL_SB = import.meta.env.VITE_SUPABASE_URL
const LLAVE = import.meta.env.VITE_SUPABASE_KEY
export const hayNube = !!(URL_SB && LLAVE)

export const sb = hayNube
  ? createClient(URL_SB, LLAVE, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'cartera-sesion' },
    })
  : null

let negocioId = null
let canal = null
const ultimo = {} // tabla -> Map(id -> json) de lo último sincronizado
let cola = Promise.resolve()
let alError = () => {}
let alEstado = () => {}
let pendientes = 0

export const alFallar = (fn) => (alError = fn)
export const alSincronizar = (fn) => (alEstado = fn)

function encolar(trabajo) {
  pendientes++
  alEstado('guardando')
  cola = cola
    .then(trabajo)
    .catch((e) => alError(e))
    .finally(() => {
      pendientes--
      if (!pendientes) alEstado('ok')
    })
  return cola
}

// ---------- Sesión ----------
export async function usuarioActual() {
  const { data } = await sb.auth.getSession()
  return data.session ? data.session.user : null
}
export async function entrar(correo, clave) {
  const { data, error } = await sb.auth.signInWithPassword({ email: correo, password: clave })
  if (error) throw traducir(error)
  return data.user
}
export async function registrarse(correo, clave) {
  const { data, error } = await sb.auth.signUp({ email: correo, password: clave })
  if (error) throw traducir(error)
  return { usuario: data.user, conSesion: !!data.session }
}
export async function recuperar(correo) {
  const { error } = await sb.auth.resetPasswordForEmail(correo)
  if (error) throw traducir(error)
}
export async function salir() {
  if (canal) sb.removeChannel(canal)
  canal = null
  negocioId = null
  await sb.auth.signOut()
}

function traducir(e) {
  const m = String(e.message || e)
  const mapa = [
    [/invalid login/i, 'Correo o contraseña incorrectos'],
    [/email not confirmed/i, 'Confirma tu correo con el enlace que te enviamos'],
    [/already registered|already been registered/i, 'Ese correo ya tiene cuenta. Inicia sesión'],
    [/password should be at least/i, 'La contraseña debe tener al menos 6 caracteres'],
    [/rate limit|too many/i, 'Demasiados intentos. Espera un momento'],
    [/invalid email|unable to validate email/i, 'Ese correo no es válido'],
    [/failed to fetch|network/i, 'Sin conexión. Revisa tu internet'],
  ]
  for (const [re, texto] of mapa) if (re.test(m)) return new Error(texto)
  return new Error(m)
}

// ---------- Datos ----------
async function todas(tabla) {
  const filas = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await sb
      .from(tabla)
      .select('id, datos')
      .eq('negocio_id', negocioId)
      .eq('borrado', false)
      .range(desde, desde + 999)
    if (error) throw error
    filas.push(...data)
    if (data.length < 1000) break
  }
  return filas
}

export const nube = {
  get negocioId() {
    return negocioId
  },
  async cargar() {
    const { data: miembro, error } = await sb.from('miembros').select('negocio_id').order('creado_en').limit(1)
    if (error) throw error
    negocioId = miembro[0] ? miembro[0].negocio_id : null
    const datos = { ajustes: null }
    for (const t of TABLAS) datos[t] = []
    if (!negocioId) return datos
    const { data: neg, error: e2 } = await sb.from('negocios').select('nombre, ajustes, plan').eq('id', negocioId).single()
    if (e2) throw e2
    datos.ajustes = { ...neg.ajustes, negocio: neg.ajustes.negocio || neg.nombre, plan: neg.plan, listo: true }
    const resultados = await Promise.all(TABLAS.map(todas))
    TABLAS.forEach((t, i) => {
      datos[t] = resultados[i].map((f) => f.datos)
      ultimo[t] = new Map(resultados[i].map((f) => [f.id, estable(f.datos)]))
    })
    return datos
  },

  // Recibe la tabla completa y sube solo lo que cambió.
  guardar(tabla, valor) {
    if (tabla === 'ajustes') return encolar(() => guardarAjustes(valor))
    const antes = ultimo[tabla] || new Map()
    const ahora = new Map(valor.map((f) => [f.id, estable(f)]))
    const subir = valor.filter((f) => antes.get(f.id) !== ahora.get(f.id))
    const quitar = [...antes.keys()].filter((id) => !ahora.has(id))
    ultimo[tabla] = ahora
    if (!subir.length && !quitar.length) return cola
    return encolar(async () => {
      if (!negocioId) throw new Error('Primero crea tu negocio')
      for (let i = 0; i < subir.length; i += 500) {
        const { error } = await sb
          .from(tabla)
          .upsert(subir.slice(i, i + 500).map((f) => ({ negocio_id: negocioId, id: f.id, datos: f, borrado: false })))
        if (error) throw error
      }
      if (quitar.length) {
        const { error } = await sb.from(tabla).update({ borrado: true }).eq('negocio_id', negocioId).in('id', quitar)
        if (error) throw error
      }
    })
  },

  async borrarTodo() {
    await cola
    for (const t of TABLAS) {
      const { error } = await sb.from(t).update({ borrado: true }).eq('negocio_id', negocioId)
      if (error) throw error
      ultimo[t] = new Map()
    }
  },

  // Cambios hechos desde otro dispositivo o ventana.
  alCambiar(fn) {
    if (!negocioId) return
    if (canal) sb.removeChannel(canal)
    canal = sb.channel('cartera-' + negocioId)
    for (const t of TABLAS)
      canal.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: `negocio_id=eq.${negocioId}` }, (p) => {
        const fila = p.new && p.new.id ? p.new : null
        if (!fila) return
        const mapa = ultimo[t] || (ultimo[t] = new Map())
        const json = estable(fila.datos)
        if (fila.borrado) {
          if (!mapa.has(fila.id)) return
          mapa.delete(fila.id)
        } else {
          if (mapa.get(fila.id) === json) return
          mapa.set(fila.id, json)
        }
        fn(t, [...mapa.values()].map((x) => JSON.parse(x)))
      })
    canal.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'negocios', filter: `id=eq.${negocioId}` }, (p) => {
      if (p.new && p.new.ajustes) fn('ajustes', { ...p.new.ajustes, plan: p.new.plan, listo: true })
    })
    canal.subscribe()
  },
}

let ajustesSubidos = ''
async function guardarAjustes(ajustes) {
  const { plan, ...resto } = ajustes || {}
  const json = JSON.stringify(resto)
  if (json === ajustesSubidos) return
  if (!negocioId) {
    const { data, error } = await sb.rpc('crear_negocio', { p_nombre: resto.negocio || 'Mi negocio', p_ajustes: resto })
    if (error) throw error
    negocioId = data
  } else {
    const { error } = await sb.from('negocios').update({ nombre: resto.negocio || 'Mi negocio', ajustes: resto }).eq('id', negocioId)
    if (error) throw error
  }
  ajustesSubidos = json
}

// Sube de una vez todo lo que había en el navegador (modo local) al negocio.
export async function subirTodo(datos) {
  await encolar(() => guardarAjustes({ ...(datos.ajustes || {}), listo: true }))
  await cola
  for (const t of TABLAS) if (datos[t] && datos[t].length) nube.guardar(t, datos[t])
  await cola
}
