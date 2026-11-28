// Módulos de la barra superior (un ícono por módulo, como Whato) y comandos de Ctrl+K.
// Cada uno abre su vista en el panel acoplado; los que aún no existen muestran
// su descripción y en qué fase llegan.
const I = {
  hoy: 'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm4 9 2 2 4-4',
  clientes: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 19v-1a4 4 0 0 0-3-3.87M15.5 3.13a3.5 3.5 0 0 1 0 6.75',
  catalogo: 'M21 8 12 3 3 8v8l9 5 9-5V8ZM3 8l9 5 9-5M12 13v8',
  envios: 'M4 12 20 4l-4 16-4-7-8-1Z',
  difusion: 'M3 10v4h3l5 4V6L6 10H3Zm13-2a5 5 0 0 1 0 8m3-11a9 9 0 0 1 0 14',
  programados: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  respuestas: 'M21 12a8.5 8.5 0 0 1-12.6 7.45L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12ZM8 10h8M8 14h5',
  plantillas: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  kanban: 'M4 4h5v16H4zM10.5 4h5v10h-5zM17 4h3v7h-3z',
  calendario: 'M7 3v3M17 3v3M4 9h16M5 5h14v15H5zM8 13h2m4 0h2m-8 4h2',
  recordatorios: 'M18 16v-5a6 6 0 0 0-12 0v5l-2 2h16l-2-2ZM10 21h4',
  bot: 'M12 3v3M7 8h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM9 13h.01M15 13h.01M2 13h3m14 0h3',
  flujos: 'M5 4h5v5H5zM14 15h5v5h-5zM7.5 9v3.5a2 2 0 0 0 2 2h7V15',
  ia: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z',
  webhooks: 'M10 15a4 4 0 1 1-1-7.9M14 9a4 4 0 1 1 3.5 6M8 17h8l-3-6',
  enlace: 'M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1',
  herramientas: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.1-.6-.6-2.1 2.5-2.5Z',
  ajustes: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.3 7.3 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.3 7.3 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.3 7.3 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.3 7.3 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.07-.4.1-.8.1-1.2Z',
}

// Barra de íconos, en este orden. `vista` = vista del panel; `fase` = aún no existe.
export const MODULOS = [
  { id: 'hoy', vista: 'hoy' },
  { id: 'clientes', vista: 'clientes' },
  { id: 'catalogo', vista: 'catalogo' },
  { id: 'envios', vista: 'envios' },
  { id: 'difusion', fase: 4 },
  { id: 'programados', fase: 4 },
  { id: 'respuestas', fase: 2 },
  { id: 'plantillas', vista: 'plantillas' },
  { id: 'kanban', fase: 5 },
  { id: 'calendario', fase: 5 },
  { id: 'recordatorios', vista: 'hoy' },
  { id: 'bot', fase: 6 },
  { id: 'flujos', fase: 6 },
  { id: 'ia', fase: 6 },
  { id: 'webhooks', fase: 6 },
  { id: 'enlace', herramienta: 'enlace' },
  { id: 'herramientas', vista: 'herramientas' },
].map((m) => ({ ...m, icono: I[m.id] }))

// Comandos que solo aparecen en Ctrl+K.
export const EXTRA = [
  { id: 'nuevaVenta', accion: 'venta' },
  { id: 'traer', vista: 'importar' },
  { id: 'exportar', vista: 'importar' },
  { id: 'desenfoque', herramienta: 'desenfoque' },
  { id: 'respaldo', vista: 'ajustes' },
  { id: 'licencia', herramienta: 'licencia' },
  { id: 'ajustes', vista: 'ajustes' },
]

export const TODOS = [...MODULOS, ...EXTRA]
