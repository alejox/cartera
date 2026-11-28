# Cartera

Clientes, ventas, vencimientos y cobros en un panel al lado de WhatsApp Web (extensión de Chrome, Manifest V3). Vue 3 + Vite, con Supabase como backend opcional.

## Desarrollo

```bash
npm install
cp .env.example .env   # pon la publishable key; sin .env la app guarda todo en el navegador
npm run dev            # la app en el navegador
npm run build          # dist/cartera-extension (cargar descomprimida) y dist/cartera-extension.zip
```

`npm run build` usa `sharp` para los íconos (`npm i -D sharp` si no lo tienes).

## Estructura

- `extension/` manifest, service worker y scripts de contenido. `content/page.js` lee contactos, etiquetas y el chat abierto de WhatsApp Web (solo lectura; nunca envía mensajes).
- `src/` la app (panel lateral y pestaña). `backend.js` elige entre guardado local (`chrome.storage`) y `nube.js` (Supabase).
- `supabase/001_esquema.sql` esquema multi-negocio con RLS: cada usuario solo ve los negocios de los que es miembro.

## Pendiente

Cifrado de campos sensibles, cobro y límites por plan, páginas web (landing, privacidad, confirmación de correo) y publicación en Chrome Web Store.

Cartera es independiente y no está afiliada a WhatsApp ni a Meta.
