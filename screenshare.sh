#!/usr/bin/env bash
# PingRoom: screen sharing in the desktop window.
set -euo pipefail
[ -f apps/desktop/src/main.cjs ] || { echo "Run this inside the pingroom folder."; exit 1; }
node - <<'EOF'
const fs = require('fs');
const file = 'apps/desktop/src/main.cjs';
let s = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
if (s.includes('setDisplayMediaRequestHandler')) { console.log('Screen sharing is already set up.'); process.exit(0); }
const marker = '  win.loadURL(URL);\n});';
if (!s.includes(marker)) throw new Error('Could not update main.cjs. Was it edited by hand?');
s = s.replace(marker, () => `  // ask which screen or window to share
  win.webContents.session.setDisplayMediaRequestHandler(async (request, done) => {
    const { desktopCapturer, dialog } = require('electron');
    let source;
    if (request.securityOrigin.startsWith(URL)) {
      const sources = (await desktopCapturer.getSources({ types: ['screen', 'window'] })).slice(0, 8);
      const { response } = await dialog.showMessageBox(win, {
        message: 'What do you want to share?', buttons: [...sources.map((s) => s.name.slice(0, 60)), 'Cancel'], cancelId: sources.length,
      });
      source = sources[response];
    }
    try { done(source ? { video: source } : {}); } catch { /* cancelled */ }
  });
` + marker);
fs.writeFileSync(file, s);
EOF
echo "Done. Stop pnpm dev with Ctrl+C and start it again."
