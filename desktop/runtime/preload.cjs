const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('doomPC', {
  toggleScreen: () => ipcRenderer.send('screen-mode'),
  quit: () => ipcRenderer.send('quit-game'),
})
