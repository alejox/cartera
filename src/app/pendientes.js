import { computed } from 'vue'
import { s, porId, saldo, crear, abrir } from './store'
import { hoy, sumarDias } from '../shared/util'

const limite = () => sumarDias(hoy(), Number(s.ajustes.diasAviso) || 3)

export const vencimientos = computed(() =>
  s.ventas
    .filter((v) => v.estado === 'activa' && v.vence_el && v.vence_el <= limite())
    .map((v) => ({
      venta: v,
      cliente: porId('clientes', v.cliente_id),
      avisado: s.avisos.some((a) => a.venta_id === v.id && a.clave === 'vence'),
    }))
    .filter((x) => x.cliente)
    .sort((a, b) => a.venta.vence_el.localeCompare(b.venta.vence_el))
)

export const cobros = computed(() =>
  s.clientes
    .map((c) => ({
      cliente: c,
      saldo: saldo(c.id),
      avisado: s.avisos.some((a) => a.cliente_id === c.id && a.clave === 'cobro' && a.fecha === hoy()),
    }))
    .filter((x) => x.saldo > 0)
    .sort((a, b) => b.saldo - a.saldo)
)

export const recordatorios = computed(() =>
  s.notas
    .filter((n) => n.recordar_el && !n.hecho && n.recordar_el <= hoy())
    .map((n) => ({ nota: n, cliente: porId('clientes', n.cliente_id) }))
    .sort((a, b) => a.nota.recordar_el.localeCompare(b.nota.recordar_el))
)

export const cuentasProveedor = computed(() =>
  s.existencias
    .filter((e) => e.vence_el && e.vence_el <= limite() && e.activa !== false)
    .map((e) => ({ existencia: e, producto: porId('productos', e.producto_id), proveedor: porId('proveedores', e.proveedor_id) }))
    .sort((a, b) => a.existencia.vence_el.localeCompare(b.existencia.vence_el))
)

export const porHacer = computed(
  () =>
    vencimientos.value.filter((x) => !x.avisado).length +
    cobros.value.filter((x) => !x.avisado).length +
    recordatorios.value.length
)

export const avisosDeHoy = computed(() => s.avisos.filter((a) => a.fecha === hoy() && !a.omitido).length)

// Abre la ventana de mensaje; al abrir el chat se registra el aviso.
export function escribir(cliente, clave, venta = null) {
  abrir('mensaje', { clienteId: cliente.id, clave, ventaId: venta ? venta.id : null })
}

export function registrarAviso({ clienteId, clave, ventaId }) {
  crear('avisos', { cliente_id: clienteId, clave: clave || 'libre', venta_id: ventaId || null, fecha: hoy() })
}
