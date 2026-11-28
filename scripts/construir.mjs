// Compila las cuatro partes de la extensión y arma la carpeta final.
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import { cpSync, rmSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const DESTINO = 'dist/cartera-extension'
const comun = { configFile: false, plugins: [vue()], logLevel: 'warn', define: { 'process.env.NODE_ENV': '"production"' } }

// 1. Panel lateral y pestaña
await build({ configFile: 'vite.config.js', logLevel: 'warn' })

// 2-4. Contenido, página y service worker como scripts de un solo archivo
for (const [entrada, nombre] of [
  ['src/content/index.js', 'content'],
  ['src/page/index.js', 'page'],
  ['src/background/index.js', 'background'],
]) {
  await build({
    ...comun,
    build: {
      outDir: 'dist/partes',
      emptyOutDir: false,
      minify: true,
      lib: { entry: entrada, formats: ['iife'], name: 'Cartera_' + nombre, fileName: () => nombre + '.js' },
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  })
}

rmSync(DESTINO, { recursive: true, force: true })
mkdirSync(DESTINO + '/vendor', { recursive: true })
cpSync('extension', DESTINO, { recursive: true })
cpSync('dist/app', DESTINO + '/app', { recursive: true })
for (const n of ['content', 'page', 'background']) cpSync(`dist/partes/${n}.js`, `${DESTINO}/${n}.js`)
cpSync('node_modules/@wppconnect/wa-js/dist/wppconnect-wa.js', DESTINO + '/vendor/wppconnect-wa.js')
rmSync('dist/partes', { recursive: true, force: true })

// Versión del manifest = versión de package.json
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const manifest = JSON.parse(readFileSync(DESTINO + '/manifest.json', 'utf8'))
manifest.version = pkg.version
writeFileSync(DESTINO + '/manifest.json', JSON.stringify(manifest, null, 2))

// Íconos
const sharp = require(process.env.SHARP_PATH || 'sharp')
const svg = readFileSync('extension/icons/icono.svg')
for (const t of [16, 48, 128]) await sharp(svg).resize(t, t).png().toFile(`${DESTINO}/icons/${t}.png`)

rmSync('dist/cartera-extension.zip', { force: true })
execSync(`cd ${DESTINO} && zip -qr ../cartera-extension.zip . -x 'icons/icono.svg'`)
console.log('Listo:', DESTINO, 'y dist/cartera-extension.zip')
