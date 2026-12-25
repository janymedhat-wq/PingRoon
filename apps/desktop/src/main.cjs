const { app, BrowserWindow } = require('electron');
const URL = 'http://localhost:5173';
app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 1440, height: 850, minWidth: 940, minHeight: 600, backgroundColor: '#15141d',
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#15141d', symbolColor: '#ececf4', height: 47 },
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // Vite may still be starting, so retry until it answers.
  win.webContents.on('did-fail-load', () => setTimeout(() => win.loadURL(URL), 800));
  // ask which screen or window to share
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
  win.loadURL(URL);
});
app.on('window-all-closed', () => app.quit());
