# Building the Android APK (`com.kgshankar.attendancepro`)

This project is pre-configured with Capacitor in `capacitor.config.ts` using package ID **`com.kgshankar.attendancepro`** and web output folder **`dist`**.

## 1. Firebase Console Checklist
1. Open your Firebase project (**`strange-will-03x0l`**) → **Authentication → Sign-in method**:
   - **Google** is configured automatically.
   - To allow email & password registration and email verification links, enable **Email/Password**.
2. Add your Android app (`com.kgshankar.attendancepro`) in Firebase Project Settings and register your debug & release **SHA-1 / SHA-256** fingerprints so Google Sign-In works inside the Android APK.
3. Download `google-services.json` and place it in `android/app/google-services.json`.

## 2. Generate & Sync the Android Project
Run locally after downloading/exporting this repository:

```bash
npm install
npm run build
npx cap add android
npx cap sync android
```

*(Whenever you update the web app later, simply run `npm run cap:sync`.)*

## 3. Build the APK in Android Studio
```bash
npx cap open android
```
- Wait for Gradle sync to complete.
- Choose **Build → Build Bundle(s) / APK(s) → Build APK(s)** for a debug APK, or **Generate Signed Bundle / APK** for a Play Store / release build.

## 4. Optional Native Plugins for Enhanced Android Features
- **Biometric Unlock (`BiometricPrompt`)**: install `@capawesome/capacitor-biometric-auth` or `capacitor-native-biometric` and invoke it from `src/screens/PinLockScreen.tsx`.
- **Native PDF Sharing**: install `@capacitor/share` and `@capacitor/filesystem` if you want direct PDF file export instead of Android's built-in Print-to-PDF dialog.
