# Benchtop — how to install it

Fifteen bench calculators in one app. It works with no internet connection, remembers what
you type, and sends nothing anywhere: there is no account and no tracking.

**The link to send, for any device: <https://dinpj23jmpr-stack.github.io/benchtop-app/>**

Open it, then use the *Install app* button in the top bar — it shows what to tap on that very
device. On an iPhone the link must be opened in Safari.

Pick the line for the device. Every version is the same app.

| Device | File to send | What they do |
|---|---|---|
| **Android phone or tablet** | [`Benchtop-Android.apk`](https://dinpj23jmpr-stack.github.io/benchtop-app/dist/Benchtop-Android.apk) | Tap the file → *Install* (see below) |
| **iPhone or iPad** | the link above | Open it in **Safari** → Share → *Add to Home Screen* |
| **Windows PC** | `Benchtop-Setup-Windows.exe` (too big for this repository: build it, or use the copy you were sent) | Double-click → *More info* → *Run anyway* |
| **Mac** | `Benchtop-mac-arm64.zip` (Apple silicon) or `Benchtop-mac-x64.zip` (Intel) | Unzip → double-click *Install on a Mac.command* |
| **Linux** | `Benchtop-linux-x64.zip` | Unzip → run `./Benchtop.sh` |
| **Anything at all** | [`Benchtop.html`](https://dinpj23jmpr-stack.github.io/benchtop-app/dist/Benchtop.html) | Double-click it. One file, opens in the browser, works offline |

If you only send one thing, send **the link**. It installs on every device and always has the
newest version. `Benchtop.html` is the offline stand-in: 460 KB, one file, no link needed.

The desktop installers are not in this repository (GitHub refuses files over 100 MB). Build them
with the commands in the README, or send the copies you already have.

---

## Android

1. Send them the file, or have them open <https://dinpj23jmpr-stack.github.io/benchtop-app/dist/Benchtop-Android.apk> on the phone itself.
2. They tap it. Android asks to allow installing apps from that source — *Settings* opens,
   they turn the switch on, press back, and tap *Install*.
3. Android shows **"unsafe app blocked"** or **"Play Protect"**, because the app is signed by
   us, not by a shop. Tap *More details* → *Install anyway*.
4. Benchtop appears with the other apps.

On Android the bench timers also ring when the app is closed or the screen is off: the app
hands each timer to the system clock. Allow notifications the first time it asks.

## iPhone and iPad

Apple only lets apps come from the App Store, so the iPhone version is the web app, which
behaves the same: its own icon, its own window, no browser bars, and it works offline.

1. Open <https://dinpj23jmpr-stack.github.io/benchtop-app/> **in Safari** (other browsers on iOS cannot add to the Home Screen).
2. Tap the Share button → *Add to Home Screen* → *Add*.

The *Install app* button in the top bar shows these steps on the device it is opened on.

Rather not send a link at all? Send `Benchtop.html` and let them open it from Files or Mail —
everything works, it just lives in the browser rather than on the Home Screen.

## Windows

1. Send `Benchtop-Setup-Windows.exe` (113 MB).
2. Windows says **"Windows protected your PC"**, because the installer is not signed with a
   paid certificate. Click *More info* → *Run anyway*.
3. It installs for that user only, so no administrator password is needed, and puts Benchtop
   on the desktop and in the Start menu. It uninstalls from *Add or remove programs*.

Prefer nothing installed? `Benchtop-win32-x64.zip` — unzip and run `Benchtop.exe`.

## Mac

1. Send `Benchtop-mac-arm64.zip` (Apple silicon: M1 and later) or `Benchtop-mac-x64.zip` (Intel).
2. They unzip it and double-click **Install on a Mac.command**. That copies Benchtop to
   Applications and signs it for their Mac, which macOS needs for an app that did not come
   from the App Store or a paid developer account.
3. If macOS refuses to open the `.command` file: right-click it → *Open* → *Open*.

## Linux

Unzip `Benchtop-linux-x64.zip` and run `./Benchtop.sh`. To get it in the applications menu,
move the folder to `/opt/benchtop` and copy `benchtop.desktop` into
`~/.local/share/applications/`.

---

## Before you send it

Open `js/config.js` and fill in the three lines:

```js
window.BenchConfig = {
  to: 'Mei',                       // "Merry Christmas, Mei"
  from: 'Dinh',
  message: ''                      // leave empty for the standard note
};
```

Then rebuild whichever files you are sending:

```bash
node build.js                                   # dist/Benchtop.html
./android/build.sh                              # android/Benchtop.apk
cd desktop && npm install && node make-portable.js win32-x64 linux-x64 && node make-mac.js
makensis -DSRC=desktop/release/win-unpacked -DOUT=dist/Benchtop-Setup-Windows.exe -DICON=icons/benchtop.ico tools/benchtop.nsi
```

## A word about the warnings

Windows, macOS and Android all warn about apps that are not signed by a paid developer
account (99 USD a year for Apple, a few hundred for a Windows certificate). The warnings are
about who signed the app, not about what it does. Benchtop asks for no accounts, reads no
files, and the Android version has no internet permission at all — it cannot phone home.
