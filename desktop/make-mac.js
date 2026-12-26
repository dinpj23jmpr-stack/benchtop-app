#!/usr/bin/env node
/* Builds Benchtop.app for macOS from Electron's official release, on any machine.
 *
 *   node make-mac.js arm64 x64          (default: both)
 *
 * The app cannot be signed here, because only a Mac (or an Apple signing tool) can do that,
 * so the zip carries "Install on a Mac.command": the friend double-clicks it once and their
 * own Mac copies the app to Applications and signs it for that Mac. See the README.
 */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { downloadArtifact } = require('@electron/get');

const version = require('./node_modules/electron/package.json').version;
const appVersion = require('./package.json').version;
const root = __dirname, out = path.join(root, 'release');
const archs = process.argv.slice(2).length ? process.argv.slice(2) : ['arm64', 'x64'];

const plistSet = (plist, key, value) =>
  plist.replace(new RegExp(`(<key>${key}</key>\\s*<string>)[^<]*(</string>)`), `$1${value}$2`);

(async () => {
  execFileSync('node', [path.join(root, 'prepare.js')], { stdio: 'inherit' });
  fs.mkdirSync(out, { recursive: true });

  for (const arch of archs) {
    const zip = await downloadArtifact({ version, platform: 'darwin', arch, artifactName: 'electron' });
    const dir = path.join(out, `Benchtop-mac-${arch}`);
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    execFileSync('unzip', ['-q', '-o', zip, '-d', dir]);

    const app = path.join(dir, 'Benchtop.app');
    fs.renameSync(path.join(dir, 'Electron.app'), app);
    const contents = path.join(app, 'Contents'), res = path.join(contents, 'Resources');

    // the launcher binary and everything that names it
    fs.renameSync(path.join(contents, 'MacOS', 'Electron'), path.join(contents, 'MacOS', 'Benchtop'));
    let plist = fs.readFileSync(path.join(contents, 'Info.plist'), 'utf8');
    plist = plistSet(plist, 'CFBundleExecutable', 'Benchtop');
    plist = plistSet(plist, 'CFBundleName', 'Benchtop');
    plist = plistSet(plist, 'CFBundleDisplayName', 'Benchtop');
    plist = plistSet(plist, 'CFBundleIdentifier', 'app.benchtop.lab');
    plist = plistSet(plist, 'CFBundleIconFile', 'benchtop.icns');
    plist = plistSet(plist, 'CFBundleShortVersionString', appVersion);
    plist = plistSet(plist, 'CFBundleVersion', appVersion);
    plist = /LSApplicationCategoryType/.test(plist)
      ? plistSet(plist, 'LSApplicationCategoryType', 'public.app-category.education')
      : plist.replace('<key>CFBundleName</key>',
          '<key>LSApplicationCategoryType</key>\n\t<string>public.app-category.education</string>\n\t<key>CFBundleName</key>');
    if (!/CFBundleDisplayName/.test(plist)) {
      plist = plist.replace('<key>CFBundleName</key>',
        '<key>CFBundleDisplayName</key>\n\t<string>Benchtop</string>\n\t<key>CFBundleName</key>');
    }
    fs.writeFileSync(path.join(contents, 'Info.plist'), plist);

    // icon and app files
    fs.rmSync(path.join(res, 'electron.icns'), { force: true });
    fs.copyFileSync(path.join(root, '..', 'icons', 'benchtop.icns'), path.join(res, 'benchtop.icns'));
    fs.rmSync(path.join(res, 'default_app.asar'), { force: true });
    const appDir = path.join(res, 'app');
    fs.mkdirSync(appDir, { recursive: true });
    fs.copyFileSync(path.join(root, 'main.js'), path.join(appDir, 'main.js'));
    fs.cpSync(path.join(root, 'app'), path.join(appDir, 'app'), { recursive: true });
    fs.writeFileSync(path.join(appDir, 'package.json'),
      JSON.stringify({ name: 'benchtop', productName: 'Benchtop', version: appVersion, main: 'main.js' }, null, 2));

    // Electron's own signature no longer matches the changed bundle: drop it, so macOS sees an
    // unsigned app (which the install script signs) rather than a broken one, which it would refuse.
    fs.rmSync(path.join(contents, '_CodeSignature'), { recursive: true, force: true });

    fs.writeFileSync(path.join(dir, 'Install on a Mac.command'), INSTALLER, { mode: 0o755 });
    fs.writeFileSync(path.join(dir, 'README.txt'), MAC_README);

    const zipOut = path.join(out, `Benchtop-mac-${arch}.zip`);
    fs.rmSync(zipOut, { force: true });
    execFileSync('zip', ['-q', '-r', '-y', zipOut, path.basename(dir)], { cwd: out });   // -y keeps symlinks
    console.log(`${path.basename(zipOut)}  ${(fs.statSync(zipOut).size / 1048576).toFixed(0)} MB`);
  }
})().catch(e => { console.error(e); process.exit(1); });

const INSTALLER = `#!/bin/bash
# Puts Benchtop in your Applications folder. Double-click this file.
# It uses two tools that come with macOS: xattr (to clear the "downloaded from the internet"
# mark) and codesign (to sign the app for this Mac, which macOS needs before it will run).
set -e
cd "$(dirname "$0")"
echo "Installing Benchtop…"
rm -rf /Applications/Benchtop.app
cp -R Benchtop.app /Applications/
xattr -cr /Applications/Benchtop.app || true
codesign --force --deep --sign - /Applications/Benchtop.app
echo
echo "Done. Benchtop is in your Applications folder."
echo "Opening it now — you can close this window."
open /Applications/Benchtop.app
`;

const MAC_README = `Benchtop for macOS
==================

Double-click "Install on a Mac.command".

It copies Benchtop into your Applications folder and signs it for your Mac, which macOS
asks for because this app is not signed by a paid Apple developer account. The two commands
it runs (xattr and codesign) are part of macOS.

If macOS says the .command file cannot be opened because it is from an unidentified
developer: right-click it, choose Open, then Open again.

Prefer to do it by hand? In Terminal:

    cp -R Benchtop.app /Applications/
    xattr -cr /Applications/Benchtop.app
    codesign --force --deep --sign - /Applications/Benchtop.app

Benchtop works with no internet connection and sends nothing anywhere.
`;
