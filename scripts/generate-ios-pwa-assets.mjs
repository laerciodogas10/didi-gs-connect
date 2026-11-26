#!/usr/bin/env node
/**
 * Generate iOS PWA assets: PNG icons from SVG + splash screens.
 * Run: npm run generate-pwa-assets
 * Requires: sharp (devDependency)
 */

import sharp from 'sharp'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.join(__dirname, '..', 'public')
const svgPath = path.join(publicDir, 'pwa-icon-192.svg')

const THEME_RGB = { r: 30, g: 58, b: 138 } // #1e3a8a

const IOS_ICON_SIZES = [120, 152, 167, 180, 192, 512]

const IOS_SPLASHES = [
  { w: 1284, h: 2778, media: '(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)' },
  { w: 1170, h: 2532, media: '(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)' },
  { w: 1125, h: 2436, media: '(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3)' },
  { w: 828, h: 1792, media: '(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2)' },
  { w: 750, h: 1334, media: '(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2)' },
  { w: 1242, h: 2208, media: '(device-width: 414px) and (device-height: 736px) and (-webkit-device-pixel-ratio: 3)' },
  { w: 2048, h: 2732, media: '(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2)' },
]

async function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

async function generateIcons() {
  if (!fs.existsSync(svgPath)) {
    console.warn('⚠️  pwa-icon-192.svg not found. Run npm run generate-pwa-icons first.')
    return
  }
  const svg = fs.readFileSync(svgPath)
  for (const size of IOS_ICON_SIZES) {
    const out = path.join(publicDir, `pwa-${size}x${size}.png`)
    await sharp(svg).resize(size, size).png().toFile(out)
    console.log('  ✓', `pwa-${size}x${size}.png`)
  }
}

async function generateSplashes() {
  await ensureDir(publicDir)
  for (const { w, h } of IOS_SPLASHES) {
    const out = path.join(publicDir, `apple-touch-startup-${w}x${h}.png`)
    await sharp({
      create: {
        width: w,
        height: h,
        channels: 3,
        background: THEME_RGB,
      },
    })
      .png()
      .toFile(out)
    console.log('  ✓', `apple-touch-startup-${w}x${h}.png`)
  }
}

async function main() {
  console.log('📱 Generating iOS PWA assets...\nIcons:')
  await generateIcons()
  console.log('\nSplash screens:')
  await generateSplashes()
  console.log('\n✅ Done. Rebuild with: npm run build')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
