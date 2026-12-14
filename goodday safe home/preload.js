const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nanaDesktop', {
  listMedia: () => ipcRenderer.invoke('media:list'),
  readBinary: (filePath) => ipcRenderer.invoke('media:read-binary', filePath),
  openFolder: (kind) => ipcRenderer.invoke('media:open-folder', kind)
});
