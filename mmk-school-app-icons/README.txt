MMK SCHOOL — APP ICON ASSETS
=============================

The artwork in this package is your supplied 1024x1024 MMK School logo.

Recommended for Expo / React Native:
- assets/icon.png: primary iOS + general app icon
- assets/android/adaptive-icon.png: Android adaptive foreground artwork
- assets/android/monochrome.png: Android themed/monochrome icon layer
- assets/splash/splash.png: white-background splash artwork
- assets/favicon.png: web favicon

Suggested Expo app.json / app.config.js settings:

{
  "expo": {
    "icon": "./assets/icon.png",
    "ios": {
      "icon": "./assets/icon.png"
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/android/adaptive-icon.png",
        "monochromeImage": "./assets/android/monochrome.png",
        "backgroundColor": "#2463EB"
      }
    },
    "web": {
      "favicon": "./assets/favicon.png"
    },
    "plugins": [
      [
        "expo-splash-screen",
        {
          "image": "./assets/splash/splash.png",
          "imageWidth": 225,
          "resizeMode": "contain",
          "backgroundColor": "#FFFFFF"
        }
      ]
    ]
  }
}

IMPORTANT:
- Merge these settings into your existing Expo config; do not overwrite unrelated settings.
- Expo/EAS generates the required iOS and Android platform-specific icon sizes during prebuild/build.
- The android-mipmap folder contains legacy density-sized launcher icons for reference or bare Android projects.
- Check the adaptive icon on a real Android launcher: OEM masks and themed-icon behavior vary.
- The monochrome layer is an automatically extracted first pass; inspect it before relying on Android themed icons.
- The splash asset intentionally uses a white background to match the original logo.
