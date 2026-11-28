// Menús de la barra superior y la paleta Ctrl+K. Cada comando dice qué hace:
// abrir una vista del panel, una herramienta propia o avisar en qué fase llega.
export const MENUS = [
  {
    id: 'enviar',
    icono: 'M4 12 20 4l-4 16-4-7-8-1Z',
    comandos: [
      { id: 'envios', panel: 'envios' },
      { id: 'difusion', fase: 4 },
      { id: 'difusionProgramada', fase: 4 },
      { id: 'programados', fase: 4 },
      { id: 'secuencias', fase: 6 },
    ],
  },
  {
    id: 'automatizar',
    icono: 'M13 3 4 14h7l-1 7 9-11h-7l1-7Z',
    comandos: [
      { id: 'bot', fase: 6 },
      { id: 'flujos', fase: 6 },
      { id: 'ia', fase: 6 },
      { id: 'webhooks', fase: 6 },
    ],
  },
  {
    id: 'organizar',
    icono: 'M4 5h7v6H4zM13 5h7v14h-7zM4 13h7v6H4z',
    comandos: [
      { id: 'clientes', panel: 'clientes' },
      { id: 'catalogo', panel: 'catalogo' },
      { id: 'pestanas', fase: 2 },
      { id: 'kanban', fase: 5 },
      { id: 'respuestas', fase: 2 },
      { id: 'plantillas', panel: 'ajustes' },
    ],
  },
  {
    id: 'agenda',
    icono: 'M7 3v3M17 3v3M4 9h16M5 5h14v15H5z',
    comandos: [
      { id: 'hoy', panel: 'hoy' },
      { id: 'recordatorios', panel: 'hoy' },
      { id: 'notas', panel: 'clientes' },
      { id: 'calendario', fase: 5 },
      { id: 'citas', fase: 5 },
    ],
  },
  {
    id: 'herramientas',
    icono: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.1-.6-.6-2.1 2.5-2.5Z',
    comandos: [
      { id: 'traer', panel: 'importar' },
      { id: 'exportar', panel: 'importar' },
      { id: 'enlace', herramienta: 'enlace' },
      { id: 'desenfoque', herramienta: 'desenfoque' },
      { id: 'respaldo', panel: 'ajustes' },
      { id: 'licencia', herramienta: 'licencia' },
      { id: 'ajustes', panel: 'ajustes' },
    ],
  },
]

// Comandos sueltos que solo aparecen en Ctrl+K.
export const EXTRA = [{ id: 'nuevaVenta', accion: 'venta' }]

export const TODOS = [...MENUS.flatMap((m) => m.comandos.map((c) => ({ ...c, menu: m.id }))), ...EXTRA]
