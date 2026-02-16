const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  sendMessage: (message) => ipcRenderer.send("message", message),

  onMessage: (callback) => ipcRenderer.on("message", callback),

  getVersion: () => ipcRenderer.invoke("get-version"),

  minimize: () => ipcRenderer.send("minimize-window"),

  maximize: () => ipcRenderer.send("maximize-window"),

  close: () => ipcRenderer.send("close-window"),

  getScreenSources: () => ipcRenderer.invoke("get-screen-sources"),
});
