// Corre dentro de WhatsApp Web (mundo MAIN). En la Fase 1 es de solo lectura:
// lee la cuenta, el chat abierto, los contactos y las etiquetas. Usa WPP (wa-js)
// cuando está listo y, si no, el lector propio como respaldo.
// Nunca envía mensajes; "abrirChat" solo deja el texto escrito.
export function iniciarLector() {
  if (window.__carteraPagina) return
  window.__carteraPagina = true

  const mod = (nombre) => {
    try {
      return typeof window.require === 'function' ? window.require(nombre) : null
    } catch (e) {
      return null
    }
  }
  const intento = (fn) => {
    try {
      return fn()
    } catch (e) {
      return undefined
    }
  }
  const colecciones = () => mod('WAWebCollections')
  const modelos = (c) =>
    intento(() => (c && c.getModelsArray ? c.getModelsArray() : (c && (c.models || c._models)) || [])) || []
  const serie = (wid) => {
    if (!wid) return ''
    if (typeof wid === 'string') return wid
    return wid._serialized || (wid.user && wid.server ? wid.user + '@' + wid.server : '')
  }
  const esPersona = (id) => id.endsWith('@c.us') || id.endsWith('@lid')

  function numeroDe(wid, contacto) {
    const s = serie(wid)
    if (s.endsWith('@c.us')) return s.split('@')[0]
    if (!s.endsWith('@lid')) return ''
    const candidatos = [
      intento(() => serie(contacto && contacto.phoneNumber)),
      intento(() => serie(mod('WAWebApiContact').getPhoneNumber(wid))),
      intento(() => serie(mod('WAWebApiContact').getAlternateUserWid(wid))),
      intento(() => serie(mod('WAWebLidMigrationUtils').toPn(wid))),
    ]
    for (const c of candidatos) if (c && c.endsWith('@c.us')) return c.split('@')[0]
    return ''
  }

  function nombreDe(chat, contacto) {
    return (
      intento(() => contacto.name) ||
      intento(() => contacto.verifiedName) ||
      intento(() => chat.formattedTitle) ||
      intento(() => contacto.pushname) ||
      intento(() => chat.name) ||
      ''
    )
  }

  const soloDigitos = (t) => {
    const d = String(t || '').replace(/\D/g, '')
    return /^[+\d][\d\s()+-]{6,}$/.test(String(t || '').trim()) && d.length >= 8 ? d : ''
  }

  // ---------- Chat abierto ----------
  function chatActivo() {
    const W = wpp()
    const activo = W && intento(() => W.chat.getActiveChat())
    if (activo) {
      const id = serie(activo.id)
      if (!esPersona(id)) return { id, grupo: true, nombre: intento(() => activo.formattedTitle) || '' }
      const contacto = intento(() => activo.contact)
      return { id, telefono: numeroDe(activo.id, contacto), nombre: nombreDe(activo, contacto) }
    }
    const C = colecciones()
    if (C && C.Chat) {
      const chat = intento(() => C.Chat.getActive && C.Chat.getActive()) || modelos(C.Chat).find((c) => intento(() => c.active))
      if (chat) {
        const id = serie(chat.id)
        if (!esPersona(id)) return { id, grupo: true, nombre: intento(() => chat.formattedTitle) || '' }
        const contacto = intento(() => chat.contact) || intento(() => C.Contact.get(chat.id))
        return { id, telefono: numeroDe(chat.id, contacto), nombre: nombreDe(chat, contacto) }
      }
    }
    // Respaldo: leer el título del chat en pantalla.
    const cabecera = document.querySelector('#main header')
    if (cabecera) {
      const el = cabecera.querySelector('span[dir="auto"]')
      const titulo = el && el.textContent ? el.textContent.trim() : ''
      if (titulo) return { id: 'dom:' + titulo, telefono: soloDigitos(titulo), nombre: titulo, aproximado: true }
    }
    return null
  }

  // ---------- Contactos y etiquetas ----------
  function contactosDesdeMemoria(diag) {
    const C = colecciones()
    if (!C || !C.Chat) {
      diag.memoria = 'sin-colecciones'
      return null
    }
    const etiquetas = {}
    for (const e of modelos(C.Label)) etiquetas[String(e.id)] = intento(() => e.name) || String(e.id)
    const vistos = new Map()
    const agregar = (wid, chat, contacto, conChat) => {
      const id = serie(wid)
      if (!id || !esPersona(id) || vistos.has(id)) return
      const ids = (intento(() => chat && chat.labels) || intento(() => contacto && contacto.labels) || []).map(String)
      vistos.set(id, {
        id,
        telefono: numeroDe(wid, contacto),
        nombre: nombreDe(chat || {}, contacto || {}),
        etiquetas: ids.map((i) => etiquetas[i] || i),
        guardado: !!(intento(() => contacto.isAddressBookContact) || intento(() => contacto.isMyContact)),
        conChat,
      })
    }
    for (const chat of modelos(C.Chat)) {
      const contacto = intento(() => chat.contact) || intento(() => C.Contact.get(chat.id))
      agregar(chat.id, chat, contacto, true)
    }
    for (const contacto of modelos(C.Contact)) {
      const guardado = intento(() => contacto.isAddressBookContact) || intento(() => contacto.isMyContact)
      const conEtiqueta = (intento(() => contacto.labels) || []).length > 0
      if (guardado || conEtiqueta) agregar(contacto.id, null, contacto, false)
    }
    diag.memoria = { chats: modelos(C.Chat).length, etiquetas: Object.keys(etiquetas).length }
    return { contactos: [...vistos.values()], etiquetas: Object.values(etiquetas) }
  }

  function leerAlmacen(db, nombre) {
    return new Promise((resolver) => {
      try {
        const pedido = db.transaction(nombre, 'readonly').objectStore(nombre).getAll()
        pedido.onsuccess = () => resolver(pedido.result || [])
        pedido.onerror = () => resolver([])
      } catch (e) {
        resolver([])
      }
    })
  }

  async function contactosDesdeBase(diag) {
    if (!indexedDB.databases) {
      diag.base = 'sin-listado'
      return null
    }
    const bases = await indexedDB.databases()
    if (!bases.some((b) => b.name === 'model-storage')) {
      diag.base = 'no-existe'
      return null
    }
    const db = await new Promise((resolver) => {
      const pedido = indexedDB.open('model-storage')
      pedido.onsuccess = () => resolver(pedido.result)
      pedido.onerror = () => resolver(null)
    })
    if (!db) return null
    const almacenes = [...db.objectStoreNames]
    const tiene = (n) => almacenes.includes(n)
    const [chats, contactos, etiq, asoc] = await Promise.all([
      tiene('chat') ? leerAlmacen(db, 'chat') : [],
      tiene('contact') ? leerAlmacen(db, 'contact') : [],
      tiene('label') ? leerAlmacen(db, 'label') : [],
      tiene('label-association') ? leerAlmacen(db, 'label-association') : [],
    ])
    db.close()
    // Solo nombres de campos, nunca valores: sirve para ajustar el lector si WhatsApp cambia.
    diag.base = {
      almacenes: almacenes.filter((n) => /chat|contact|label/i.test(n)),
      camposChat: Object.keys(chats[0] || {}).slice(0, 40),
      camposContacto: Object.keys(contactos[0] || {}).slice(0, 40),
      camposEtiqueta: Object.keys(etiq[0] || {}),
      camposAsociacion: Object.keys(asoc[0] || {}),
      chats: chats.length,
      etiquetas: etiq.length,
    }
    const nombres = {}
    for (const e of etiq) nombres[String(e.id)] = e.name || String(e.id)
    const porChat = {}
    for (const a of asoc) {
      const chatId = serie(a.associationId || a.chatId || a.jid)
      const etiquetaId = String(a.labelId != null ? a.labelId : a.label)
      if (!chatId) continue
      ;(porChat[chatId] = porChat[chatId] || []).push(nombres[etiquetaId] || etiquetaId)
    }
    const fichas = {}
    for (const c of contactos) fichas[serie(c.id)] = c
    const lista = []
    for (const chat of chats) {
      const id = serie(chat.id)
      if (!esPersona(id)) continue
      const c = fichas[id] || {}
      const propias = Array.isArray(chat.labels) ? chat.labels.map((i) => nombres[String(i)] || String(i)) : []
      lista.push({
        id,
        telefono: numeroDe(chat.id, c),
        nombre: c.name || c.verifiedName || chat.name || c.pushname || '',
        etiquetas: [...new Set([...(porChat[id] || []), ...propias])],
        guardado: !!c.isAddressBookContact,
        conChat: true,
      })
    }
    return { contactos: lista, etiquetas: Object.values(nombres) }
  }

  async function contactos() {
    const diag = { require: typeof window.require === 'function', wppListo: !!wpp() }
    let r = await contactosWPP(diag).catch((e) => {
      diag.errorWpp = String(e)
      return null
    })
    let origen = 'wpp'
    if (!r || !r.contactos.length) {
      r = intento(() => contactosDesdeMemoria(diag))
      origen = 'memoria'
    }
    if (!r || !r.contactos.length) {
      r = await contactosDesdeBase(diag).catch((e) => {
        diag.errorBase = String(e)
        return null
      })
      origen = 'base'
    }
    if (!r) return { error: 'no-se-pudo-leer', diag }
    diag.origen = origen
    diag.total = r.contactos.length
    diag.sinNumero = r.contactos.filter((c) => !c.telefono).length
    return { ...r, diag }
  }

  // ---------- Abrir un chat con el texto ya escrito ----------
  function abrirChat({ telefono, texto }) {
    if (!telefono) return { error: 'sin-telefono' }
    const enlace = document.createElement('a')
    enlace.href = 'whatsapp://send?phone=' + telefono + (texto ? '&text=' + encodeURIComponent(texto) : '')
    enlace.style.display = 'none'
    document.body.appendChild(enlace)
    enlace.click()
    enlace.remove()
    return { ok: true }
  }

  // ---------- WPP (wa-js) ----------
  const wpp = () => (window.WPP && window.WPP.isReady ? window.WPP : null)

  async function contactosWPP(diag) {
    const W = wpp()
    if (!W) return null
    const etiquetas = await W.labels.getAllLabels().catch(() => [])
    const nombres = {}
    for (const e of etiquetas) nombres[String(e.id)] = e.name
    const vistos = new Map()
    const agregar = async (wid, chat, contacto, conChat) => {
      const id = serie(wid)
      if (!id || !esPersona(id) || vistos.has(id)) return
      let tel = numeroDe(wid, contacto)
      if (!tel && id.endsWith('@lid'))
        try {
          const r = await W.contact.getPnLidEntry(id)
          if (r && r.phoneNumber) tel = String(r.phoneNumber.id || r.phoneNumber._serialized || '').split('@')[0]
        } catch (e) {
          /* número oculto */
        }
      const ids = (intento(() => chat && chat.labels) || intento(() => contacto && contacto.labels) || []).map(String)
      vistos.set(id, {
        id,
        telefono: tel,
        nombre: nombreDe(chat || {}, contacto || {}),
        etiquetas: ids.map((i) => nombres[i] || i),
        guardado: !!(intento(() => contacto.isMyContact) || intento(() => contacto.isAddressBookContact)),
        conChat,
      })
    }
    const chats = await W.chat.list({ onlyUsers: true }).catch(() => [])
    for (const chat of chats) await agregar(chat.id, chat, intento(() => chat.contact), true)
    const contactos = await W.contact.list({ onlyMyContacts: true }).catch(() => [])
    for (const c of contactos) await agregar(c.id, null, c, false)
    diag.wpp = { chats: chats.length, contactos: contactos.length, etiquetas: etiquetas.length }
    return { contactos: [...vistos.values()], etiquetas: etiquetas.map((e) => e.name) }
  }

  async function cuenta() {
    const W = wpp()
    if (!W) return { error: 'wpp-no-listo' }
    const wid = intento(() => W.conn.getMyUserId())
    const numero = wid ? String(wid.user || serie(wid).split('@')[0]) : ''
    let nombre = ''
    try {
      nombre = (await W.profile.getMyProfileName()) || ''
    } catch (e) {
      /* sin nombre */
    }
    const negocio = !!intento(() => W.profile.isBusiness())
    return numero ? { numero, nombre, negocio } : { error: 'sin-numero' }
  }

  // Avisar la cuenta conectada cuando WPP esté listo (para la licencia).
  let cuentaAvisada = ''
  setInterval(async () => {
    if (!wpp()) return
    const c = await cuenta()
    if (c.error || c.numero === cuentaAvisada) return
    cuentaAvisada = c.numero
    window.postMessage({ __cartera: 'cuenta', cuenta: c }, location.origin)
  }, 3000)

  // ---------- Pestañas: conteos y filtro nativo de la lista de chats ----------
  async function conteos() {
    const W = wpp()
    if (!W) return { error: 'wpp-no-listo' }
    const chats = await W.chat.list().catch(() => [])
    const c = { all: 0, unread: 0, non_contact: 0, personal: 0, group: 0, business: 0 }
    for (const chat of chats) {
      const id = serie(chat.id)
      if (id.endsWith('@broadcast') || id.endsWith('@newsletter')) continue
      c.all++
      if ((chat.unreadCount || 0) > 0) c.unread++
      if (intento(() => chat.isGroup) || id.endsWith('@g.us')) c.group++
      else if (esPersona(id)) {
        c.personal++
        const contacto = intento(() => chat.contact)
        if (!intento(() => contacto.isMyContact)) c.non_contact++
        if (intento(() => contacto.isBusiness)) c.business++
      }
    }
    const etiquetas = (await W.labels.getAllLabels().catch(() => [])).map((e) => ({ id: String(e.id), nombre: e.name, n: e.count || 0, color: e.hexColor || null }))
    return { conteos: c, etiquetas }
  }

  // Números de teléfono -> ids de chat, para las pestañas de TolkToc (Vencen, Deben…).
  async function idsPorTelefono(telefonos) {
    const W = wpp()
    const buscados = new Set((telefonos || []).map(String))
    const ids = []
    for (const chat of await W.chat.list({ onlyUsers: true }).catch(() => [])) {
      const tel = numeroDe(chat.id, intento(() => chat.contact))
      if (tel && buscados.has(tel)) ids.push(serie(chat.id))
    }
    return ids
  }

  async function filtrar({ tipo = 'all', ids, telefonos } = {}) {
    const W = wpp()
    if (!W) return { error: 'wpp-no-listo' }
    let lista = ids
    if (telefonos) {
      lista = await idsPorTelefono(telefonos)
      if (!lista.length) lista = ['0@c.us'] // ninguno: lista vacía en vez de mostrar todos
      tipo = 'custom'
    }
    await W.chat.setChatList(tipo, lista)
    return { ok: true, n: lista ? lista.length : null }
  }

  const comandos = { ping: () => ({ ok: true, wpp: !!wpp() }), chatActivo, contactos, abrirChat, cuenta, conteos, filtrar }

  window.addEventListener('message', async (ev) => {
    if (ev.source !== window || !ev.data || ev.data.__cartera !== 'pedido') return
    const { id, cmd, args } = ev.data
    let datos
    try {
      datos = comandos[cmd] ? await comandos[cmd](args || {}) : { error: 'comando-desconocido' }
    } catch (e) {
      datos = { error: String(e && e.message ? e.message : e) }
    }
    window.postMessage({ __cartera: 'respuesta', id, datos }, location.origin)
  })

  // Para las etiquetas en la lista: título visible del chat -> número.
  let mapaPrevio = ''
  function publicarTitulos() {
    const C = colecciones()
    if (!C || !C.Chat) return
    const mapa = {}
    for (const chat of modelos(C.Chat)) {
      const id = serie(chat.id)
      if (!esPersona(id)) continue
      const contacto = intento(() => chat.contact)
      const titulo = intento(() => chat.formattedTitle) || nombreDe(chat, contacto)
      const tel = numeroDe(chat.id, contacto)
      if (titulo && tel) mapa[titulo.trim()] = tel
    }
    const json = JSON.stringify(mapa)
    if (json === mapaPrevio) return
    mapaPrevio = json
    window.postMessage({ __cartera: 'titulos', mapa }, location.origin)
  }
  setInterval(() => intento(publicarTitulos), 8000)
  setTimeout(() => intento(publicarTitulos), 2500)
  window.addEventListener('message', (ev) => {
    if (ev.source === window && ev.data && ev.data.__cartera === 'pedir-titulos') {
      mapaPrevio = ''
      intento(publicarTitulos)
    }
  })

  // Avisar al panel cuando cambia el chat abierto.
  let ultimo = ''
  setInterval(() => {
    const chat = intento(chatActivo) || null
    const clave = chat ? chat.id : ''
    if (clave === ultimo) return
    ultimo = clave
    window.postMessage({ __cartera: 'chat', chat }, location.origin)
  }, 1200)
}
