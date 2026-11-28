// Valida la licencia (o la prueba) de un número de WhatsApp en un dispositivo
// y devuelve un token firmado (ES256) que la extensión verifica con la llave pública.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const DIA = 86400000
const TOLERANCIA_MS = 3 * DIA // la extensión puede seguir sin conexión hasta 72 h

function llaveServicio(): string {
  const directa = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (directa) return directa
  try {
    const secretas = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}')
    return Object.values(secretas)[0] as string
  } catch {
    return ''
  }
}
const sb = createClient(Deno.env.get('SUPABASE_URL')!, llaveServicio(), { auth: { persistSession: false } })

const b64url = (datos: Uint8Array | string) => {
  const bytes = typeof datos === 'string' ? new TextEncoder().encode(datos) : datos
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

let llave: CryptoKey | null = null
async function firmar(carga: Record<string, unknown>): Promise<string> {
  if (!llave) {
    const { data, error } = await sb.rpc('llave_licencias')
    if (error || !data) throw new Error('Falta la llave de firma')
    llave = await crypto.subtle.importKey('jwk', data, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  }
  const cuerpo = b64url(JSON.stringify({ alg: 'ES256', typ: 'JWT' })) + '.' + b64url(JSON.stringify(carga))
  const firma = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, llave, new TextEncoder().encode(cuerpo))
  return cuerpo + '.' + b64url(new Uint8Array(firma))
}

const responder = (datos: unknown, estado = 200) =>
  new Response(JSON.stringify(datos), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } })

async function conToken(r: Record<string, unknown>, numero: string, huella: string) {
  const ahora = Date.now()
  const token = await firmar({
    sub: numero,
    fp: huella,
    estado: r.estado,
    plan: r.plan,
    funciones: r.funciones,
    vence: r.vence,
    iat: Math.floor(ahora / 1000),
    exp: Math.floor((ahora + TOLERANCIA_MS) / 1000),
  })
  return responder({ ...r, token, validado_en: new Date(ahora).toISOString() })
}

async function porLicencia(lic: any, numero: string, huella: string, nombre: string) {
  const { data: plan } = await sb.from('plans').select('id, nombre, funciones').eq('id', lic.plan_id).single()
  const vence = new Date(lic.ends_at).getTime()
  if (lic.status === 'activa' && vence < Date.now()) {
    await sb.from('licenses').update({ status: 'vencida' }).eq('id', lic.id)
    lic.status = 'vencida'
  }
  if (lic.status !== 'activa') return responder({ estado: lic.status, plan: plan?.id, vence: lic.ends_at })
  if (lic.wa_number && lic.wa_number !== numero) return responder({ estado: 'otro_numero' })
  if (!lic.wa_number) await sb.from('licenses').update({ wa_number: numero }).eq('id', lic.id)

  const { data: dispositivos } = await sb.from('license_devices').select('id, device_fingerprint, nombre, last_seen_at').eq('license_id', lic.id)
  const propio = (dispositivos || []).find((d: any) => d.device_fingerprint === huella)
  if (propio) {
    await sb.from('license_devices').update({ last_seen_at: new Date().toISOString(), wa_number: numero }).eq('id', propio.id)
  } else if ((dispositivos || []).length >= lic.max_devices) {
    return responder({
      estado: 'limite_dispositivos',
      maximo: lic.max_devices,
      dispositivos: (dispositivos || []).map((d: any) => ({ nombre: d.nombre, visto: d.last_seen_at })),
    })
  } else {
    await sb.from('license_devices').insert({ license_id: lic.id, wa_number: numero, device_fingerprint: huella, nombre })
  }
  return conToken(
    { estado: 'activa', plan: plan?.id, plan_nombre: plan?.nombre, funciones: plan?.funciones || [], vence: lic.ends_at, clave_final: String(lic.clave).slice(-4) },
    numero,
    huella
  )
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return responder({ error: 'metodo' }, 405)
  let cuerpo: any
  try {
    cuerpo = await req.json()
  } catch {
    return responder({ error: 'json' }, 400)
  }
  const numero = String(cuerpo.wa_number || '').replace(/\D/g, '')
  const huella = String(cuerpo.fingerprint || '').slice(0, 100)
  const nombre = String(cuerpo.device_name || 'Navegador').slice(0, 60)
  const clave = String(cuerpo.clave || '').trim().toUpperCase()
  const administrar = cuerpo.accion === 'dispositivos' || cuerpo.accion === 'desvincular'
  if (administrar ? !clave : numero.length < 8 || huella.length < 8) return responder({ error: 'datos' }, 400)

  try {
    // Administrar licencia: ver y desvincular dispositivos con la clave.
    if (cuerpo.accion === 'dispositivos' || cuerpo.accion === 'desvincular') {
      const { data: lic } = await sb.from('licenses').select('id, max_devices, ends_at, plan_id, status').eq('clave', clave).maybeSingle()
      if (!lic) return responder({ estado: 'invalida' })
      if (cuerpo.accion === 'desvincular') {
        await sb.from('license_devices').delete().eq('license_id', lic.id).eq('id', String(cuerpo.dispositivo_id || ''))
      }
      const { data: lista } = await sb.from('license_devices').select('id, nombre, device_fingerprint, last_seen_at, creado_en').eq('license_id', lic.id).order('creado_en')
      return responder({
        estado: lic.status,
        plan: lic.plan_id,
        vence: lic.ends_at,
        maximo: lic.max_devices,
        dispositivos: (lista || []).map((d: any) => ({ id: d.id, nombre: d.nombre, visto: d.last_seen_at, este: d.device_fingerprint === huella })),
      })
    }

    // 1. Clave escrita por el usuario.
    if (clave) {
      const { data: lic } = await sb.from('licenses').select('*').eq('clave', clave).maybeSingle()
      if (!lic) return responder({ estado: 'invalida' })
      return await porLicencia(lic, numero, huella, nombre)
    }
    // 2. Licencia ya ligada a este número (otro dispositivo o renovación).
    const { data: ligadas } = await sb
      .from('licenses')
      .select('*')
      .eq('wa_number', numero)
      .eq('status', 'activa')
      .order('ends_at', { ascending: false })
      .limit(1)
    if (ligadas && ligadas[0]) return await porLicencia(ligadas[0], numero, huella, nombre)

    // 3. Prueba gratis, una sola vez por número.
    const { data: planPrueba } = await sb.from('plans').select('dias, funciones').eq('id', 'prueba').single()
    let { data: prueba } = await sb.from('trials').select('*').eq('wa_number', numero).maybeSingle()
    if (!prueba) {
      const fin = new Date(Date.now() + (planPrueba?.dias || 7) * DIA).toISOString()
      const { data } = await sb.from('trials').insert({ wa_number: numero, device_fingerprint: huella, ends_at: fin }).select().single()
      prueba = data
    }
    const restante = new Date(prueba.ends_at).getTime() - Date.now()
    if (restante <= 0) return responder({ estado: 'prueba_vencida', vence: prueba.ends_at })
    return await conToken(
      { estado: 'prueba', plan: 'prueba', funciones: planPrueba?.funciones || [], vence: prueba.ends_at, dias_restantes: Math.ceil(restante / DIA) },
      numero,
      huella
    )
  } catch (e) {
    return responder({ error: 'interno', detalle: String((e as Error).message || e) }, 500)
  }
})
