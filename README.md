# CampusRemote (Daikin ARC484B32 IR App)

Built with **React + Vite + Capacitor** and a custom Android native `ConsumerIrManager` plugin (`IrBlasterPlugin.java`) for **Redmi Note 10S** and other phones with an IR blaster.

## Quick Build via GitHub Actions (No Android Studio needed!)
1. Extract this zip into `B:\Projects\UnPushed\campus-remote`
2. Push to a GitHub repo (`main` branch).
3. Go to the **Actions** tab → **Build CampusRemote APK** → wait ~2–3 minutes.
4. Download the **CampusRemote-debug-apk** artifact, unzip, install on your Redmi Note 10S, and point the top of your phone at your Daikin AC!

## Local Web Preview
```powershell
npm install
npm run dev
```
*(In a browser, IR status shows "No IR / Web" and button presses simulate cleanly with a toast.)*

## Files Included
- `src/daikinIr.js` — Standard Daikin ARC4xx / ARC484B32 3-frame 38kHz IR encoder
- `src/irPlugin.js` — Capacitor bridge wrapper
- `src/App.jsx` — Clean Light Mode remote UI (Power, Temp 18–30°C, Mode, Fan, Swing, Powerful, Presets)
- `android/app/src/main/java/com/dharmit/campusremote/IrBlasterPlugin.java` — Native Android IR transmitter plugin
- `android/app/src/main/java/com/dharmit/campusremote/MainActivity.java` — Registers `IrBlasterPlugin`
- `.github/workflows/build-apk.yml` — Automated APK builder with permission injection
