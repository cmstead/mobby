const { app, BrowserWindow, ipcMain, screen } = require("electron");
const path = require("node:path");

let mainWindow;
let timerWindow;
let timerState = null;
let timerWindowReady = false;
let timerOnRight = true;

function positionTimerWindow() {
  const { workArea } = screen.getDisplayMatching(mainWindow.getBounds());
  const [width, height] = timerWindow.getSize();
  timerWindow.setPosition(
    timerOnRight ? workArea.x + workArea.width - width : workArea.x,
    workArea.y + workArea.height - height
  );
}

function hideTimerWindow() {
  if (timerWindow && !timerWindow.isDestroyed()) timerWindow.hide();
}

function showTimerWindow() {
  if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isMinimized() || !timerState?.running) return;

  if (!timerWindow || timerWindow.isDestroyed()) {
    timerWindowReady = false;
    timerWindow = new BrowserWindow({
      width: 240,
      height: 118,
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      webPreferences: {
        preload: path.join(__dirname, "timer-preload.js"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });
    timerWindow.once("ready-to-show", () => {
      timerWindowReady = true;
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isMinimized() && timerState?.running) {
        timerWindow.webContents.send("mob-timer:display-state", timerState);
        positionTimerWindow();
        timerWindow.showInactive();
      }
    });
    timerWindow.loadFile(path.join(__dirname, "timer.html"));
  }

  timerOnRight = true;
  positionTimerWindow();
  if (timerWindowReady) {
    timerWindow.webContents.send("mob-timer:display-state", timerState);
    timerWindow.showInactive();
  }
}

let lastFullScreenExit = 0;

ipcMain.on("mob-timer:state", (event, state) => {
  if (!mainWindow || event.sender !== mainWindow.webContents) return;
  timerState = state;
  if (!timerState.running) {
    hideTimerWindow();
  } else if (mainWindow.isMinimized()) {
    if (timerWindow && !timerWindow.isDestroyed() && timerWindowReady) {
      if (timerWindow.isVisible()) timerWindow.webContents.send("mob-timer:display-state", timerState);
      else showTimerWindow();
    } else if (!timerWindow || timerWindow.isDestroyed()) {
      showTimerWindow();
    }
  }
});

ipcMain.on("mob-timer:display-hover", (event) => {
  if (!timerWindow || event.sender !== timerWindow.webContents || !timerWindow.isVisible()) return;
  timerOnRight = !timerOnRight;
  positionTimerWindow();
});

ipcMain.on("mob-timer:expiry-open", (event) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!window) return;

  window.setAlwaysOnTop(true, "screen-saver");
  window.show();
  window.focus();
  window.moveTop();
  window.setFullScreen(true);
});

ipcMain.on("mob-timer:expiry-close", (event) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!window || window.isDestroyed()) return;

  window.setAlwaysOnTop(false);
  lastFullScreenExit = Date.now();
  window.setFullScreen(false);
});

ipcMain.on("mob-timer:set-fullscreen", (event, shouldFullScreen) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!window || window.isDestroyed()) return;

  if (!shouldFullScreen) lastFullScreenExit = Date.now();
  window.setFullScreen(Boolean(shouldFullScreen));
});

ipcMain.on("mob-timer:minimize-window", (event) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!window || window.isDestroyed()) return;

  // macOS ignores minimize() while a fullscreen transition is in progress
  if (window.isFullScreen() || Date.now() - lastFullScreenExit < 2000) {
    let done = false;
    const minimizeNow = () => {
      if (done) return;
      done = true;
      window.removeListener("leave-full-screen", onLeave);
      if (!window.isDestroyed()) window.minimize();
    };
    const onLeave = () => setTimeout(minimizeNow, 100);
    window.once("leave-full-screen", onLeave);
    setTimeout(minimizeNow, 1500);
    if (window.isFullScreen()) window.setFullScreen(false);
    return;
  }

  window.minimize();
});

function createWindow() {
  const window = new BrowserWindow({
    width: 900,
    height: 760,
    minWidth: 620,
    minHeight: 620,
    backgroundColor: "#111827",
    title: "Mobby",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });

  mainWindow = window;
  window.on("minimize", showTimerWindow);
  window.on("restore", hideTimerWindow);
  window.on("show", hideTimerWindow);
  window.on("closed", () => {
    if (timerWindow && !timerWindow.isDestroyed()) timerWindow.destroy();
    timerWindow = null;
    mainWindow = null;
    timerState = null;
  });
  window.loadFile(path.join(__dirname, "index.html"));
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
