const path = require("node:path")
const { getDefaultConfig } = require("expo/metro-config")
const { withNativewind } = require("nativewind/metro")

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname)

// Expo Router: ensure project root is available to Metro transforms.
config.projectRoot = __dirname
config.watchFolders = [...(config.watchFolders ?? []), path.join(__dirname, "app")]

module.exports = withNativewind(config)