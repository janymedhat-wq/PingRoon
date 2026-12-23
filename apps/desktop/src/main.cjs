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
  win.loadURL(URL);
});
app.on('window-all-closed', () => app.quit());
