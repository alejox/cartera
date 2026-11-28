// Datos ficticios para probar la app sin cargar clientes reales.
import { s, crear, guardarAjustes } from './store'
import { hoy, sumarDias } from '../shared/util'

export function cargarDemo() {
  guardarAjustes({ listo: true, negocio: 'Tienda Demo', numero: '+57 300 000 0000', moneda: 'COP', prefijo: '57' })
  const p1 = crear('proveedores', { nombre: 'Proveedor A', contacto: '', notas: '' })
  const p2 = crear('proveedores', { nombre: 'Proveedor B', contacto: '', notas: '' })
  const plan = crear('productos', { nombre: 'Plan pantalla mensual', tipo: 'suscripcion', precio: 15000, duracion_dias: 30, campos_unidad: ['Correo', 'Contraseña'], campos_venta: ['Perfil', 'PIN'] })
  const anual = crear('productos', { nombre: 'Plan anual', tipo: 'suscripcion', precio: 140000, duracion_dias: 365, campos_unidad: ['Correo', 'Contraseña'], campos_venta: [] })
  const camiseta = crear('productos', { nombre: 'Camiseta estampada', tipo: 'producto', precio: 45000, duracion_dias: 0, campos_unidad: [], campos_venta: ['Talla', 'Color'] })
  const c1 = crear('existencias', { producto_id: plan.id, nombre: 'Cuenta 1', proveedor_id: p1.id, cupos: 4, costo: 30000, vence_el: sumarDias(hoy(), 2), datos: { Correo: 'cuenta1@ejemplo.com', Contraseña: 'demo-1234' }, activa: true, notas: '' })
  const c2 = crear('existencias', { producto_id: plan.id, nombre: 'Cuenta 2', proveedor_id: p2.id, cupos: 4, costo: 30000, vence_el: sumarDias(hoy(), 20), datos: { Correo: 'cuenta2@ejemplo.com', Contraseña: 'demo-5678' }, activa: true, notas: '' })
  const lote = crear('existencias', { producto_id: camiseta.id, nombre: 'Lote noviembre', proveedor_id: p2.id, cupos: 12, costo: 20000, vence_el: null, datos: {}, activa: true, notas: '' })

  const gente = [
    ['Laura Gómez', '573001112233', 'cliente', ['Cliente'], 'Línea 1'],
    ['Andrés Pérez', '573002223344', 'cliente', ['Cliente', 'VIP'], 'Línea 2'],
    ['Distribuciones Sur', '573003334455', 'distribuidor', ['Distribuidor'], 'Línea 1'],
    ['Camila Ruiz', '573004445566', 'cliente', ['Cliente'], 'Línea 3'],
    ['Jorge Medina', '573005556677', 'cliente', ['Cliente', 'Nuevo'], 'Línea 2'],
    ['Valentina Ríos', '573006667788', 'cliente', ['Cliente'], 'Línea 3'],
  ].map(([nombre, telefono, tipo, etiquetas, origen]) => crear('clientes', { nombre, telefono, tipo, etiquetas, origen, notas: '' }))
  const [laura, andres, dist, camila, jorge, vale] = gente

  const venta = (cliente, producto, existencia, precio, desdeDias, dura, datos, pagado) => {
    const fecha = sumarDias(hoy(), desdeDias)
    const v = crear('ventas', {
      cliente_id: cliente.id, producto_id: producto.id, existencia_id: existencia?.id || null, cantidad: 1, precio, fecha,
      vence_el: dura ? sumarDias(fecha, dura) : null, estado: dura ? 'activa' : 'entregada', datos, notas: '',
    })
    if (pagado) crear('pagos', { cliente_id: cliente.id, venta_id: v.id, monto: pagado, fecha, metodo: 'Nequi', nota: '' })
  }
  venta(laura, plan, c1, 15000, -29, 30, { Perfil: 'Laura', PIN: '1111' }, 15000)
  venta(andres, plan, c1, 15000, -32, 30, { Perfil: 'Andrés', PIN: '2222' }, 15000)
  venta(camila, plan, c2, 15000, -10, 30, { Perfil: 'Cami', PIN: '3333' }, 0)
  venta(jorge, plan, c2, 15000, -28, 30, { Perfil: 'Jorge', PIN: '4444' }, 10000)
  venta(vale, anual, null, 140000, -40, 365, {}, 140000)
  venta(dist, camiseta, lote, 180000, -5, 0, { Talla: 'Surtido', Color: 'Negro' }, 100000)
  crear('notas', { cliente_id: andres.id, texto: 'Preguntó por el plan anual. Ofrecerle descuento.', fecha: sumarDias(hoy(), -3), recordar_el: hoy(), hecho: false })
  return s
}
