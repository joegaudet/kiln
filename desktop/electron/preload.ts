// The preload script of the window (NFR-1). It gives the page one function,
// kiln.invoke(channel, payload), on one IPC channel, and the platform for the title bar. The
// page gets no part of ipcRenderer (Electron security checklist, item 20).
// https://github.com/electron/electron/blob/v45.6.1/docs/tutorial/ipc.md
import { contextBridge, ipcRenderer } from 'electron'
import type { KilnBridge } from '@kiln/host'

contextBridge.exposeInMainWorld('kiln', {
  invoke: (channel, payload) => ipcRenderer.invoke('kiln', channel, payload),
  platform: process.platform,
} satisfies KilnBridge)
