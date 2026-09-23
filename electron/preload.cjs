const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('pomodoroAPI', {
  resizeWindow: (width, height) => ipcRenderer.invoke('pomodoro:resize-window', { width, height }),
  notify: (title, body) => ipcRenderer.invoke('pomodoro:notify', { title, body }),
  quit: () => ipcRenderer.invoke('pomodoro:quit'),
  dragStart: () => ipcRenderer.send('pomodoro:drag-start'),
  dragMove: () => ipcRenderer.send('pomodoro:drag-move'),
  dragEnd: () => ipcRenderer.send('pomodoro:drag-end'),
  getPathForFile: (file) => webUtils.getPathForFile(file),
  readAudioFile: (path) => ipcRenderer.invoke('pomodoro:read-audio-file', path),
});
