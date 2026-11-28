// Corre dentro de WhatsApp Web (mundo MAIN). Es de solo lectura:
// lee el chat abierto, los contactos y las etiquetas. Nunca envía mensajes;
// "abrirChat" solo deja el texto escrito para que la persona pulse enviar.
(() => {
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
    const diag = { require: typeof window.require === 'function' }
    let r = intento(() => contactosDesdeMemoria(diag))
    let origen = 'memoria'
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

  const comandos = { ping: () => ({ ok: true }), chatActivo, contactos, abrirChat }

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
})()
