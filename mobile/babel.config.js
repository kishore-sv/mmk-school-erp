const path = require("node:path")

const APP_DIR = path.join(__dirname, "app")

function relativeAppRoot(filename) {
  const rel = path.relative(path.dirname(filename), APP_DIR).replace(/\\/g, "/")
  return rel.startsWith(".") ? rel : `./${rel}`
}

/** Ensures expo-router's require.context receives a string path (SDK 58 + custom Metro). */
function inlineExpoRouterContext() {
  return ({ types: t }) => ({
    name: "inline-expo-router-context",
    visitor: {
      MemberExpression(memberPath, state) {
        if (!state.filename?.includes(`${path.sep}expo-router${path.sep}`)) {
          return
        }
        const { object, property } = memberPath.node
        if (
          !t.isMemberExpression(object) ||
          !t.isIdentifier(object.object, { name: "process" }) ||
          !t.isIdentifier(object.property, { name: "env" })
        ) {
          return
        }
        if (t.isIdentifier(property, { name: "EXPO_ROUTER_APP_ROOT" })) {
          const filename = state.filename || state.file.opts.filename
          if (!filename) return
          memberPath.replaceWith(t.stringLiteral(relativeAppRoot(filename)))
          return
        }
        if (t.isIdentifier(property, { name: "EXPO_ROUTER_IMPORT_MODE" })) {
          memberPath.replaceWith(t.stringLiteral("sync"))
        }
      },
    },
  })
}

const reactNativeCssBabel = require("react-native-css/babel").default

const NODE_MODULES = `${path.sep}node_modules${path.sep}`

function isProjectSource(filename) {
  if (!filename) return false
  const normalized = filename.replace(/\\/g, path.sep)
  if (!normalized.startsWith(__dirname + path.sep)) return false
  return !normalized.includes(NODE_MODULES)
}

module.exports = function (api) {
  api.cache(true)
  const rnCss = typeof reactNativeCssBabel === "function" ? reactNativeCssBabel() : reactNativeCssBabel
  const rnCssPlugins = rnCss.plugins ?? []
  return {
    presets: ["babel-preset-expo"],
    plugins: [inlineExpoRouterContext()],
    overrides: [
      {
        test: isProjectSource,
        plugins: rnCssPlugins,
      },
    ],
  }
}