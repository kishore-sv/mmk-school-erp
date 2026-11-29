/**
 * Defers react-native-css Dimensions / Appearance access until the native runtime is ready.
 * Pair with babel.config.js: react-native-css Babel plugins only run on app source (not
 * node_modules), so expo-router does not call Dimensions.get via react-native-css/components
 * at import time.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, "..", "node_modules", "react-native-css", "dist")

const commonJsReplacement = `/** Dimensions ****************************************************************/

function readWindowDimensions() {
  const dims = _reactNative.Dimensions;
  if (dims != null && typeof dims.get === "function") {
    return dims.get("window");
  }
  return {
    width: 0,
    height: 0,
    scale: 1,
    fontScale: 1
  };
}
function readColorScheme() {
  const appearance = _reactNative.Appearance;
  if (appearance != null && typeof appearance.getColorScheme === "function") {
    return appearance.getColorScheme();
  }
  return "light";
}
const dimensions = exports.dimensions = observable(readWindowDimensions());
const vw = exports.vw = observable((read, value) => value ?? read(dimensions)?.width);
const vh = exports.vh = observable((read, value) => value ?? read(dimensions)?.height);
function attachNativeReactivityListeners() {
  const dims = _reactNative.Dimensions;
  if (dims != null && typeof dims.get === "function" && typeof dims.addEventListener === "function") {
    const window = dims.get("window");
    dimensions.set(window);
    vw.set(window.width);
    vh.set(window.height);
    dims.addEventListener("change", ({
      window: next
    }) => {
      observableBatch.current = new Set();
      vw.set(next.width);
      vh.set(next.height);
      for (const effect of observableBatch.current) {
        effect.run();
      }
      observableBatch.current = undefined;
    });
  }
  const appearance = _reactNative.Appearance;
  if (appearance != null && typeof appearance.getColorScheme === "function" && typeof appearance.addChangeListener === "function") {
    colorScheme.set(appearance.getColorScheme());
    appearance.addChangeListener(event => colorScheme.set(event.colorScheme));
  }
}
if (typeof queueMicrotask === "function") {
  queueMicrotask(attachNativeReactivityListeners);
} else {
  setTimeout(attachNativeReactivityListeners, 0);
}

/** Color Scheme **************************************************************/

const colorScheme = exports.colorScheme = observable(readColorScheme());`

const moduleReplacement = `/** Dimensions ****************************************************************/

function readWindowDimensions() {
  if (Dimensions != null && typeof Dimensions.get === "function") {
    return Dimensions.get("window");
  }
  return {
    width: 0,
    height: 0,
    scale: 1,
    fontScale: 1
  };
}
function readColorScheme() {
  if (Appearance != null && typeof Appearance.getColorScheme === "function") {
    return Appearance.getColorScheme();
  }
  return "light";
}
export const dimensions = observable(readWindowDimensions());
export const vw = observable((read, value) => value ?? read(dimensions)?.width);
export const vh = observable((read, value) => value ?? read(dimensions)?.height);
function attachNativeReactivityListeners() {
  if (Dimensions != null && typeof Dimensions.get === "function" && typeof Dimensions.addEventListener === "function") {
    const window = Dimensions.get("window");
    dimensions.set(window);
    vw.set(window.width);
    vh.set(window.height);
    Dimensions.addEventListener("change", ({
      window: next
    }) => {
      observableBatch.current = new Set();
      vw.set(next.width);
      vh.set(next.height);
      for (const effect of observableBatch.current) {
        effect.run();
      }
      observableBatch.current = undefined;
    });
  }
  if (Appearance != null && typeof Appearance.getColorScheme === "function" && typeof Appearance.addChangeListener === "function") {
    colorScheme.set(Appearance.getColorScheme());
    Appearance.addChangeListener(event => colorScheme.set(event.colorScheme));
  }
}
if (typeof queueMicrotask === "function") {
  queueMicrotask(attachNativeReactivityListeners);
} else {
  setTimeout(attachNativeReactivityListeners, 0);
}

/** Color Scheme **************************************************************/

export const colorScheme = observable(readColorScheme());`

const commonJsMarker = "function readWindowDimensions()"
const moduleMarker = "function readWindowDimensions()"

function patchFile(relPath, startMarker, endMarker, replacement, alreadyMarker) {
  const filePath = path.join(root, relPath)
  if (!fs.existsSync(filePath)) {
    console.warn(`[patch-react-native-css] skip missing ${relPath}`)
    return
  }
  let text = fs.readFileSync(filePath, "utf8")
  if (text.includes(alreadyMarker)) {
    console.log(`[patch-react-native-css] already patched ${relPath}`)
    return
  }
  const start = text.indexOf(startMarker)
  const end = text.indexOf(endMarker, start)
  if (start === -1 || end === -1) {
    throw new Error(`[patch-react-native-css] pattern not found in ${relPath}`)
  }
  const after = text.slice(end + endMarker.length)
  text = text.slice(0, start) + replacement + after
  fs.writeFileSync(filePath, text)
  console.log(`[patch-react-native-css] patched ${relPath}`)
}

patchFile(
  "commonjs/native/reactivity.js",
  "/** Dimensions ****************************************************************/\n\n",
  "_reactNative.Appearance.addChangeListener(event => colorScheme.set(event.colorScheme));",
  commonJsReplacement,
  commonJsMarker,
)

patchFile(
  "module/native/reactivity.js",
  "/** Dimensions ****************************************************************/\n\n",
  "Appearance.addChangeListener(event => colorScheme.set(event.colorScheme));",
  moduleReplacement,
  moduleMarker,
)