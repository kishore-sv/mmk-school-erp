/**
 * Reanimated 4+ warns when dependency arrays are passed to useAnimatedStyle on native.
 * react-native-css-interop (NativeWind) passes [style] for web-only Babel behavior.
 * Re-apply after installs — idempotent.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const mobileRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const targets = [
  join(
    mobileRoot,
    "node_modules/react-native-css-interop/dist/runtime/native/render-component.js",
  ),
  join(
    mobileRoot,
    "node_modules/react-native-css-interop/src/runtime/native/render-component.tsx",
  ),
]

const fromDist = "}, [style]);"
const toDist =
  "}, react_native_1.Platform.OS === \"web\" ? [style] : undefined);"

const fromSrc = `  }, [style]);`
const toSrc = `  }, Platform.OS === "web" ? [style] : undefined);`

let patched = 0

for (const file of targets) {
  if (!existsSync(file)) {
    continue
  }
  const isTsx = file.endsWith(".tsx")
  let content = readFileSync(file, "utf8")
  const from = isTsx ? fromSrc : fromDist
  const to = isTsx ? toSrc : toDist
  if (content.includes(to)) {
    patched += 1
    continue
  }
  if (!content.includes(from)) {
    console.warn(`[patch-css-interop] pattern not found in ${file}`)
    continue
  }
  content = content.replace(from, to)
  if (isTsx && !content.includes('import { Platform')) {
    content = content.replace(
      'import { createElement',
      'import { Platform } from "react-native"\nimport { createElement',
    )
    if (!content.includes('import { Platform')) {
      content = content.replace(
        'from "react"',
        'from "react"\nimport { Platform } from "react-native"',
      )
    }
  }
  writeFileSync(file, content)
  patched += 1
}

if (patched > 0) {
  console.log(`[patch-css-interop] Reanimated dependency warning patch applied (${patched} file(s)).`)
}