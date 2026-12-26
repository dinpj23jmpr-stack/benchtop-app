# Benchtop: biology lab calculators in one app

Works offline, remembers what you type, follows your system light/dark theme. No accounts, no
tracking, no network requests.

**Calculators (15):** concentration & molarity · dilutions (C₁V₁, 1:N, serial, percent) ·
buffers & media · primer Tm & annealing temperature · PCR program & master mix · sequences &
oligos · restriction digest + virtual gel · ligation & Gibson/NEBuilder · DNA/RNA quantity ·
qPCR (efficiency, ΔΔCt) · **BCA protein assay** (replicates, curve fit, dilution mode, blot
loading, working reagent) · protein properties & A₂₈₀ · cells & cultures · centrifuge rpm ↔ ×g
· bench timers.

**The app itself: <https://dinpj23jmpr-stack.github.io/benchtop-app/>** (served by GitHub Pages
straight from this branch: *Settings → Pages → Deploy from a branch → `main` / `/ (root)`*) — open it on a phone or a computer, and use *Install app* in
the top bar to put it on the Home Screen or the desktop. It works with no connection after that.

**Installing it, and giving it to someone: [INSTALL.md](INSTALL.md).**

## What is in this folder

| | |
|---|---|
| `index.html`, `css/`, `js/`, `fonts/`, `icons/` | the app itself — open `index.html` in any browser |
| `manifest.webmanifest`, `sw.js` | make it installable from a browser and work offline |
| `dist/Benchtop.html` | the whole app inlined into one file (`node build.js`) |
| `dist/Benchtop-Android.apk` | the Android app (`./android/build.sh`) |
| `dist/Benchtop-Setup-Windows.exe` | the Windows installer (`makensis`, see below) |
| `android/` | the Android shell: a WebView plus native timer alarms |
| `desktop/` | the Electron shell for Windows, macOS and Linux |
| `tools/` | the Windows installer script and an icon tool that needs no wine |
| `tests/` | the checks listed below |

## Make it yours before you give it away

Fill in `to`, `from` and `message` in `js/config.js`, then rebuild (see INSTALL.md). They show
as a dismissable note the first time the app opens.

## Building

```bash
node build.js                     # dist/Benchtop.html, one file, no dependencies

./android/build.sh                # android/Benchtop.apk
# needs: sudo apt-get install -y aapt apksigner zipalign dalvik-exchange android-framework-res default-jdk
# the first run downloads one Android platform jar from Maven Central; no Android Studio, no Gradle

cd desktop && npm install
node make-portable.js win32-x64 linux-x64      # no-install folders + zips
node make-mac.js arm64 x64                     # Benchtop.app, with the install script for macOS
npm start                                      # run the desktop app here
cd .. && makensis -DSRC=desktop/release/win-unpacked \
  -DOUT=dist/Benchtop-Setup-Windows.exe -DICON=icons/benchtop.ico tools/benchtop.nsi
```

`.github/workflows/build-desktop.yml` builds signed-by-nobody installers for all three desktop
systems on GitHub's machines if you would rather not build locally.

## Tests

```bash
node tests/math.test.js        # 38 checks on the calculations (Tm, PCR timing, BCA fits, digests, units)
node tests/ui-sweep.js         # every calculator at 3 widths in light and dark: overflow and console errors
node tests/android-bridge.js   # the page as the Android app loads it, with a stand-in for the app's bridge
node tests/pwa.js              # served over http: manifest, service worker, and a reload with the network cut
cd desktop && npm run smoke    # the desktop app starts and mounts all 15 calculators (uses xvfb on a headless machine)
```

## Please read

Calculated values (Tm, annealing temperature, pI, the standard-curve fits) are estimates for
planning. Check them against your polymerase or kit manual and your own validated protocol, and
run controls.
