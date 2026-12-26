/* Benchtop desktop shell: loads the offline web app in a native window. No network access is needed or used. */
const { app, BrowserWindow, Menu, shell, session } = require('electron');
const path = require('path'), fs = require('fs');

const smoke = process.argv.includes('--smoke-test');
const shotArg = process.argv.find(a => a.startsWith('--shot='));
if (!smoke && !app.requestSingleInstanceLock()) app.quit();

const stateFile = () => path.join(app.getPath('userData'), 'window.json');
const readState = () => { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (e) { return {}; } };
let win = null;

function createWindow() {
  const st = smoke ? {} : readState();
  win = new BrowserWindow({
    width: st.width || 1180, height: st.height || 820, x: st.x, y: st.y, minWidth: 380, minHeight: 560,
    backgroundColor: '#faf9f7', title: 'Benchtop', show: !smoke, autoHideMenuBar: true,
    icon: path.join(__dirname, 'app', 'icons', 'icon-512.png'),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
  });
  if (st.maximized) win.maximize();
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  win.on('page-title-updated', e => e.preventDefault());       // keep the title the app sets (shows running timers)
  win.webContents.on('page-title-updated', (_, t) => win && win.setTitle(t));
  if (!smoke) win.on('close', () => { try { const b = win.getNormalBounds(); fs.writeFileSync(stateFile(), JSON.stringify({ ...b, maximized: win.isMaximized() })); } catch (e) { /* ignore */ } });
  if (smoke) runSmokeTest(win);
}

/* --smoke-test: load the app, check that every calculator mounted without errors, print a JSON report, exit */
function runSmokeTest(w) {
  const errors = [];
  w.webContents.on('console-message', (e) => { const lvl = e.level ?? e; if (lvl === 'error' || lvl === 3) errors.push(e.message || String(e)); });
  w.webContents.once('did-finish-load', async () => {
    try {
      await new Promise(r => setTimeout(r, 600));
      const report = await w.webContents.executeJavaScript(`(async () => {
        const ids = Bench.tools.map(t => t.id), bad = [];
        for (const id of ids) { location.hash = id; await new Promise(r => setTimeout(r, 120)); const s = document.getElementById('t-' + id); if (!s || s.hidden || !s.querySelector('.card')) bad.push(id); }
        return { tools: ids.length, notMounted: bad, notificationApi: 'Notification' in window, title: document.title, mathOk: Math.abs(Bench.math.rcfFromRpm(13000, 8) - 15115.4) < 1 };
      })()`);
      if (shotArg) { const img = await w.webContents.capturePage(); fs.writeFileSync(shotArg.slice(7), img.toPNG()); }
      console.log('SMOKE ' + JSON.stringify({ ...report, consoleErrors: errors }));
      app.exit(errors.length || report.notMounted.length || report.tools < 15 || !report.mathOk ? 1 : 0);
    } catch (err) { console.log('SMOKE FAIL ' + err.message); app.exit(1); }
  });
}

app.whenReady().then(() => {
  /* only notifications (for the timers) are ever allowed */
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(perm === 'notifications'));
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => perm === 'notifications');
  const isMac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' }
  ]));
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
