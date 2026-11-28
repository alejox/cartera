// Muestra datos de Cartera dentro de WhatsApp Web: etiquetas y estado en la
// lista de chats, una barra de filtros y una franja en el chat abierto.
// Solo agrega elementos visuales; no envía mensajes ni lee conversaciones.
(() => {
  if (window.__carteraOverlay) return
  window.__carteraOverlay = true

  let indice = null // { activo, moneda, diasAviso, clientes: [...] }
  let porTel = new Map()
  let porNombre = new Map()
  let titulos = {} // título visible -> teléfono (lo publica page.js)
  let filtro = ''
  let programado = false

  const norm = (t) => String(t || '').trim().toLowerCase()
  const digitos = (t) => String(t || '').replace(/\D/g, '')
  const COLORES = ['#2346c8', '#6a37b3', '#0f7a6c', '#b3541e', '#8a6d00', '#b3245f', '#3d6b1f', '#2b6f9e']
  const color = (texto) => {
    let h = 0
    for (const c of String(texto)) h = (h * 31 + c.charCodeAt(0)) >>> 0
    return COLORES[h % COLORES.length]
  }

  function dinero(n) {
    try {
      const m = (indice && indice.moneda) || 'COP'
      return new Intl.NumberFormat('es-CO', { style: 'currency', currency: m, maximumFractionDigits: ['COP', 'CLP', 'ARS'].includes(m) ? 0 : 2 }).format(n)
    } catch (e) {
      return '$' + n
    }
  }
  function dias(fecha) {
    const [a, m, d] = fecha.split('-').map(Number)
    const hoy = new Date()
    return Math.round((new Date(a, m - 1, d) - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 864e5)
  }
  function textoPlazo(fecha) {
    const d = dias(fecha)
    if (d === 0) return 'vence hoy'
    if (d === 1) return 'vence mañana'
    if (d > 1) return `vence en ${d} d`
    return d === -1 ? 'venció ayer' : `venció hace ${-d} d`
  }
  const estadoPlazo = (fecha) => {
    const d = dias(fecha)
    return d < 0 ? 'vencido' : d <= ((indice && indice.diasAviso) || 3) ? 'pronto' : 'ok'
  }

  function cargarIndice(valor) {
    indice = valor || null
    porTel = new Map()
    porNombre = new Map()
    for (const c of (indice && indice.clientes) || []) {
      if (c.telefono) porTel.set(c.telefono, c)
      if (c.nombre) porNombre.set(norm(c.nombre), c)
    }
    programar()
  }

  function buscar(titulo) {
    const t = String(titulo || '').trim()
    if (!t) return null
    const tel = titulos[t] || (digitos(t).length >= 8 ? digitos(t) : '')
    if (tel) {
      if (porTel.has(tel)) return porTel.get(tel)
      for (const [k, c] of porTel) if (k.endsWith(tel.slice(-10)) || tel.endsWith(k.slice(-10))) return c
    }
    return porNombre.get(norm(t)) || null
  }

  // ---------- Lista de chats ----------
  const filas = () => {
    const lista = document.querySelector('#pane-side')
    if (!lista) return []
    let r = lista.querySelectorAll('[role="listitem"]')
    if (!r.length) r = lista.querySelectorAll('[role="row"]')
    return [...r]
  }
  const tituloDe = (fila) => {
    const el = fila.querySelector('span[title][dir="auto"], span[title]')
    return el ? el.getAttribute('title') : ''
  }

  // En la lista solo va lo que pide acción; WhatsApp ya muestra las etiquetas.
  function insignias(c, compacto) {
    // Primero lo que pide acción (vence, debe), luego quién es.
    const partes = []
    if (c.vence && estadoPlazo(c.vence) !== 'ok') partes.push([textoPlazo(c.vence), 'cartera-plazo cartera-' + estadoPlazo(c.vence)])
    if (c.saldo > 0) partes.push(['Debe ' + dinero(c.saldo), 'cartera-debe'])
    if (compacto) return partes
    if (c.tipo === 'distribuidor') partes.push(['Distribuidor', 'cartera-tipo', '#6a37b3'])
    for (const e of c.etiquetas || [])
      if (!(c.tipo === 'distribuidor' && /distrib/i.test(e)) && !/^cliente$/i.test(e)) partes.push([e, 'cartera-etq', color(e)])
    if (c.vence && estadoPlazo(c.vence) === 'ok') partes.push([textoPlazo(c.vence), 'cartera-plazo cartera-ok'])
    return partes.slice(0, 4)
  }

  function coincide(c) {
    if (!filtro) return true
    if (!c) return false
    if (filtro === ':vencen') return c.vence && estadoPlazo(c.vence) !== 'ok'
    if (filtro === ':deben') return c.saldo > 0
    if (filtro === ':distribuidores') return c.tipo === 'distribuidor'
    return (c.etiquetas || []).includes(filtro)
  }

  function pintarLista() {
    const activo = indice && indice.activo !== false
    for (const fila of filas()) {
      const titulo = tituloDe(fila)
      const c = activo ? buscar(titulo) : null
      const clave = c ? JSON.stringify(insignias(c, true)) : ''
      let caja = fila.querySelector('.cartera-insignias')
      if (!c || !insignias(c, true).length) {
        if (caja) caja.remove()
      } else if (!caja || caja.dataset.clave !== clave) {
        if (!caja) {
          caja = document.createElement('div')
          caja.className = 'cartera-insignias'
          // En la misma línea del nombre, para no cambiar el alto de la fila.
          const ancla = fila.querySelector('span[title][dir="auto"], span[title]')
          if (ancla) ancla.insertAdjacentElement('afterend', caja)
          else fila.appendChild(caja)
        }
        caja.dataset.clave = clave
        caja.replaceChildren(
          ...insignias(c, true).map(([texto, clase, fondo]) => {
            const s = document.createElement('span')
            s.className = 'cartera-ins ' + clase
            s.textContent = texto
            if (fondo) s.style.setProperty('--cartera-color', fondo)
            return s
          })
        )
      }
      fila.classList.toggle('cartera-atenuada', activo && !!filtro && !coincide(c))
    }
  }

  // ---------- Barra de filtros ----------
  function pintarBarra() {
    const lista = document.querySelector('#pane-side')
    let barra = document.getElementById('cartera-barra')
    if (!lista || !indice || indice.activo === false || !(indice.clientes || []).length) {
      if (barra) barra.remove()
      return
    }
    const etiquetas = [...new Set(indice.clientes.flatMap((c) => c.etiquetas || []))].sort().slice(0, 12)
    const opciones = [
      ['', 'Todos'],
      [':vencen', 'Vencen'],
      [':deben', 'Deben'],
      [':distribuidores', 'Distribuidores'],
      ...etiquetas.map((e) => [e, e]),
    ]
    const clave = JSON.stringify([opciones, filtro])
    if (barra && barra.dataset.clave === clave && barra.nextElementSibling === lista) return
    if (!barra) {
      barra = document.createElement('div')
      barra.id = 'cartera-barra'
      barra.setAttribute('role', 'toolbar')
      barra.setAttribute('aria-label', 'Filtros de Cartera')
    }
    barra.dataset.clave = clave
    barra.replaceChildren(
      ...opciones.map(([valor, texto]) => {
        const b = document.createElement('button')
        b.type = 'button'
        b.textContent = texto
        b.className = 'cartera-filtro' + (filtro === valor ? ' activo' : '')
        b.setAttribute('aria-pressed', filtro === valor ? 'true' : 'false')
        b.addEventListener('click', () => {
          filtro = filtro === valor ? '' : valor
          pintarBarra()
          pintarLista()
        })
        return b
      })
    )
    if (barra.nextElementSibling !== lista) lista.parentElement.insertBefore(barra, lista)
  }

  // ---------- Franja del chat abierto ----------
  function accion(tipo, datos) {
    try {
      chrome.runtime.sendMessage({ t: 'cartera:abrir-panel' }).catch(() => {})
      chrome.storage.local.set({ 'cartera:accion': { tipo, ...datos, en: Date.now() } })
    } catch (e) {
      /* la extensión se actualizó: hay que recargar la página */
    }
  }

  function pintarFranja() {
    const main = document.getElementById('main')
    const header = main && main.querySelector('header')
    let franja = document.getElementById('cartera-franja')
    if (!header || !indice || indice.activo === false) {
      if (franja) franja.remove()
      return
    }
    const el = header.querySelector('span[dir="auto"]')
    const titulo = el ? el.textContent.trim() : ''
    const c = buscar(titulo)
    const tel = titulos[titulo] || (digitos(titulo).length >= 8 ? digitos(titulo) : '')
    const clave = JSON.stringify([titulo, c])
    if (franja && franja.dataset.clave === clave && franja.previousElementSibling === header) return
    if (!franja) {
      franja = document.createElement('div')
      franja.id = 'cartera-franja'
    }
    franja.dataset.clave = clave
    const hijos = []
    const marca = document.createElement('span')
    marca.className = 'cartera-marca'
    marca.textContent = 'Cartera'
    hijos.push(marca)
    if (c) {
      for (const [texto, clase, fondo] of insignias(c)) {
        const s = document.createElement('span')
        s.className = 'cartera-ins ' + clase
        s.textContent = texto
        if (fondo) s.style.setProperty('--cartera-color', fondo)
        hijos.push(s)
      }
      if (!insignias(c).length) {
        const s = document.createElement('span')
        s.className = 'cartera-nota'
        s.textContent = 'Al día'
        hijos.push(s)
      }
    } else {
      const s = document.createElement('span')
      s.className = 'cartera-nota'
      s.textContent = 'No está en Cartera'
      hijos.push(s)
    }
    const espacio = document.createElement('span')
    espacio.style.flex = '1'
    hijos.push(espacio)
    const boton = (texto, fn, principal) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'cartera-boton' + (principal ? ' principal' : '')
      b.textContent = texto
      b.addEventListener('click', fn)
      return b
    }
    if (c) {
      hijos.push(boton('Venta', () => accion('venta', { clienteId: c.id }), true))
      hijos.push(boton('Pago', () => accion('pago', { clienteId: c.id })))
      hijos.push(boton('Nota', () => accion('nota', { clienteId: c.id })))
      hijos.push(boton('Ficha', () => accion('ficha', { clienteId: c.id })))
    } else {
      hijos.push(boton('Agregar a Cartera', () => accion('cliente', { nombre: titulo, telefono: tel }), true))
    }
    franja.replaceChildren(...hijos)
    if (franja.previousElementSibling !== header) header.insertAdjacentElement('afterend', franja)
  }

  function pintar() {
    programado = false
    try {
      pintarBarra()
      pintarLista()
      pintarFranja()
    } catch (e) {
      /* la estructura de WhatsApp cambió; no interrumpimos la página */
    }
  }
  function programar() {
    if (programado) return
    programado = true
    requestAnimationFrame(pintar)
  }

  // ---------- Arranque ----------
  try {
    chrome.storage.local.get('cartera:indice').then((r) => cargarIndice(r['cartera:indice']))
    chrome.storage.onChanged.addListener((cambios, area) => {
      if (area === 'local' && cambios['cartera:indice']) cargarIndice(cambios['cartera:indice'].newValue)
    })
  } catch (e) {
    return
  }
  window.addEventListener('message', (ev) => {
    if (ev.source === window && ev.data && ev.data.__cartera === 'titulos') {
      titulos = ev.data.mapa || {}
      programar()
    }
  })
  window.postMessage({ __cartera: 'pedir-titulos' }, location.origin)
  new MutationObserver((cambios) => {
    for (const c of cambios) {
      const t = c.target
      if (t.nodeType === 1 && (t.closest('.cartera-insignias') || t.closest('#cartera-barra') || t.closest('#cartera-franja'))) continue
      return programar()
    }
  }).observe(document.body, { childList: true, subtree: true })
})()
