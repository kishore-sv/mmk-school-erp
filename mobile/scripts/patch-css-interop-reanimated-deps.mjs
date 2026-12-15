/**
 * Patches react-native-css-interop (NativeWind):
 * 1. Reanimated 4+ - omit useAnimatedStyle dependency arrays on native.
 * 2. RN 0.88+ - avoid deprecated ImageBackground import; use View + Image.
 * Re-apply after installs - idempotent.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const mobileRoot = join(dirname(fileURLToPath(import.meta.url)), "..")

function patchReanimatedDeps() {
  const targets = [
    join(mobileRoot, "node_modules/react-native-css-interop/dist/runtime/native/render-component.js"),
    join(mobileRoot, "node_modules/react-native-css-interop/src/runtime/native/render-component.tsx"),
  ]

  const fromDist = "}, [style]);"
  const toDist = '}, react_native_1.Platform.OS === "web" ? [style] : undefined);'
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
      console.warn(`[patch-css-interop] reanimated pattern not found in ${file}`)
      continue
    }
    content = content.replace(from, to)
    if (isTsx && !content.includes("import { Platform")) {
      content = content.replace(
        'import { ComponentType, createElement } from "react"',
        'import { ComponentType, createElement } from "react"\nimport { Platform } from "react-native"',
      )
    }
    writeFileSync(file, content)
    patched += 1
  }
  return patched
}

const DIST_IMAGE_BG_HELPER = `const react_1 = require("react");
function CssInteropImageBackground({ style, imageStyle, children, ...props }) {
    return react_1.createElement(react_native_1.View, { style }, react_1.createElement(react_native_1.Image, {
        ...props,
        style: [react_native_1.StyleSheet.absoluteFill, imageStyle],
    }), children);
}
`

const SRC_IMAGE_BG_HELPER = `
function CssInteropImageBackground({
  style,
  imageStyle,
  children,
  ...props
}: ImageProps & {
  style?: ImageProps["style"];
  imageStyle?: ImageProps["style"];
  children?: React.ReactNode;
}) {
  return (
    <View style={style}>
      <Image {...props} style={[StyleSheet.absoluteFill, imageStyle]} />
      {children}
    </View>
  );
}
`

function patchImageBackground() {
  const distPath = join(mobileRoot, "node_modules/react-native-css-interop/dist/runtime/components.js")
  const srcPath = join(mobileRoot, "node_modules/react-native-css-interop/src/runtime/components.ts")
  let patched = 0

  if (existsSync(distPath)) {
    let content = readFileSync(distPath, "utf8")
    if (!content.includes("CssInteropImageBackground")) {
      if (!content.includes("react_native_1.ImageBackground")) {
        console.warn("[patch-css-interop] ImageBackground pattern not found in dist components.js")
      } else {
        content = content.replace(
          "const react_native_1 = require(\"react-native\");\nconst api_1 = require(\"./api\");",
          `const react_native_1 = require("react-native");\n${DIST_IMAGE_BG_HELPER}const api_1 = require("./api");`,
        )
        content = content.replace(
          "(0, api_1.remapProps)(react_native_1.ImageBackground,",
          "(0, api_1.remapProps)(CssInteropImageBackground,",
        )
        writeFileSync(distPath, content)
        patched += 1
      }
    } else {
      let content = readFileSync(distPath, "utf8")
      if (content.includes("StyleSheet.absoluteFillObject")) {
        content = content.replaceAll("StyleSheet.absoluteFillObject", "StyleSheet.absoluteFill")
        writeFileSync(distPath, content)
      }
      patched += 1
    }
  }

  if (existsSync(srcPath)) {
    let content = readFileSync(srcPath, "utf8")
    if (!content.includes("CssInteropImageBackground")) {
      content = content.replace(
        "  Image,\n  ImageBackground,\n  KeyboardAvoidingView,",
        "  Image,\n  KeyboardAvoidingView,\n  StyleSheet,\n",
      )
      content = content.replace(
        'import { cssInterop, remapProps } from "./api";',
        `import type { ImageProps } from "react-native";\nimport type React from "react";\n\nimport { cssInterop, remapProps } from "./api";\n${SRC_IMAGE_BG_HELPER}`,
      )
      content = content.replace("remapProps(ImageBackground,", "remapProps(CssInteropImageBackground,")
      writeFileSync(srcPath, content)
      patched += 1
    } else {
      patched += 1
    }
  }

  return patched
}

const reanimated = patchReanimatedDeps()
const imageBg = patchImageBackground()
if (reanimated > 0 || imageBg > 0) {
  console.log(
    `[patch-css-interop] NativeWind patches applied (reanimated: ${reanimated}, imageBackground: ${imageBg}).`,
  )
}