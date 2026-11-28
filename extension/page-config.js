// Se ejecuta antes de wa-js. Apaga su analítica y las vistas previas de enlaces
// por servidores de terceros: ningún dato de WhatsApp sale hacia ellos.
window.WPPConfig = Object.assign(window.WPPConfig || {}, {
  disableGoogleAnalytics: true,
  googleAnalyticsId: null,
  linkPreviewApiServers: [],
  poweredBy: null,
  deviceName: false,
})
