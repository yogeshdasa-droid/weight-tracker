const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  info: () => ipcRenderer.invoke("app-info"),
  checkUpdates: () => ipcRenderer.invoke("check-updates"),
  installUpdate: () => ipcRenderer.invoke("install-update"),
  onUpdate: (fn) => ipcRenderer.on("update", (_e, info) => fn(info)),
  openDataFolder: () => ipcRenderer.invoke("open-data-folder"),
  readScale: (dataUrl) => ipcRenderer.invoke("read-scale", dataUrl),
  saveApiKey: (key) => ipcRenderer.invoke("save-api-key", key),
  removeApiKey: () => ipcRenderer.invoke("remove-api-key"),
  backup: () => ipcRenderer.invoke("backup"),
  restore: () => ipcRenderer.invoke("restore"),
  exportExcel: (sheets) => ipcRenderer.invoke("export-excel", sheets),
  makeReport: (params) => ipcRenderer.invoke("make-report", params),
  reportReady: (info) => ipcRenderer.send("report-ready", info),
  coachAsk: (req) => ipcRenderer.invoke("coach-ask", req),
  coachStop: () => ipcRenderer.invoke("coach-stop"),
  localModels: (url) => ipcRenderer.invoke("local-models", url),
  offSearch: (q) => ipcRenderer.invoke("off-search", q),
  onCoach: (cb) => ipcRenderer.on("coach-event", (_e, ev) => cb(ev)),
});
