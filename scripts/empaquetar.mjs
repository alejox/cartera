// Arma la carpeta de la extensión lista para "Cargar descomprimida" y el .zip para la tienda.
import { cpSync, rmSync, mkdirSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const sharp = require(process.env.SHARP_PATH || 'sharp')
const destino = 'dist/cartera-extension'
rmSync(destino, { recursive: true, force: true })
mkdirSync(destino, { recursive: true })
cpSync('extension', destino, { recursive: true })
cpSync('dist/app', destino + '/app', { recursive: true })

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="30" fill="#2346c8"/>
  <path d="M88 40a34 34 0 1 0 0 48" fill="none" stroke="#fff" stroke-width="17" stroke-linecap="round"/>
  <circle cx="92" cy="64" r="9" fill="#9fe0bd"/>
</svg>`
writeFileSync('extension/icons/icono.svg', svg)
mkdirSync(destino + '/icons', { recursive: true })
for (const t of [16, 48, 128]) await sharp(Buffer.from(svg)).resize(t, t).png().toFile(`${destino}/icons/${t}.png`)
rmSync('dist/cartera-extension.zip', { force: true })
execSync(`cd ${destino} && zip -qr ../cartera-extension.zip .`)
console.log('Listo:', destino, 'y dist/cartera-extension.zip')
