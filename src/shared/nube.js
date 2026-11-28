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
let ajustesSubidos = ''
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
      .select('id, datos, borrado, actualizado_en')
      .eq('negocio_id', negocioId)
      .range(desde, desde + 999)
    if (error) throw error
    filas.push(...data)
    if (data.length < 1000) break
  }
  return filas
}

const marca = (fila) => (fila && fila.actualizado) || ''

export const nube = {
  get negocioId() {
    return negocioId
  },

  // Une lo local con lo de la cuenta. Gana la versión más reciente de cada
  // registro; lo borrado en un lado se borra en el otro. Devuelve el resultado.
  async fusionar(local) {
    const { data: miembro, error } = await sb.from('miembros').select('negocio_id').order('creado_en').limit(1)
    if (error) throw error
    negocioId = miembro[0] ? miembro[0].negocio_id : null
    let ajustes = local.ajustes
    if (negocioId) {
      const { data: neg, error: e2 } = await sb.from('negocios').select('nombre, ajustes, plan').eq('id', negocioId).single()
      if (e2) throw e2
      const remotos = { ...neg.ajustes, negocio: neg.ajustes.negocio || neg.nombre, listo: true }
      ajustes = local.ajustes && local.ajustes.listo ? { ...remotos, ...local.ajustes } : remotos
      ajustesSubidos = estable(neg.ajustes)
    }
    if (ajustes && ajustes.listo) await guardarAjustes(ajustes)
    if (!negocioId) return { ...local, ajustes }

    const salida = { ajustes, borrados: {} }
    const remotas = await Promise.all(TABLAS.map(todas))
    for (const [i, t] of TABLAS.entries()) {
      const L = new Map((local[t] || []).map((f) => [f.id, f]))
      const R = new Map(remotas[i].map((f) => [f.id, f]))
      const lapidas = (local.borrados && local.borrados[t]) || {}
      const resultado = []
      const subir = []
      const quitar = []
      for (const id of new Set([...L.keys(), ...R.keys(), ...Object.keys(lapidas)])) {
        const l = L.get(id)
        const r = R.get(id)
        const tr = r ? marca(r.datos) || r.actualizado_en : ''
        if (r && r.borrado) {
          if (l && marca(l) > r.actualizado_en) {
            resultado.push(l)
            subir.push(l)
          }
        } else if (lapidas[id] && (!r || lapidas[id] >= tr)) {
          if (r) quitar.push(id)
        } else if (l && r) {
          if (marca(l) > tr) {
            resultado.push(l)
            subir.push(l)
          } else resultado.push(r.datos)
        } else if (l) {
          resultado.push(l)
          subir.push(l)
        } else if (r) resultado.push(r.datos)
      }
      for (let k = 0; k < subir.length; k += 500) {
        const { error: e } = await sb
          .from(t)
          .upsert(subir.slice(k, k + 500).map((f) => ({ negocio_id: negocioId, id: f.id, datos: f, borrado: false })))
        if (e) throw e
      }
      if (quitar.length) {
        const { error: e } = await sb.from(t).update({ borrado: true }).eq('negocio_id', negocioId).in('id', quitar)
        if (e) throw e
      }
      salida[t] = resultado
      ultimo[t] = new Map(resultado.map((f) => [f.id, estable(f)]))
    }
    return salida
  },

  // Recibe la tabla completa y sube solo lo que cambió.
  guardar(tabla, valor) {
    if (!negocioId && tabla !== 'ajustes') return cola
    if (tabla === 'ajustes') return encolar(() => guardarAjustes(valor))
    const antes = ultimo[tabla] || new Map()
    const ahora = new Map(valor.map((f) => [f.id, estable(f)]))
    const subir = valor.filter((f) => antes.get(f.id) !== ahora.get(f.id))
    const quitar = [...antes.keys()].filter((id) => !ahora.has(id))
    ultimo[tabla] = ahora
    if (!subir.length && !quitar.length) return cola
    return encolar(async () => {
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

  get listo() {
    return !!negocioId
  },

  async borrarTodo() {
    await cola
    if (!negocioId) return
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

async function guardarAjustes(ajustes) {
  const { plan, ...resto } = ajustes || {}
  const json = estable(resto)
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

