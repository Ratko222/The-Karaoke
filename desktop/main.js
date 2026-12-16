// Karaoke Maker desktop app: serves the app's files on this computer only and shows them in a window.
// A fixed local address keeps your settings between launches; YouTube's player also needs a normal web address.
const { app, BrowserWindow, shell, session } = require('electron');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, 'app');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.css': 'text/css' };

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((ok) => {
    server.once('error', () => server.listen(0, '127.0.0.1', () => ok(server.address().port))); // the usual port is taken
    server.listen(47321, '127.0.0.1', () => ok(server.address().port));
  });
}

app.whenReady().then(async () => {
  const port = await serve();
  const home = `http://127.0.0.1:${port}/`;
  // microphone for the singing score; everything else the app asks for is allowed too, it only runs its own pages
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['media', 'clipboard-sanitized-write', 'fullscreen'].includes(perm)));
  const win = new BrowserWindow({ width: 1360, height: 880, minWidth: 380, minHeight: 600, backgroundColor: '#12062a', autoHideMenuBar: true,
    title: 'Karaoke Maker', icon: path.join(__dirname, 'build', 'icon.png') });
  // links to other sites (LRCLIB, Hugging Face, YouTube pages) open in the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => { if (!url.startsWith(home)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(home)) { e.preventDefault(); shell.openExternal(url); } });
  win.loadURL(home);
});
app.on('window-all-closed', () => app.quit());
