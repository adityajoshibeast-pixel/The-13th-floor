/** The only bridge between the game and the computer: leaving, and full screen. */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { quit: () => ipcRenderer.send('quit'), fullscreen: on => ipcRenderer.invoke('fullscreen', on) });
