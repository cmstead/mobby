const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("timerDisplay", Object.freeze({
  onState: (callback) => ipcRenderer.on("mob-timer:display-state", (_event, state) => callback(state)),
  hover: () => ipcRenderer.send("mob-timer:display-hover")
}));
