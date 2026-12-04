import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { createRequire } from "node:module"

const __dirname = dirname(fileURLToPath(import.meta.url))
const mobileRoot = join(__dirname, "..")
const sourceDir = join(mobileRoot, "assets", "icon-source")
const assetsDir = join(mobileRoot, "assets")

const require = createRequire(join(mobileRoot, "../websites/landing/package.json"))
const sharp = require("sharp")

const outputs = [
  { svg: "icon-full.svg", out: "icon.png", size: 1024 },
  { svg: "icon-full.svg", out: "play-store-512.png", size: 512 },
  { svg: "icon-full.svg", out: "favicon.png", size: 48 },
  { svg: "icon-full.svg", out: "splash/splash.png", size: 1024 },
  { svg: "icon-background.svg", out: "android/adaptive-background.png", size: 1024 },
  { svg: "icon-foreground.svg", out: "android/adaptive-foreground.png", size: 1024 },
  { svg: "icon-foreground.svg", out: "launcher/monochrome.png", size: 1024 },
]

for (const { svg, out, size } of outputs) {
  const input = join(sourceDir, svg)
  const target = join(assetsDir, out)
  await sharp(input).resize(size, size).png().toFile(target)
  console.log(`wrote ${out} (${size}px)`)
}