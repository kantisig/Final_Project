import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { AppSettings, Api, CompileOptions, MenuAction, SyncTexViewResult } from '@shared/types'
import { IPC } from '@shared/ipc'

const api: Api = {
  platform: process.platform,

  // --- filesystem ---------------------------------------------------------
  openProject: () => ipcRenderer.invoke(IPC.OpenProject),
  readTree: (dir) => ipcRenderer.invoke(IPC.ReadTree, dir),
  readFile: (path) => ipcRenderer.invoke(IPC.ReadFile, path),
  readBinary: (path) => ipcRenderer.invoke(IPC.ReadBinary, path),
  writeFile: (path, content) => ipcRenderer.invoke(IPC.WriteFile, path, content),
  createFile: (path) => ipcRenderer.invoke(IPC.CreateFile, path),
  createFolder: (path) => ipcRenderer.invoke(IPC.CreateFolder, path),
  renameEntry: (oldPath, newPath) => ipcRenderer.invoke(IPC.RenameEntry, oldPath, newPath),
  deleteEntry: (path) => ipcRenderer.invoke(IPC.DeleteEntry, path),
  copyAssetToProject: (srcPath, projectDir, fileName) =>
    ipcRenderer.invoke(IPC.CopyAsset, srcPath, projectDir, fileName),
  ensureThaiFonts: (projectDir) => ipcRenderer.invoke(IPC.EnsureThaiFonts, projectDir),
  cleanAuxFiles: (projectDir) => ipcRenderer.invoke(IPC.CleanAux, projectDir),
  getBundledFontsDir: () => ipcRenderer.invoke(IPC.GetBundledFontsDir),
  getDefaultWorkspaceDir: () => ipcRenderer.invoke(IPC.GetDefaultWorkspaceDir),
  listDocuments: (workspaceDir) => ipcRenderer.invoke(IPC.ListDocuments, workspaceDir),
  createDocument: (workspaceDir, name, content) => ipcRenderer.invoke(IPC.CreateDocument, workspaceDir, name, content),
  renameDocument: (path, newName) => ipcRenderer.invoke(IPC.RenameDocument, path, newName),
  deleteDocument: (path) => ipcRenderer.invoke(IPC.DeleteDocument, path),
  duplicateFile: (filePath) => ipcRenderer.invoke(IPC.DuplicateFile, filePath),
  openPath: (path) => ipcRenderer.invoke(IPC.OpenPath, path),
  chooseWorkspaceDir: () => ipcRenderer.invoke(IPC.ChooseWorkspaceDir),
  watchWorkspace: (dir) => ipcRenderer.invoke(IPC.WatchWorkspace, dir),
  stopWorkspaceWatch: () => ipcRenderer.invoke(IPC.StopWorkspaceWatch),

  // --- compilation --------------------------------------------------------
  compile: (opts: CompileOptions) => ipcRenderer.invoke(IPC.Compile, opts),
  testCompiler: (binary) => ipcRenderer.invoke(IPC.TestCompiler, binary),

  // --- settings -----------------------------------------------------------
  getSettings: () => ipcRenderer.invoke(IPC.GetSettings),
  saveSettings: (settings: AppSettings) => ipcRenderer.invoke(IPC.SaveSettings, settings),

  // --- PDF printing / export ---------------------------------------------
  printPages: (srcPdf, pages, defaultTitle) => ipcRenderer.invoke(IPC.PrintPages, srcPdf, pages, defaultTitle),
  exportPages: (srcPdf, pages, defaultTitle) => ipcRenderer.invoke(IPC.ExportPages, srcPdf, pages, defaultTitle),

  // --- SyncTeX ------------------------------------------------------------
  synctexEdit: (pdfPath, page, x, y) => ipcRenderer.invoke(IPC.SyncTexEdit, pdfPath, page, x, y),
  synctexView: (pdfPath, texPath, line, column): Promise<SyncTexViewResult | null> =>
    ipcRenderer.invoke(IPC.SyncTexView, pdfPath, texPath, line, column),

  // --- events -------------------------------------------------------------
  onMenuAction: (cb) => {
    const listener = (_event: unknown, action: MenuAction): void => cb(action)
    ipcRenderer.on(IPC.MenuAction, listener)
    return () => ipcRenderer.removeListener(IPC.MenuAction, listener)
  },
  onProjectOpened: (cb) => {
    const listener = (_event: unknown, dir: string): void => cb(dir)
    ipcRenderer.on(IPC.ProjectOpened, listener)
    return () => ipcRenderer.removeListener(IPC.ProjectOpened, listener)
  },
  onWorkspaceChanged: (cb) => {
    const listener = (): void => cb()
    ipcRenderer.on(IPC.WorkspaceChanged, listener)
    return () => ipcRenderer.removeListener(IPC.WorkspaceChanged, listener)
  },

  // --- misc ---------------------------------------------------------------
  getPathForFile: (file) => {
    const utils = webUtils as unknown as { getPathForFile?: (f: unknown) => string }
    try {
      if (utils.getPathForFile) return utils.getPathForFile(file)
    } catch {
      /* fall through to File.path */
    }
    return (file as { path?: string }).path ?? ''
  }
}

contextBridge.exposeInMainWorld('api', api)
