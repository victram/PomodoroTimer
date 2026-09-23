const { app, BrowserWindow, ipcMain, Tray, Menu, Notification, nativeImage, screen, powerSaveBlocker } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');

const SQUARE_SIZE = 200;

let mainWindow = null;
let tray = null;
let dragAnchor = null;

app.setAppUserModelId('com.pomodorotimer.app');
// Second instance guard: keep a single tray/window alive.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: SQUARE_SIZE,
    height: SQUARE_SIZE,
    resizable: false,
    frame: false,
    transparent: false,
    fullscreenable: false,
    maximizable: false,
    minimizable: true,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#1b1d23',
    icon: path.join(__dirname, '../public/icon-256.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      // The countdown must keep ticking (and fire notifications) while the
      // widget sits unfocused in a corner — without this, Chromium throttles
      // timers in backgrounded/occluded windows down to near a standstill.
      backgroundThrottling: false,
    },
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
    // Auto-open so console errors are visible without knowing to press F12 —
    // detached so it doesn't eat into the tiny 200x200 widget's own space.
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // The constructor option alone isn't always enough to beat other apps'
  // fullscreen/on-top windows (e.g. a fullscreen video) — the explicit
  // 'screen-saver' level keeps this widget above those too.
  mainWindow.setAlwaysOnTop(true, 'screen-saver');

  mainWindow.once('ready-to-show', () => mainWindow.show());

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, '../public/tray-icon.png'));
  tray = new Tray(icon);
  tray.setToolTip('Pomodoro Timer');
  const menu = Menu.buildFromTemplate([
    {
      label: 'Mostrar',
      click: () => {
        mainWindow.show();
        mainWindow.focus();
      },
    },
    { type: 'separator' },
    {
      label: 'Salir',
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
  tray.on('click', () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

app.whenReady().then(() => {
  createWindow();
  createTray();
  // webPreferences.backgroundThrottling only stops Chromium's own JS-timer
  // throttling. Windows 11 additionally applies OS-level power throttling
  // (EcoQoS) to processes that aren't focused, which slows this app's timer
  // ticks too — this blocker keeps the whole process at normal priority so
  // the countdown (and its last-5-seconds beep/flash) stays accurate while
  // the widget sits unfocused in a corner. Never stopped; it's released
  // automatically when the app quits.
  powerSaveBlocker.start('prevent-app-suspension');
});

app.on('before-quit', () => {
  app.isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('pomodoro:resize-window', (_event, { width, height }) => {
  if (!mainWindow) return;

  // setSize() alone keeps the window's top-left corner fixed, which can push
  // a widget parked near a screen edge (the usual spot for one) mostly
  // off-screen or under the taskbar when it grows for the settings view.
  // Keep it centered on where it was, clamped to the current display instead.
  const targetWidth = Math.round(width);
  const targetHeight = Math.round(height);
  const bounds = mainWindow.getBounds();
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  const { workArea } = screen.getDisplayMatching(bounds);

  const x = Math.round(
    Math.min(Math.max(centerX - targetWidth / 2, workArea.x), workArea.x + workArea.width - targetWidth),
  );
  const y = Math.round(
    Math.min(Math.max(centerY - targetHeight / 2, workArea.y), workArea.y + workArea.height - targetHeight),
  );

  mainWindow.setResizable(true);
  mainWindow.setBounds({ x, y, width: targetWidth, height: targetHeight });
  mainWindow.setResizable(false);
});

ipcMain.handle('pomodoro:notify', (_event, { title, body }) => {
  if (Notification.isSupported()) {
    new Notification({ title, body, silent: true }).show();
  }
});

ipcMain.handle('pomodoro:quit', () => {
  app.isQuitting = true;
  app.quit();
});

// Lets the renderer play a user-picked local audio file (e.g. a lofi track)
// as study background sound. The renderer only ever gets a File object from
// <input type="file">, whose bytes it can't read itself without Node access
// — so the path is resolved via webUtils in preload, and the actual bytes
// are handed over here through a real fs read, decoded client-side with
// Web Audio.
ipcMain.handle('pomodoro:read-audio-file', async (_event, filePath) => {
  const buffer = await fs.readFile(filePath);
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
});

// Manual window dragging, replacing -webkit-app-region: drag entirely.
// That CSS region is enforced natively (WM_NCHITTEST on Windows) *before*
// Chromium's own input handling ever sees the click — a known source of
// swallowed clicks on controls that sit inside or near a drag region. Doing
// the drag ourselves means every element behaves like normal page content,
// so a click on a button is never at risk of being reinterpreted as
// "start moving the window" by the OS.
ipcMain.on('pomodoro:drag-start', () => {
  if (!mainWindow) return;
  const cursor = screen.getCursorScreenPoint();
  const [winX, winY] = mainWindow.getPosition();
  dragAnchor = { cursorX: cursor.x, cursorY: cursor.y, winX, winY };
});

ipcMain.on('pomodoro:drag-move', () => {
  if (!dragAnchor || !mainWindow) return;
  const cursor = screen.getCursorScreenPoint();
  mainWindow.setPosition(
    dragAnchor.winX + (cursor.x - dragAnchor.cursorX),
    dragAnchor.winY + (cursor.y - dragAnchor.cursorY),
  );
});

ipcMain.on('pomodoro:drag-end', () => {
  dragAnchor = null;
});
