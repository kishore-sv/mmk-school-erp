import { copyFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { createRequire } from "node:module"

const __dirname = dirname(fileURLToPath(import.meta.url))
const mobileRoot = join(__dirname, "..")
const repoRoot = join(mobileRoot, "..")
const assetsDir = join(mobileRoot, "assets")

const sourceLogo = join(repoRoot, "websites/landing/public/app-square-logo.png")

const require = createRequire(join(repoRoot, "websites/landing/package.json"))
const sharp = require("sharp")

const size = 1024
const DIFF_THRESHOLD = 18

function pixelDiff(a, b, offset) {
  return (
    Math.abs(a[offset] - b[offset]) +
    Math.abs(a[offset + 1] - b[offset + 1]) +
    Math.abs(a[offset + 2] - b[offset + 2])
  )
}

const full = await sharp(sourceLogo).ensureAlpha().resize(size, size).raw().toBuffer({ resolveWithObject: true })
// Blurred plate aligns with the landing logo and omits text for adaptive-icon layer splitting.
const bgRef = await sharp(sourceLogo).blur(12).ensureAlpha().resize(size, size).raw().toBuffer({ resolveWithObject: true })

const fgData = Buffer.alloc(full.data.length)

for (let i = 0; i < full.data.length; i += 4) {
  const diff = pixelDiff(full.data, bgRef.data, i)
  const isForeground = diff > DIFF_THRESHOLD

  if (isForeground) {
    fgData[i] = full.data[i]
    fgData[i + 1] = full.data[i + 1]
    fgData[i + 2] = full.data[i + 2]
    fgData[i + 3] = 255
  } else {
    fgData[i] = 0
    fgData[i + 1] = 0
    fgData[i + 2] = 0
    fgData[i + 3] = 0
  }
}

const toPng = (data) => sharp(data, { raw: { width: size, height: size, channels: 4 } }).png()

await toPng(full.data).resize(size, size).toFile(join(assetsDir, "icon.png"))
await toPng(full.data).resize(512, 512).toFile(join(assetsDir, "play-store-512.png"))
await toPng(full.data).resize(48, 48).toFile(join(assetsDir, "favicon.png"))
copyFileSync(sourceLogo, join(assetsDir, "splash/splash.png"))
await sharp(sourceLogo).blur(12).resize(size, size).png().toFile(join(assetsDir, "android/adaptive-background.png"))
await toPng(fgData).toFile(join(assetsDir, "android/adaptive-foreground.png"))

// Android 13+ themed icon: white wordmark on transparent background.
const mono = await sharp(fgData, { raw: { width: size, height: size, channels: 4 } })
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })

for (let i = 0; i < mono.data.length; i += 4) {
  if (mono.data[i + 3] > 0) {
    mono.data[i] = 255
    mono.data[i + 1] = 255
    mono.data[i + 2] = 255
  }
}

await sharp(mono.data, { raw: { width: size, height: size, channels: 4 } })
  .png()
  .toFile(join(assetsDir, "launcher/monochrome.png"))

console.log("Generated mobile icons from websites/landing/public/app-square-logo.png")