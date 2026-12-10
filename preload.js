const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  info: () => ipcRenderer.invoke("app-info"),
  checkUpdates: () => ipcRenderer.invoke("check-updates"),
  installUpdate: () => ipcRenderer.invoke("install-update"),
  openDataFolder: () => ipcRenderer.invoke("open-data-folder"),
  onUpdate: (fn) => ipcRenderer.on("update", (_e, info) => fn(info)),
});
