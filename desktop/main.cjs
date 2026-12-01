// Prismfall desktop — Electron main process.
// Opens one game window that loads the desktop build (dist/desktop/index.html).
const { app, BrowserWindow, ipcMain, Menu, screen, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const GAME_HTML = path.join(__dirname, '..', 'dist', 'desktop', 'index.html');
const ICON = path.join(__dirname, 'resources', 'icon.png');

/** @type {BrowserWindow | null} */
let win = null;

// ── Remember window size / position / fullscreen between launches ─────────
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

function loadWindowState() {
  try {
    return JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
  } catch {
    return {};
  }
}

function saveWindowState() {
  if (!win || win.isDestroyed()) return;
  const state = { bounds: win.getNormalBounds(), maximized: win.isMaximized(), fullscreen: win.isFullScreen() };
  try {
    fs.writeFileSync(stateFile(), JSON.stringify(state));
  } catch {
    /* not critical */
  }
}

/** Only reuse saved bounds if they're still visible on a connected display. */
function visibleBounds(bounds) {
  if (!bounds) return {};
  const onScreen = screen.getAllDisplays().some(({ workArea: a }) =>
    bounds.x < a.x + a.width && bounds.x + bounds.width > a.x && bounds.y < a.y + a.height && bounds.y + bounds.height > a.y
  );
  return onScreen ? bounds : { width: bounds.width, height: bounds.height };
}

function toggleFullscreen() {
  if (win) win.setFullScreen(!win.isFullScreen());
}

function createWindow() {
  const state = loadWindowState();
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    ...visibleBounds(state.bounds),
    minWidth: 480,
    minHeight: 640,
    title: 'Prismfall',
    icon: ICON,
    backgroundColor: '#c9ccc4',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });

  win.once('ready-to-show', () => {
    if (state.maximized) win.maximize();
    if (state.fullscreen) win.setFullScreen(true);
    win.show();
  });

  const notifyFullscreen = () => win && win.webContents.send('window:fullscreen-changed', win.isFullScreen());
  win.on('enter-full-screen', notifyFullscreen);
  win.on('leave-full-screen', notifyFullscreen);
  win.on('close', saveWindowState);
  win.on('closed', () => (win = null));

  // Keyboard: F11 or Alt+Enter toggles fullscreen. DevTools only in development.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
      event.preventDefault();
      toggleFullscreen();
    } else if (!app.isPackaged && input.control && input.shift && input.key.toLowerCase() === 'i') {
      win.webContents.toggleDevTools();
    }
  });

  // The game never navigates; open any web link in the user's browser instead.
  win.webContents.on('will-navigate', (event, url) => {
    if (url !== win.webContents.getURL()) event.preventDefault();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });

  void win.loadFile(GAME_HTML);
}

// ── Native actions the game can ask for (see preload.cjs) ──────────────────
ipcMain.on('window:is-fullscreen', (event) => {
  event.returnValue = Boolean(win && win.isFullScreen());
});
ipcMain.handle('window:toggle-fullscreen', () => toggleFullscreen());
ipcMain.on('app:quit', () => app.quit());

// ── App lifecycle ──────────────────────────────────────────────────────────
if (!app.requestSingleInstanceLock()) {
  app.quit(); // already running — the first instance gets focused below
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => app.quit());
}
