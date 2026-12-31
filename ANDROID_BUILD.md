# Egg Dash — Android APK / AAB Packaging Guide (Android 8 / API 26+)

This project is a Vite + React + Three.js web game configured for **landscape mobile play**, **zero ads**, and **local offline persistence**. It can be wrapped into a signed Android **APK** (sideload testing) or **AAB** (Google Play) using **Capacitor** on a local machine with Android Studio / JDK 17+.

> **Important:** Native Gradle compilation, APK/AAB signing, and real Android device testing cannot be executed inside this web-only container.

## Target Specifications
- **Minimum SDK:** `minSdkVersion 26` (Android 8.0 Oreo and newer)
- **Target / Compile SDK:** `targetSdkVersion 36`, `compileSdkVersion 36`
- **ABIs:** `arm64-v8a` and `armeabi-v7a`
- **Orientation:** Landscape (`android:screenOrientation="sensorLandscape"`)
- **16 KB Page Size Support:** Use Capacitor 6/7+ and Android Gradle Plugin 8.5+ with NDK r27+ so any bundled native libraries are 16 KB page-aligned (note: Egg Dash itself is pure WebGL/JS with zero custom native C/C++ `.so` code).

## Step-by-Step Build Commands

```bash
# 1. Build the production web bundle
npm run build

# 2. Install Capacitor CLI & Android platform
npm install @capacitor/core @capacitor/cli @capacitor/android

# 3. Initialize Android project (uses capacitor.config.json already in repo)
npx cap add android
npx cap sync android
```

## Required Edits in Generated `android/` Folder
1. In `android/variables.gradle`:
   ```groovy
   minSdkVersion = 26
   compileSdkVersion = 36
   targetSdkVersion = 36
   ```
2. In `android/app/src/main/AndroidManifest.xml`, add `android:screenOrientation="sensorLandscape"` on `<activity android:name=".MainActivity" ... />` and keep `android:hardwareAccelerated="true"`.
3. In `android/app/build.gradle`, ensure `defaultConfig` includes:
   ```groovy
   ndk {
       abiFilters 'arm64-v8a', 'armeabi-v7a'
   }
   ```
4. Build APK (testing) or AAB (Play Store):
   ```bash
   cd android
   ./gradlew assembleDebug     # APK for device testing
   ./gradlew bundleRelease     # AAB for Google Play (requires keystore signing)
   ```

## Asset & Ad-Free Compliance
- Zero ad SDKs, zero rewarded video hooks, zero tracking SDKs.
- All 3D models, egg patterns, textures, sound effects, music, and UI SVGs are **original procedural code** created for Egg Dash.
- Runtime libraries use permissive open-source licences (`react`, `three`, `lucide-react`, `tailwindcss`).
