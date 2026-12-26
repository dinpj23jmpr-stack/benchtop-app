/* Assembles portable, no-install folders + zips from Electron's official prebuilt binaries (no wine, no signing tools needed).
   Usage: node make-portable.js win32-x64 linux-x64 darwin-arm64 ...     Output: release/Benchtop-<platform>-<arch>.zip
   Unsigned: Windows SmartScreen / macOS Gatekeeper will warn the first time (see README). */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { downloadArtifact } = require('@electron/get');
const version = require('./node_modules/electron/package.json').version;
const targets = process.argv.slice(2); if (!targets.length) { console.log('usage: node make-portable.js win32-x64 linux-x64 darwin-arm64'); process.exit(1); }
execFileSync('node', [path.join(__dirname, 'prepare.js')], { stdio: 'inherit' });
const out = path.join(__dirname, 'release'); fs.mkdirSync(out, { recursive: true });

(async () => {
  for (const t of targets) {
    const [platform, arch] = t.split('-');
    const zip = await downloadArtifact({ version, platform, arch, artifactName: 'electron' });
    const dir = path.join(out, `Benchtop-${t}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    execFileSync('unzip', ['-q', '-o', zip, '-d', dir]);
    const appDir = platform === 'darwin' ? path.join(dir, 'Electron.app', 'Contents', 'Resources', 'app') : path.join(dir, 'resources', 'app');
    const res = path.dirname(appDir); fs.rmSync(path.join(res, 'default_app.asar'), { force: true });
    fs.mkdirSync(appDir, { recursive: true });
    fs.copyFileSync(path.join(__dirname, 'main.js'), path.join(appDir, 'main.js'));
    fs.cpSync(path.join(__dirname, 'app'), path.join(appDir, 'app'), { recursive: true });
    fs.writeFileSync(path.join(appDir, 'package.json'), JSON.stringify({ name: 'benchtop', productName: 'Benchtop', version: require('./package.json').version, main: 'main.js' }, null, 2));
    if (platform === 'win32') {
      fs.renameSync(path.join(dir, 'electron.exe'), path.join(dir, 'Benchtop.exe'));
      try {   // put Benchtop's icon in the .exe (no wine needed); see tools/win-icon.py
        execFileSync('python3', [path.join(__dirname, '..', 'tools', 'win-icon.py'),
          path.join(dir, 'Benchtop.exe'), path.join(__dirname, '..', 'icons', 'icon-1024.png')], { stdio: 'inherit' });
      } catch (e) { console.log('  (could not set the .exe icon: ' + e.message.split('\n')[0] + ')'); }
      fs.writeFileSync(path.join(dir, 'README.txt'), 'Benchtop\r\n\r\nDouble-click Benchtop.exe. Nothing to install; to remove it, delete this folder.\r\nWindows may say "Windows protected your PC" the first time (the app is not code-signed): click More info, then Run anyway.\r\nTip: right-click Benchtop.exe > Send to > Desktop (create shortcut).\r\n');
    } else if (platform === 'linux') {
      fs.renameSync(path.join(dir, 'electron'), path.join(dir, 'benchtop'));
      fs.writeFileSync(path.join(dir, 'Benchtop.sh'), '#!/bin/sh\ncd "$(dirname "$(readlink -f "$0")")"\nexec ./benchtop --no-sandbox "$@"\n', { mode: 0o755 });
      fs.copyFileSync(path.join(__dirname, '..', 'icons', 'icon-512.png'), path.join(dir, 'benchtop.png'));
      fs.writeFileSync(path.join(dir, 'benchtop.desktop'),
        '[Desktop Entry]\nType=Application\nName=Benchtop\nComment=Biology lab calculators, offline\n' +
        'Exec=/opt/benchtop/Benchtop.sh\nIcon=/opt/benchtop/benchtop.png\nTerminal=false\nCategories=Education;Science;\n');
      fs.writeFileSync(path.join(dir, 'README.txt'),
        'Benchtop\n\nRun ./Benchtop.sh. Nothing to install; to remove it, delete this folder.\n\n' +
        'To get it in your applications menu, move this folder to /opt/benchtop and copy\n' +
        'benchtop.desktop into ~/.local/share/applications/ (or edit the paths inside it).\n');
    } else if (platform === 'darwin') {
      fs.renameSync(path.join(dir, 'Electron.app'), path.join(dir, 'Benchtop.app'));
      fs.writeFileSync(path.join(dir, 'README.txt'), 'Drag Benchtop.app to Applications. The first time, right-click it > Open (the app is not signed or notarized, so a double-click is blocked by Gatekeeper).\n');
    }
    const zipOut = path.join(out, `Benchtop-${t}.zip`); fs.rmSync(zipOut, { force: true });
    execFileSync('zip', ['-q', '-r', '-y', zipOut, `Benchtop-${t}`], { cwd: out });
    console.log(`${path.basename(zipOut)}  ${(fs.statSync(zipOut).size / 1048576).toFixed(0)} MB`);
  }
})().catch(e => { console.error(e); process.exit(1); });
