import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, shell } from 'electron'
import path from 'path'
import fs from 'fs'
import { pathToFileURL } from 'url'
import { IPC } from '@shared/ipc'
import type { AppSettings, CompileOptions, MenuAction, ProjectInfo } from '@shared/types'
import * as fsService from './services/filesystem'
import { compile, testCompiler } from './services/compiler'
import { exportPages, printPages } from './services/pdfService'
import { synctexEdit, synctexView } from './services/synctex'
import { loadSettings, saveSettings } from './services/settings'

let mainWindow: BrowserWindow | null = null

// Workspace directory watcher — notifies the renderer (debounced) so external
// `.tex` files dropped into the workspace are picked up automatically.
let workspaceWatcher: fs.FSWatcher | null = null
let workspaceDebounce: NodeJS.Timeout | null = null

function stopWorkspaceWatch(): void {
  if (workspaceWatcher) {
    try {
      workspaceWatcher.close()
    } catch {
      /* ignore */
    }
    workspaceWatcher = null
  }
  if (workspaceDebounce) {
    clearTimeout(workspaceDebounce)
    workspaceDebounce = null
  }
}

function watchWorkspace(configured?: string): void {
  stopWorkspaceWatch()
  const dir = fsService.resolveWorkspaceDir(configured)
  try {
    workspaceWatcher = fs.watch(dir, { recursive: true }, () => {
      if (workspaceDebounce) clearTimeout(workspaceDebounce)
      workspaceDebounce = setTimeout(() => {
        mainWindow?.webContents.send(IPC.WorkspaceChanged)
      }, 400)
    })
    workspaceWatcher.on('error', () => {
      /* ignore watcher errors — window-focus refresh is the fallback */
    })
  } catch {
    /* ignore — fs.watch is a best-effort convenience */
  }
}

// A custom `app://` protocol is used in production (instead of `file://`) so
// that web Workers, module scripts, and fetch behave like a normal web origin.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
])

function handleAppProtocol(): void {
  const rendererDir = path.join(__dirname, '../renderer')
  const mime: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.map': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
    '.wasm': 'application/wasm'
  }
  protocol.handle('app', async (request) => {
    const url = new URL(request.url)
    const pathname = decodeURIComponent(url.pathname)
    const target = path.normalize(path.join(rendererDir, pathname))
    if (!target.startsWith(rendererDir)) {
      return new Response('Forbidden', { status: 403 })
    }
    try {
      const response = await net.fetch(pathToFileURL(target).toString())
      const contentType = mime[path.extname(target).toLowerCase()]
      if (contentType && response.body) {
        const headers = new Headers(response.headers)
        headers.set('Content-Type', contentType)
        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers
        })
      }
      return response
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
}

function buildProjectInfo(dir: string): ProjectInfo {
  const tree = fsService.buildTree(dir)
  const mainFile = fsService.detectMainFile(dir, tree)
  return { dir, tree, mainFile }
}

function sendMenuAction(action: MenuAction): void {
  mainWindow?.webContents.send(IPC.MenuAction, action)
}

function buildMenu(): void {
  const menu: MenuItemTemplate = [
    {
      label: 'File',
      submenu: [
        { label: 'Home / All Files', accelerator: 'CmdOrCtrl+Shift+H', click: () => sendMenuAction('home') },
        { type: 'separator' },
        { label: 'Open Project…', accelerator: 'CmdOrCtrl+O', click: () => sendMenuAction('open-project') },
        { label: 'New File', accelerator: 'CmdOrCtrl+N', click: () => sendMenuAction('new-file') },
        { type: 'separator' },
        { label: 'Save', accelerator: 'CmdOrCtrl+S', click: () => sendMenuAction('save') },
        { label: 'Compile', accelerator: 'CmdOrCtrl+Enter', click: () => sendMenuAction('compile') },
        { type: 'separator' },
        { label: 'Print…', accelerator: 'CmdOrCtrl+P', click: () => sendMenuAction('print') },
        { label: 'Clean Auxiliary Files', click: () => sendMenuAction('clean-aux') },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { label: 'Toggle Sidebar', accelerator: 'CmdOrCtrl+B', click: () => sendMenuAction('toggle-sidebar') },
        { label: 'Toggle Log Panel', accelerator: 'CmdOrCtrl+J', click: () => sendMenuAction('toggle-log') },
        { type: 'separator' },
        { label: 'Zoom In', accelerator: 'CmdOrCtrl+=', click: () => sendMenuAction('zoom-in') },
        { label: 'Zoom Out', accelerator: 'CmdOrCtrl+-', click: () => sendMenuAction('zoom-out') },
        { label: 'Fit Width', accelerator: 'CmdOrCtrl+0', click: () => sendMenuAction('fit-width') },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools' }
      ]
    },
    {
      label: 'Document',
      submenu: [
        { label: 'New Thai Document', click: () => sendMenuAction('new-thai-doc') },
        { label: 'Insert Thai Setup', click: () => sendMenuAction('insert-thai-setup') }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About LaTeX Studio',
          click: () => {
            void dialog.showMessageBox({
              type: 'info',
              title: 'About LaTeX Studio',
              message: 'LaTeX Studio',
              detail: 'An offline-first desktop LaTeX editor with Thai support, clean builds, SyncTeX, and selective printing.'
            })
          }
        }
      ]
    }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(menu))
}

type MenuItemTemplate = Electron.MenuItemConstructorOptions[]

function registerIpcHandlers(): void {
  ipcMain.handle(IPC.OpenProject, async (): Promise<ProjectInfo | null> => {
    const picked = await fsService.openProjectDialog()
    if (!picked) return null
    return buildProjectInfo(picked.dir)
  })
  ipcMain.handle(IPC.ReadTree, (_e, dir: string) => fsService.buildTree(dir))
  ipcMain.handle(IPC.ReadFile, (_e, p: string) => fsService.readFileText(p))
  ipcMain.handle(IPC.ReadBinary, (_e, p: string) => fsService.readFileBinary(p))
  ipcMain.handle(IPC.WriteFile, (_e, p: string, c: string) => fsService.writeFileText(p, c))
  ipcMain.handle(IPC.CreateFile, (_e, p: string) => fsService.createFile(p))
  ipcMain.handle(IPC.CreateFolder, (_e, p: string) => fsService.createFolder(p))
  ipcMain.handle(IPC.RenameEntry, (_e, o: string, n: string) => fsService.renameEntry(o, n))
  ipcMain.handle(IPC.DeleteEntry, (_e, p: string) => fsService.deleteEntry(p))
  ipcMain.handle(IPC.CopyAsset, (_e, s: string, d: string, n: string) => fsService.copyAssetToProject(s, d, n))
  ipcMain.handle(IPC.EnsureThaiFonts, (_e, d: string) => fsService.ensureThaiFonts(d))
  ipcMain.handle(IPC.CleanAux, (_e, d: string) => fsService.cleanAuxFiles(d))
  ipcMain.handle(IPC.GetBundledFontsDir, () => fsService.getBundledFontsDir())
  ipcMain.handle(IPC.GetDefaultWorkspaceDir, () => fsService.getDefaultWorkspaceDir())
  ipcMain.handle(IPC.ListDocuments, (_e, workspaceDir?: string) => fsService.listDocuments(workspaceDir))
  ipcMain.handle(IPC.CreateDocument, (_e, workspaceDir: string, name: string, content: string) =>
    fsService.createDocument(workspaceDir, name, content)
  )
  ipcMain.handle(IPC.RenameDocument, (_e, docPath: string, newName: string) =>
    fsService.renameDocument(docPath, newName)
  )
  ipcMain.handle(IPC.DeleteDocument, (_e, docPath: string) => fsService.deleteDocument(docPath))
  ipcMain.handle(IPC.DuplicateFile, (_e, filePath: string) => fsService.duplicateFile(filePath))
  ipcMain.handle(IPC.OpenPath, async (_e, p: string) => {
    const err = await shell.openPath(p)
    return err === ''
  })
  ipcMain.handle(IPC.ChooseWorkspaceDir, async (): Promise<string | null> => {
    const result = await dialog.showOpenDialog({
      title: 'Choose Workspace Folder',
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })
  ipcMain.handle(IPC.WatchWorkspace, (_e, dir?: string) => {
    watchWorkspace(dir)
    return true
  })
  ipcMain.handle(IPC.StopWorkspaceWatch, () => {
    stopWorkspaceWatch()
    return true
  })

  ipcMain.handle(IPC.Compile, (_e, opts: CompileOptions) => compile(opts))
  ipcMain.handle(IPC.TestCompiler, (_e, bin: string) => testCompiler(bin))

  ipcMain.handle(IPC.GetSettings, () => loadSettings())
  ipcMain.handle(IPC.SaveSettings, (_e, s: AppSettings) => saveSettings(s))

  ipcMain.handle(IPC.PrintPages, (_e, src: string, pages: number[], title: string) => printPages(src, pages, title))
  ipcMain.handle(IPC.ExportPages, (_e, src: string, pages: number[], title: string) => exportPages(src, pages, title))

  ipcMain.handle(IPC.SyncTexEdit, (_e, pdf: string, page: number, x: number, y: number) =>
    synctexEdit(pdf, page, x, y)
  )
  ipcMain.handle(IPC.SyncTexView, (_e, pdf: string, tex: string, line: number, col: number) =>
    synctexView(pdf, tex, line, col)
  )
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1520,
    height: 980,
    minWidth: 920,
    minHeight: 600,
    show: false,
    title: 'LaTeX Studio',
    backgroundColor: '#111827',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  mainWindow.on('ready-to-show', () => mainWindow?.show())

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void mainWindow.loadURL('app://bundle/index.html')
  }
}

// Single-instance lock: focus the existing window instead of opening a second one.
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    registerIpcHandlers()
    handleAppProtocol()
    buildMenu()
    createWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
