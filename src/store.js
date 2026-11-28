import { reactive } from 'vue'
import { backend, local, TABLAS } from './backend'
import { hayNube, usuarioActual, alFallar, alSincronizar, salir as salirNube, subirTodo, nube } from './nube'
import { uid, hoy, sumarDias, dinero, fechaCorta, rellenar, telefono, esSensible } from './util'

export const AJUSTES_BASE = {
  listo: false,
  negocio: '',
  numero: '',
  moneda: 'COP',
  prefijo: '57',
  diasAviso: 3,
  topeDiario: 40,
  integracion: true,
  tema: 'auto',
}

export const s = reactive({
  lista: false,
  vista: { n: 'hoy' },
  modal: null, // { tipo, ...datos }
  pregunta: null, // { texto, si, accion }
  mensaje: '',
  chat: null,
  enWa: false,
  puente: false,
  ajustes: { ...AJUSTES_BASE },
  clientes: [],
  proveedores: [],
  productos: [],
  existencias: [],
  ventas: [],
  pagos: [],
  notas: [],
  plantillas: [],
  avisos: [],
  nube: hayNube,
  usuario: null,
  sincro: 'ok',
  locales: null,
})

const limpio = (v) => JSON.parse(JSON.stringify(v))
const guardar = (tabla) => backend.guardar(tabla, limpio(s[tabla]))

let reloj
export function avisar(texto) {
  s.mensaje = texto
  clearTimeout(reloj)
  reloj = setTimeout(() => (s.mensaje = ''), 2600)
}
export const ir = (n, datos = {}) => {
  s.vista = { n, ...datos }
  window.scrollTo(0, 0)
}
export const abrir = (tipo, datos = {}) => (s.modal = { tipo, ...datos })
export const cerrar = () => (s.modal = null)
export const preguntar = (texto, si, accion) => (s.pregunta = { texto, si, accion })

// ---------- CRUD ----------
export function crear(tabla, datos) {
  const fila = { id: uid(), creado: new Date().toISOString(), ...datos }
  s[tabla].push(fila)
  guardar(tabla)
  return fila
}
export function editar(tabla, id, cambios) {
  const fila = s[tabla].find((x) => x.id === id)
  if (fila) {
    Object.assign(fila, cambios)
    guardar(tabla)
  }
  return fila
}
export function borrar(tabla, id) {
  const i = s[tabla].findIndex((x) => x.id === id)
  if (i < 0) return
  s[tabla].splice(i, 1)
  guardar(tabla)
}
export function reemplazar(tabla, filas) {
  s[tabla] = filas
  guardar(tabla)
}
export function guardarAjustes(cambios) {
  Object.assign(s.ajustes, cambios)
  const hecho = Promise.resolve(backend.guardar('ajustes', limpio(s.ajustes)))
  if (s.ajustes.listo) {
    guardar('plantillas')
    hecho.then(escucharCambios, () => {})
  }
}
export function borrarCliente(id) {
  for (const t of ['ventas', 'pagos', 'notas']) {
    s[t] = s[t].filter((x) => x.cliente_id !== id)
    guardar(t)
  }
  borrar('clientes', id)
}

// ---------- Consultas ----------
export const porId = (tabla, id) => s[tabla].find((x) => x.id === id)
export const m = (n) => dinero(n, s.ajustes.moneda)

export function saldo(clienteId) {
  let total = 0
  for (const v of s.ventas) if (v.cliente_id === clienteId && v.estado !== 'cancelada') total += Number(v.precio) || 0
  for (const p of s.pagos) if (p.cliente_id === clienteId) total -= Number(p.monto) || 0
  return Math.round(total * 100) / 100
}
export function cuposUsados(existenciaId) {
  let n = 0
  for (const v of s.ventas)
    if (v.existencia_id === existenciaId && (v.estado === 'activa' || v.estado === 'entregada')) n += Number(v.cantidad) || 1
  return n
}
export const cuposLibres = (e) => (Number(e.cupos) || 0) - cuposUsados(e.id)

export function todasLasEtiquetas() {
  const set = new Set()
  for (const c of s.clientes) for (const e of c.etiquetas || []) set.add(e)
  return [...set].sort((a, b) => a.localeCompare(b))
}
export function todosLosOrigenes() {
  const set = new Set()
  for (const c of s.clientes) for (const o of String(c.origen || '').split(',')) if (o.trim()) set.add(o.trim())
  return [...set].sort()
}

export function buscarPorTelefono(tel) {
  const t = telefono(tel)
  if (!t) return null
  return s.clientes.find((c) => c.telefono && (c.telefono === t || c.telefono.endsWith(t) || t.endsWith(c.telefono))) || null
}

// Cliente que corresponde al chat abierto en WhatsApp Web.
export function clienteDelChat() {
  const chat = s.chat
  if (!chat || chat.grupo) return null
  if (chat.telefono) return buscarPorTelefono(chat.telefono)
  const nombre = (chat.nombre || '').trim().toLowerCase()
  return nombre ? s.clientes.find((c) => (c.nombre || '').trim().toLowerCase() === nombre) || null : null
}

// ---------- Ventas ----------
export function nombreProducto(v) {
  const p = porId('productos', v.producto_id)
  return p ? p.nombre : v.descripcion || 'Venta'
}

// Renovar crea un periodo nuevo y cierra el anterior, para conservar el historial.
export function renovar(venta, { dias, precio, pago }) {
  const base = venta.vence_el && venta.vence_el > hoy() ? venta.vence_el : hoy()
  editar('ventas', venta.id, { estado: 'renovada' })
  const nueva = crear('ventas', {
    cliente_id: venta.cliente_id,
    producto_id: venta.producto_id,
    existencia_id: venta.existencia_id || null,
    cantidad: venta.cantidad || 1,
    precio: Number(precio) || 0,
    fecha: hoy(),
    vence_el: sumarDias(base, dias),
    estado: 'activa',
    datos: { ...(venta.datos || {}) },
    notas: venta.notas || '',
    renueva: venta.id,
  })
  if (Number(pago) > 0)
    crear('pagos', { cliente_id: venta.cliente_id, venta_id: nueva.id, monto: Number(pago), fecha: hoy(), metodo: '', nota: 'Renovación' })
  return nueva
}

export function datosDeVenta(v) {
  const e = v.existencia_id ? porId('existencias', v.existencia_id) : null
  return { ...((e && e.datos) || {}), ...(v.datos || {}) }
}

// ---------- Mensajes ----------
export const PLANTILLAS_BASE = [
  { clave: 'vence', nombre: 'Aviso de vencimiento', texto: 'Hola {nombre}, tu {producto} vence el {vence}. ¿Te lo renuevo?' },
  { clave: 'cobro', nombre: 'Recordatorio de pago', texto: 'Hola {nombre}, te recuerdo el saldo pendiente de {saldo}. ¡Gracias!' },
  { clave: 'datos', nombre: 'Entrega de datos', texto: 'Hola {nombre}, estos son los datos de tu {producto}:\n{datos}\nVence el {vence}.' },
  {
    clave: 'cambio',
    nombre: 'Cambio de número',
    texto: 'Hola {nombre}, te escribimos de {negocio}. Desde ahora atendemos por un solo número: {numero}. Guárdalo y respóndenos OK para confirmar.',
  },
]

export function textoPlantilla(clave) {
  const p = s.plantillas.find((x) => x.clave === clave) || PLANTILLAS_BASE.find((x) => x.clave === clave)
  return p ? p.texto : ''
}

export function armarMensaje(texto, { cliente, venta } = {}) {
  const valores = {
    nombre: cliente ? (cliente.nombre || '').split(' ')[0] : '',
    negocio: s.ajustes.negocio || '',
    numero: s.ajustes.numero || '',
    saldo: cliente ? m(saldo(cliente.id)) : '',
  }
  if (venta) {
    valores.producto = nombreProducto(venta)
    valores.vence = venta.vence_el ? fechaCorta(venta.vence_el) : ''
    valores.datos = Object.entries(datosDeVenta(venta))
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n')
  }
  return rellenar(texto, valores)
}

export { esSensible }

// ---------- Arranque ----------
let escuchando = false
function escucharCambios() {
  if (escuchando || (hayNube && !nube.negocioId)) return
  escuchando = true
  backend.alCambiar((tabla, valor) => {
    if (tabla === 'ajustes') {
      if (valor) s.ajustes = { ...AJUSTES_BASE, ...valor }
    } else if (TABLAS.includes(tabla) && JSON.stringify(valor || []) !== JSON.stringify(s[tabla])) {
      s[tabla] = valor || []
    }
  })
}

export async function iniciar() {
  s.lista = false
  if (hayNube) {
    alFallar((e) => {
      s.sincro = 'error'
      avisar('No se pudo guardar en la nube: ' + (e.message || e))
    })
    alSincronizar((estado) => {
      if (s.sincro !== 'error' || estado === 'ok') s.sincro = estado
    })
    s.usuario = await usuarioActual().catch(() => null)
    if (!s.usuario) {
      s.lista = true
      return
    }
  }
  const datos = await backend.cargar()
  for (const t of TABLAS) s[t] = datos[t]
  s.ajustes = { ...AJUSTES_BASE, ...(datos.ajustes || {}) }
  if (!s.plantillas.length) {
    s.plantillas = PLANTILLAS_BASE.map((p) => ({ id: uid(), ...p }))
    if (s.ajustes.listo) guardar('plantillas')
  }
  if (hayNube && !s.ajustes.listo) {
    const previos = await local.cargar().catch(() => null)
    s.locales = previos && previos.clientes.length ? previos : null
  }
  escuchando = false
  escucharCambios()
  s.lista = true
}

export async function subirLocales() {
  const datos = s.locales
  await subirTodo({ ...datos, ajustes: { ...AJUSTES_BASE, ...(datos.ajustes || {}), listo: true } })
  s.locales = null
  await iniciar()
}

export async function cerrarSesion() {
  await salirNube()
  for (const t of TABLAS) s[t] = []
  s.ajustes = { ...AJUSTES_BASE }
  s.usuario = null
  s.vista = { n: 'hoy' }
  escuchando = false
}

// ---------- Respaldo ----------
export function respaldo() {
  const datos = { version: 1, exportado: new Date().toISOString(), ajustes: limpio(s.ajustes) }
  for (const t of TABLAS) datos[t] = limpio(s[t])
  return JSON.stringify(datos, null, 2)
}
export function restaurar(texto) {
  const datos = JSON.parse(texto)
  if (!datos || !Array.isArray(datos.clientes)) throw new Error('El archivo no es un respaldo de Cartera')
  for (const t of TABLAS) {
    s[t] = Array.isArray(datos[t]) ? datos[t] : []
    guardar(t)
  }
  guardarAjustes({ ...AJUSTES_BASE, ...(datos.ajustes || {}), listo: true })
}
export async function borrarTodo() {
  await backend.borrarTodo()
  for (const t of TABLAS) s[t] = []
  s.ajustes = { ...AJUSTES_BASE }
  s.plantillas = PLANTILLAS_BASE.map((p) => ({ id: uid(), ...p }))
  guardar('plantillas')
  s.vista = { n: 'hoy' }
}

// ---------- Importación de contactos ----------
// filas: [{ nombre, telefono, etiquetas[], tipo, origen, notas }]
export function importarClientes(filas) {
  let nuevos = 0
  let actualizados = 0
  let sinNumero = 0
  for (const f of filas) {
    const tel = telefono(f.telefono, s.ajustes.prefijo)
    if (!tel) {
      sinNumero++
      continue
    }
    const existente = buscarPorTelefono(tel)
    if (existente) {
      existente.etiquetas = [...new Set([...(existente.etiquetas || []), ...(f.etiquetas || [])])]
      const origenes = new Set(String(existente.origen || '').split(',').map((x) => x.trim()).filter(Boolean))
      if (f.origen) origenes.add(f.origen)
      existente.origen = [...origenes].join(', ')
      if (f.tipo === 'distribuidor') existente.tipo = 'distribuidor'
      if (!existente.nombre && f.nombre) existente.nombre = f.nombre
      actualizados++
    } else {
      s.clientes.push({
        id: uid(),
        creado: new Date().toISOString(),
        nombre: f.nombre || '+' + tel,
        telefono: tel,
        tipo: f.tipo === 'distribuidor' ? 'distribuidor' : 'cliente',
        etiquetas: [...new Set(f.etiquetas || [])],
        origen: f.origen || '',
        notas: f.notas || '',
      })
      nuevos++
    }
  }
  guardar('clientes')
  return { nuevos, actualizados, sinNumero }
}

// Productos de ejemplo según el tipo de negocio, para no empezar en blanco.
export function cargarEjemplo(tipo) {
  const ejemplos = {
    suscripciones: [
      { nombre: 'Plan mensual', tipo: 'suscripcion', precio: 15000, duracion_dias: 30, campos_unidad: ['Correo', 'Contraseña'], campos_venta: ['Perfil', 'PIN'] },
    ],
    productos: [
      { nombre: 'Camiseta básica', tipo: 'producto', precio: 45000, duracion_dias: 0, campos_unidad: [], campos_venta: ['Talla', 'Color'] },
    ],
    servicios: [
      { nombre: 'Servicio por hora', tipo: 'servicio', precio: 60000, duracion_dias: 0, campos_unidad: [], campos_venta: [] },
    ],
  }
  const lista = tipo === 'mixto' ? [...ejemplos.suscripciones, ...ejemplos.productos, ...ejemplos.servicios] : ejemplos[tipo] || []
  for (const p of lista) crear('productos', { ...p, ejemplo: true })
}
