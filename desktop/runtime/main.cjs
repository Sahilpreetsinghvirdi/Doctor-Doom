const { app, BrowserWindow, Menu, protocol, net, ipcMain, screen, dialog, session } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const entry = 'reign://game/index.html'
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'reign',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
  },
])
app.setAppUserModelId('com.sahilpreetsinghvirdi.reignofash')
let win
const modeFile = () => path.join(app.getPath('userData'), 'display.json')
function toggle() {
  win.setFullScreen(!win.isFullScreen())
}
function persist() {
  try {
    fs.writeFileSync(modeFile(), JSON.stringify({ borderless: win.isFullScreen() }))
  } catch {}
}
function quit() {
  win.close()
}
async function boot() {
  const base = app.isPackaged
    ? path.join(process.resourcesPath, 'Content')
    : path.resolve(__dirname, '../../dist')
  // Only assets from the installation are available. No listener or local web server.
  protocol.handle('reign', async (req) => {
    const url = new URL(req.url)
    if (url.host !== 'game' || req.method !== 'GET' || !/^\/[A-Za-z0-9_./-]+$/.test(url.pathname))
      return new Response(null, { status: 403 })
    const file = path.resolve(base, '.' + url.pathname)
    if (!file.startsWith(base + path.sep)) return new Response(null, { status: 403 })
    const response = await net.fetch(pathToFileURL(file).href)
    if (url.pathname !== '/index.html') return response
    const headers = new Headers(response.headers)
    headers.set(
      'Content-Security-Policy',
      "default-src 'self'; connect-src 'self' blob: data:; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; frame-src 'none'; base-uri 'none'",
    )
    return new Response(response.body, { headers, status: response.status })
  })
  Menu.setApplicationMenu(null)
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  let borderless = true
  try {
    borderless = JSON.parse(fs.readFileSync(modeFile(), 'utf8')).borderless !== false
  } catch {}
  win = new BrowserWindow({
    width: Math.min(1600, Math.floor(width * 0.9)),
    height: Math.min(900, Math.floor(height * 0.9)),
    minWidth: 800,
    minHeight: 480,
    show: false,
    backgroundColor: '#030708',
    fullscreen: borderless,
    autoHideMenuBar: true,
    title: 'Doctor Doom — Reign of Ash',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      sandbox: true,
      contextIsolation: true,
      webSecurity: true,
      webviewTag: false,
      spellcheck: false,
    },
  })
  const contents = win.webContents
  session.defaultSession.setPermissionRequestHandler((sender, permission, allow) =>
    allow(sender === contents && permission === 'pointerLock'),
  )
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (e) => e.preventDefault())
  contents.on('will-attach-webview', (e) => e.preventDefault())
  contents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown' || input.isAutoRepeat) return
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
      e.preventDefault()
      toggle()
    }
    if (input.control && ['r', '+', '-', '0', '='].includes(input.key.toLowerCase())) e.preventDefault()
  })
  for (const [channel, fn] of [
    ['screen-mode', toggle],
    ['quit-game', quit],
  ]) {
    ipcMain.on(channel, (event) => {
      if (event.senderFrame === contents.mainFrame && event.senderFrame.url === entry) fn()
    })
  }
  win.on('enter-full-screen', persist)
  win.on('leave-full-screen', persist)
  win.on('close', persist)
  win.once('ready-to-show', () => win.show())
  contents.on('render-process-gone', (_e, details) => {
    if (details.reason === 'clean-exit') return
    dialog.showErrorBox(
      'Doctor Doom',
      'The renderer stopped. Restart the game to recover your checkpoint. ' + details.reason,
    )
    app.quit()
  })
  await win.loadURL(entry)
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore()
    win?.focus()
  })
  app.on('window-all-closed', () => app.quit())
  app
    .whenReady()
    .then(boot)
    .catch((e) => {
      dialog.showErrorBox('Doctor Doom', e.message)
      app.quit()
    })
}
