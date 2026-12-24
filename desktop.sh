#!/usr/bin/env bash
# PingRoom: tray icon, screen sharing and Windows installer.
# Usage: bash desktop.sh https://your-app.onrender.com
set -euo pipefail
[ -f apps/desktop/src/main.cjs ] || { echo "Run this inside the pingroom folder."; exit 1; }
URL="${1:-}"
[[ "$URL" == https://* ]] || { echo "Give your live address: bash desktop.sh https://your-app.onrender.com"; exit 1; }
mkdir -p apps/desktop/build
printf '{ "url": "%s" }\n' "${URL%/}" > apps/desktop/src/config.json

# draw the app icon
node - <<'EOF'
const fs = require('fs'), zlib = require('zlib');
const size = 256, rows = [];
const bars = [[52, 30], [90, 70], [128, 130], [166, 90], [204, 40]];
for (let y = 0; y < size; y++) {
  const row = Buffer.alloc(1 + size * 4);
  for (let x = 0; x < size; x++) {
    const white = bars.some(([cx, h]) => Math.abs(x - cx) < 11 && Math.abs(y - 128) < h / 2 + 8);
    row.set(white ? [255, 255, 255, 255] : [91, 75, 240, 255], 1 + x * 4);
  }
  rows.push(row);
}
const crc = b => { let c = ~0; for (const v of b) { c ^= v; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), sum = Buffer.alloc(4);
  len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};
const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 6, 0, 0, 0], 8);
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
fs.writeFileSync('apps/desktop/build/icon.png', png);
fs.writeFileSync('apps/desktop/src/icon.png', png);
EOF

cat > apps/desktop/src/main.cjs <<'EOF'
const { app, BrowserWindow, Menu, Tray, desktopCapturer, dialog, session, shell } = require('electron');
const path = require('node:path');
const URL_ = app.isPackaged ? require('./config.json').url : 'http://localhost:5173';
const ORIGIN = new URL(URL_).origin;
let win, tray, quitting = false;

const show = () => { win.show(); win.focus(); };

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  app.setAppUserModelId('com.pingroom.app');
  const icon = path.join(__dirname, 'icon.png');
  win = new BrowserWindow({
    width: 1440, height: 850, minWidth: 940, minHeight: 600, backgroundColor: '#15141d', icon,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#15141d', symbolColor: '#ececf4', height: 47 },
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  const external = (url) => { if (url.startsWith('https://')) shell.openExternal(url); };
  win.webContents.setWindowOpenHandler(({ url }) => { external(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (new URL(url).origin !== ORIGIN) { e.preventDefault(); external(url); } });
  win.webContents.on('did-fail-load', () => setTimeout(() => win.loadURL(URL_), 3000));

  // only PingRoom itself may use the mic, camera and notifications
  session.defaultSession.setPermissionRequestHandler((wc, permission, done) =>
    done(new URL(wc.getURL()).origin === ORIGIN && ['media', 'notifications', 'fullscreen'].includes(permission)));

  // ask which screen or window to share
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, done) => {
    const sources = (await desktopCapturer.getSources({ types: ['screen', 'window'] })).slice(0, 8);
    const { response } = await dialog.showMessageBox(win, {
      message: 'What do you want to share?', buttons: [...sources.map((s) => s.name.slice(0, 60)), 'Cancel'], cancelId: sources.length,
    });
    try { done(sources[response] ? { video: sources[response] } : {}); } catch { /* cancelled */ }
  });

  // closing the window keeps PingRoom in the tray
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
  tray = new Tray(require('electron').nativeImage.createFromPath(icon).resize({ width: 16, height: 16 }));
  tray.setToolTip('PingRoom');
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open PingRoom', click: show }, { label: 'Quit', click: () => app.quit() }]));
  tray.on('click', show);
  win.loadURL(URL_);
});
app.on('second-instance', () => win && show());
app.on('before-quit', () => { quitting = true; });
EOF

node - <<'EOF'
const fs = require('fs');
const file = 'apps/desktop/package.json', p = JSON.parse(fs.readFileSync(file, 'utf8'));
Object.assign(p, { version: '0.1.0', description: 'PingRoom desktop app', author: 'PingRoom' });
p.scripts.dist = 'electron-builder --win --publish never';
p.build = { appId: 'com.pingroom.app', productName: 'PingRoom', files: ['src/**', 'package.json'], directories: { output: 'dist' }, win: { target: 'nsis', icon: 'build/icon.png' } };
fs.writeFileSync(file, JSON.stringify(p, null, 2) + '\n');
EOF
pnpm --filter @pingroom/desktop add --save-exact -D electron-builder@26.18.0
echo "Done. Build the installer with: pnpm --filter @pingroom/desktop dist"
