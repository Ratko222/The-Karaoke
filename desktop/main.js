// Karaoke Maker desktop app: serves the app's files on this computer only and shows them in a window.
// A fixed local address keeps your settings between launches; YouTube's player also needs a normal web address.
const { app, BrowserWindow, shell, session } = require('electron');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, 'app');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.css': 'text/css', '.mp4': 'video/mp4' };

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end(); }
      const type = TYPES[path.extname(file)] || 'application/octet-stream', m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      if (m) { // part of a file (the video background seeks)
        const start = m[1] ? +m[1] : Math.max(0, st.size - +m[2]), end = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
        if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
        res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
        return fs.createReadStream(file, { start, end }).pipe(res);
      }
      res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': st.size });
      fs.createReadStream(file).pipe(res);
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
  // self-test used by the build: load the app, check it started, and quit
  if (process.env.KM_SMOKE) {
    const errors = [];
    win.webContents.on('console-message', (e, level, msg) => { if (level >= 3) errors.push(msg); });
    win.webContents.once('did-finish-load', async () => {
      await new Promise((r) => setTimeout(r, 4000));
      const r = await win.webContents.executeJavaScript("({title: document.title, h1: document.querySelector('h1').textContent.trim(), net: document.querySelector('#net').textContent, stage: !!document.querySelector('canvas'), sw: !!navigator.serviceWorker})");
      console.log('KM_SMOKE ' + JSON.stringify({ ...r, errors: errors.filter((m) => !/fonts\.g/.test(m)).slice(0, 5) }));
      app.exit(r.title === 'Karaoke Maker' && r.stage ? 0 : 1);
    });
  }
});
app.on('window-all-closed', () => app.quit());
