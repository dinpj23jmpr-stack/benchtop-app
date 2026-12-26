/* Copies the web app (one folder up) into desktop/app so Electron and electron-builder can package it. */
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..'), dst = path.join(__dirname, 'app');
fs.rmSync(dst, { recursive: true, force: true }); fs.mkdirSync(dst, { recursive: true });
for (const f of ['index.html', 'css', 'js', 'fonts', 'icons']) fs.cpSync(path.join(src, f), path.join(dst, f), { recursive: true });
console.log('app files copied to desktop/app');
