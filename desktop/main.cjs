/** The desktop shell. It serves the finished build from inside the package on its own origin, opens one window, and lets nothing in or out:
 *  no network, no permissions, no other pages. The game keeps its saves in this app's own profile folder. */
'use strict';
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, session } = require('electron');
const fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..', 'dist'), HOME = 'game://t13/index.html', DEV = process.env.T13_DEV_URL, QUERY = process.argv.includes('--debug-hooks') ? '?debug' : '';
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', ogg: 'audio/ogg', glb: 'model/gltf-binary', woff2: 'font/woff2', wasm: 'application/wasm' };
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
app.setName('The 13th Floor');
app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('ignore-gpu-blocklist'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-background-networking'); app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,MediaSessionService');
if (!app.requestSingleInstanceLock()) app.quit();
let win = null;
/** window size and full-screen choice survive a restart */
const STATE = () => path.join(app.getPath('userData'), 'window.json'); const recall = () => { try { return JSON.parse(fs.readFileSync(STATE(), 'utf8')); } catch { return { full: true }; } }; const remember = () => { if (!win || win.isDestroyed()) return; try { fs.writeFileSync(STATE(), JSON.stringify({ full: win.isFullScreen(), max: win.isMaximized(), bounds: win.getNormalBounds() })); } catch { /* not worth stopping for */ } };
async function serve(req) {
  const u = new URL(req.url), rel = path.normalize(decodeURIComponent(u.pathname)).replace(/^([/\\]|\.\.([/\\]|$))+/, ''), file = path.join(ROOT, rel || 'index.html'); if (!file.startsWith(ROOT)) return new Response('', { status: 403 });
  try { const b = await fs.promises.readFile(file); return new Response(b, { headers: { 'content-type': MIME[path.extname(file).slice(1).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-cache' } }); } catch { return new Response('', { status: 404 }); }
}
function open() {
  const s = recall(), b = s.bounds ?? {}; win = new BrowserWindow({ width: b.width ?? 1280, height: b.height ?? 720, x: b.x, y: b.y, minWidth: 960, minHeight: 540, show: false, backgroundColor: '#050607', title: 'The 13th Floor', icon: path.join(ROOT, 'icon.png'), autoHideMenuBar: true, fullscreen: s.full !== false && !process.argv.includes('--windowed'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false, devTools: !app.isPackaged } });
  if (s.max && !s.full) win.maximize(); Menu.setApplicationMenu(null); const wc = win.webContents; wc.setWindowOpenHandler(() => ({ action: 'deny' })); wc.on('will-navigate', (e, url) => { if (!url.startsWith('game://') && !(DEV && url.startsWith(DEV))) e.preventDefault(); });
  wc.on('before-input-event', (e, i) => { if (i.type !== 'keyDown') return; if (i.key === 'F11' || (i.alt && i.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } else if ((i.control || i.meta) && ['r', 'w', '+', '-', '=', '0'].includes(i.key.toLowerCase())) e.preventDefault(); });
  wc.on('render-process-gone', (_e, d) => { if (d.reason === 'clean-exit') return; const n = dialog.showMessageBoxSync(win, { type: 'error', title: 'The 13th Floor', message: 'The game stopped unexpectedly.', detail: `Your last autosave is safe. (${d.reason})`, buttons: ['Start again', 'Close'] }); if (n === 0) win.loadURL(DEV ?? HOME + QUERY); else app.quit(); });
  win.once('ready-to-show', () => win.show()); win.on('close', remember); win.on('closed', () => { win = null; }); void win.loadURL(DEV ?? HOME + QUERY);
}
app.whenReady().then(() => {
  const ses = session.defaultSession; protocol.handle('game', serve); /* nothing to spell, so no dictionaries to fetch */ ses.setSpellCheckerEnabled(false); if (process.platform !== 'darwin') ses.setSpellCheckerLanguages([]); ses.setPermissionRequestHandler((_w, p, ok) => ok(p === 'pointerLock' || p === 'fullscreen')); ses.setPermissionCheckHandler((_w, p) => p === 'pointerLock' || p === 'fullscreen');
  /* the game never needs the internet, so it does not get it */ ses.webRequest.onBeforeRequest((d, ok) => ok({ cancel: !/^(game|devtools|blob|data):/.test(d.url) && !(DEV && d.url.startsWith(DEV.replace(/\/$/, ''))) && !(DEV && d.url.startsWith('ws:')) }));
  ipcMain.on('quit', () => { remember(); app.quit(); }); ipcMain.handle('fullscreen', (_e, on) => { if (win) win.setFullScreen(on === undefined ? !win.isFullScreen() : !!on); return win?.isFullScreen() ?? false; }); open();
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } }); app.on('window-all-closed', () => app.quit());
