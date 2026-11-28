// Resumen liviano de los clientes que lee la integración dentro de WhatsApp Web,
// y acciones que llegan desde ahí (botones Venta, Pago, Nota, Ficha).
import { watch } from 'vue'
import { s, saldo, ir, abrir } from './store'
import { enExtension } from './wa'

function armar() {
  const vence = {}
  for (const v of s.ventas)
    if (v.estado === 'activa' && v.vence_el && (!vence[v.cliente_id] || v.vence_el < vence[v.cliente_id])) vence[v.cliente_id] = v.vence_el
  return {
    activo: s.ajustes.integracion !== false && !!s.ajustes.listo,
    moneda: s.ajustes.moneda,
    diasAviso: Number(s.ajustes.diasAviso) || 3,
    clientes: s.clientes.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      telefono: c.telefono,
      tipo: c.tipo,
      etiquetas: c.etiquetas || [],
      saldo: saldo(c.id),
      vence: vence[c.id] || null,
    })),
  }
}

function atender(a) {
  if (!a || Date.now() - (a.en || 0) > 60000) return
  chrome.storage.local.remove('cartera:accion')
  if (a.tipo === 'ir') ir(a.vista, a.modulo ? { modulo: a.modulo, fase: a.fase } : {})
  else if (a.tipo === 'ficha') ir('cliente', { id: a.clienteId })
  else if (a.tipo === 'cliente') abrir('cliente', { nombre: a.nombre, telefono: a.telefono })
  else if (['venta', 'pago', 'nota'].includes(a.tipo)) abrir(a.tipo, a.clienteId ? { clienteId: a.clienteId } : {})
}

export function iniciarIndice() {
  if (!enExtension) return
  let reloj
  watch(
    () => [s.clientes, s.ventas, s.pagos, s.ajustes],
    () => {
      clearTimeout(reloj)
      reloj = setTimeout(() => chrome.storage.local.set({ 'cartera:indice': s.lista ? JSON.parse(JSON.stringify(armar())) : null }), 400)
    },
    { deep: true, immediate: true }
  )
  chrome.storage.local.get('cartera:accion').then((r) => atender(r['cartera:accion']))
  chrome.storage.onChanged.addListener((cambios, area) => {
    if (area === 'local' && cambios['cartera:accion'] && cambios['cartera:accion'].newValue) atender(cambios['cartera:accion'].newValue)
  })
}
