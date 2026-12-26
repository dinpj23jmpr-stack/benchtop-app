#!/usr/bin/env node
/* Builds dist/Benchtop.html: the whole app (CSS, fonts, scripts, icon) in one file that opens by double-click, offline.
   Usage: node build.js        Edit js/config.js first to personalise the gift note. */
const fs = require('fs'), path = require('path');
const root = __dirname, rd = f => fs.readFileSync(path.join(root, f), 'utf8');
let html = rd('index.html');

/* CSS: fonts as data URIs, then the app styles (drop the @import of fonts.css) */
const fonts = rd('css/fonts.css').replace(/url\(\.\.\/(fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, f)).toString('base64')})`);
const css = fonts + '\n' + rd('css/app.css').replace(/@import url\(fonts\.css\);?/, '');
html = html.replace('<link rel="stylesheet" href="css/app.css">', () => `<style>\n${css}\n</style>`);

/* PWA links make no sense inside a single local file; inline the icon instead */
html = html.replace(/<link rel="manifest"[^>]*>\n?/, '');
html = html.replace(/<link rel="apple-touch-icon"[^>]*>\n?/, '');
html = html.replace('<link rel="icon" href="icons/icon.svg" type="image/svg+xml">', () => `<link rel="icon" href="data:image/svg+xml;base64,${fs.readFileSync(path.join(root, 'icons/icon.svg')).toString('base64')}" type="image/svg+xml">`);

/* scripts, in page order */
let n = 0;
html = html.replace(/<script src="(js\/[^"]+)"><\/script>/g, (_, f) => {
  n++; const code = rd(f);
  if (/<\/script/i.test(code)) throw new Error(f + ' contains </script');
  return `<script>\n/* ${f} */\n${code}\n</script>`;
});
if (/(href|src)="(css|js|fonts|icons)\//.test(html)) throw new Error('an asset reference was not inlined');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', 'Benchtop.html');
fs.writeFileSync(out, html);
console.log(`dist/Benchtop.html  ${(fs.statSync(out).size / 1024).toFixed(0)} KB  (${n} scripts inlined)`);
