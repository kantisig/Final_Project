import { create } from 'zustand'
import type {
  AppSettings,
  Binaries,
  CompileResult,
  Engine,
  FileNode,
  PdfCommand,
  SyncTarget,
  ThemeName
} from '@shared/types'

export interface ScrollRequest {
  path: string
  line: number
  seq: number
}

const DEFAULT_SETTINGS: AppSettings = {
  binaries: { xelatex: '', lualatex: '', latexmk: '' },
  defaultEngine: 'xelatex',
  fontSize: 14,
  theme: 'light',
  workspaceDir: ''
}

function collectAssets(tree: FileNode[]): string[] {
  const out: string[] = []
  const walkAssets = (node: FileNode, prefix: string): void => {
    for (const child of node.children ?? []) {
      const rel = `${prefix}/${child.name}`
      if (child.type === 'file') out.push(rel)
      else walkAssets(child, rel)
    }
  }
  const findAssets = (nodes: FileNode[]): void => {
    for (const n of nodes) {
      if (n.type === 'folder' && n.name.toLowerCase() === 'assets') walkAssets(n, 'assets')
      else if (n.children) findAssets(n.children)
    }
  }
  findAssets(tree)
  return out
}

interface AppState {
  // project
  projectDir: string | null
  tree: FileNode[]
  mainFile: string | null
  openFiles: string[]
  activeFile: string | null
  contents: Record<string, string>
  savedContents: Record<string, string>
  assets: string[]

  // settings
  settings: AppSettings

  // compile
  compiling: boolean
  compileResult: CompileResult | null

  // pdf
  pdfPath: string | null
  currentPage: number
  numPages: number

  // ui
  view: 'dashboard' | 'editor'
  sidebarTab: 'files' | 'outline'
  sidebarOpen: boolean
  logPanelOpen: boolean
  logTab: 'problems' | 'raw'
  printModalOpen: boolean
  settingsModalOpen: boolean

  // transient signals
  scrollRequest: ScrollRequest | null
  pdfCommand: PdfCommand | null
  syncTarget: SyncTarget | null
  notice: string | null

  // --- actions ------------------------------------------------------------
  setProject(dir: string, tree: FileNode[], mainFile: string | null): void
  setTree(tree: FileNode[]): void
  setMainFile(path: string | null): void
  setSettings(settings: AppSettings): void
  setTheme(theme: ThemeName): void
  setEngine(engine: Engine): void
  setFontSize(fontSize: number): void
  setBinaries(binaries: Binaries): void
  setWorkspaceDir(workspaceDir: string): void
  showDashboard(): void
  showEditor(): void
  openFile(path: string, content: string): void
  openFileAndScroll(path: string, line: number): Promise<void>
  closeFile(path: string): void
  setActiveFile(path: string): void
  updateContent(path: string, content: string): void
  markSaved(path: string): void
  renameTab(oldPath: string, newPath: string): void
  setCompiling(v: boolean): void
  setCompileResult(r: CompileResult | null): void
  setPdf(path: string | null): void
  setCurrentPage(page: number): void
  setNumPages(n: number): void
  setSidebarTab(tab: 'files' | 'outline'): void
  toggleSidebar(): void
  setLogPanelOpen(v: boolean): void
  toggleLogPanel(): void
  setLogTab(tab: 'problems' | 'raw'): void
  setPrintModalOpen(v: boolean): void
  setSettingsModalOpen(v: boolean): void
  requestScroll(path: string, line: number): void
  clearScrollRequest(): void
  requestPdfCommand(action: PdfCommand['action']): void
  clearPdfCommand(): void
  setSyncTarget(target: SyncTarget | null): void
  showNotice(message: string): void
  clearNotice(): void
}

function persist(settings: AppSettings): void {
  if (typeof window !== 'undefined' && window.api?.saveSettings) {
    void window.api.saveSettings(settings)
  }
}

export const useAppStore = create<AppState>()((set, get) => ({
  projectDir: null,
  tree: [],
  mainFile: null,
  openFiles: [],
  activeFile: null,
  contents: {},
  savedContents: {},
  assets: [],

  settings: { ...DEFAULT_SETTINGS, binaries: { ...DEFAULT_SETTINGS.binaries } },

  compiling: false,
  compileResult: null,

  pdfPath: null,
  currentPage: 1,
  numPages: 0,

  view: 'dashboard',
  sidebarTab: 'files',
  sidebarOpen: true,
  logPanelOpen: false,
  logTab: 'problems',
  printModalOpen: false,
  settingsModalOpen: false,

  scrollRequest: null,
  pdfCommand: null,
  syncTarget: null,
  notice: null,

  setProject: (dir, tree, mainFile) =>
    set({
      projectDir: dir,
      tree,
      mainFile,
      assets: collectAssets(tree),
      openFiles: [],
      activeFile: null,
      contents: {},
      savedContents: {},
      pdfPath: null,
      compileResult: null,
      currentPage: 1,
      numPages: 0,
      scrollRequest: null
    }),

  setTree: (tree) => set({ tree, assets: collectAssets(tree) }),

  setMainFile: (path) => set({ mainFile: path }),

  setSettings: (settings) => set({ settings }),

  setTheme: (theme) => {
    const settings = { ...get().settings, theme }
    set({ settings })
    persist(settings)
  },

  setEngine: (engine) => {
    const settings = { ...get().settings, defaultEngine: engine }
    set({ settings })
    persist(settings)
  },

  setFontSize: (fontSize) => {
    const settings = { ...get().settings, fontSize }
    set({ settings })
    persist(settings)
  },

  setBinaries: (binaries) => {
    const settings = { ...get().settings, binaries }
    set({ settings })
    persist(settings)
  },

  setWorkspaceDir: (workspaceDir) => {
    const settings = { ...get().settings, workspaceDir }
    set({ settings })
    persist(settings)
  },

  showDashboard: () => set({ view: 'dashboard' }),
  showEditor: () => set({ view: 'editor' }),

  openFile: (path, content) => {
    const s = get()
    const changedActive = s.activeFile !== path
    if (!s.openFiles.includes(path)) {
      set({
        openFiles: [...s.openFiles, path],
        contents: { ...s.contents, [path]: content },
        savedContents: { ...s.savedContents, [path]: content }
      })
    }
    set(
      changedActive
        ? { activeFile: path, pdfPath: null, compileResult: null, numPages: 0, currentPage: 1 }
        : { activeFile: path }
    )
  },

  openFileAndScroll: async (path, line) => {
    const s = get()
    if (!s.openFiles.includes(path)) {
      try {
        const content = await window.api.readFile(path)
        set({
          openFiles: [...get().openFiles, path],
          contents: { ...get().contents, [path]: content },
          savedContents: { ...get().savedContents, [path]: content }
        })
      } catch {
        return
      }
    }
    const changedActive = get().activeFile !== path
    set({
      activeFile: path,
      scrollRequest: { path, line, seq: Date.now() + Math.random() },
      ...(changedActive ? { pdfPath: null, compileResult: null, numPages: 0, currentPage: 1 } : {})
    })
  },

  closeFile: (path) => {
    const s = get()
    const idx = s.openFiles.indexOf(path)
    if (idx === -1) return
    const openFiles = s.openFiles.filter((p) => p !== path)
    const contents = { ...s.contents }
    const savedContents = { ...s.savedContents }
    delete contents[path]
    delete savedContents[path]
    let activeFile = s.activeFile
    let changedActive = false
    if (activeFile === path) {
      activeFile = openFiles[Math.max(0, idx - 1)] ?? openFiles[0] ?? null
      changedActive = true
    }
    set(
      changedActive
        ? { openFiles, contents, savedContents, activeFile, pdfPath: null, compileResult: null, numPages: 0, currentPage: 1 }
        : { openFiles, contents, savedContents, activeFile }
    )
  },

  setActiveFile: (path) => {
    const s = get()
    if (s.activeFile === path) return
    set({ activeFile: path, pdfPath: null, compileResult: null, numPages: 0, currentPage: 1 })
  },

  updateContent: (path, content) => set({ contents: { ...get().contents, [path]: content } }),

  markSaved: (path) => set({ savedContents: { ...get().savedContents, [path]: get().contents[path] ?? '' } }),

  renameTab: (oldPath, newPath) => {
    const s = get()
    const openFiles = s.openFiles.map((p) => (p === oldPath ? newPath : p))
    const contents: Record<string, string> = {}
    const savedContents: Record<string, string> = {}
    for (const [k, v] of Object.entries(s.contents)) contents[k === oldPath ? newPath : k] = v
    for (const [k, v] of Object.entries(s.savedContents)) savedContents[k === oldPath ? newPath : k] = v
    set({
      openFiles,
      contents,
      savedContents,
      activeFile: s.activeFile === oldPath ? newPath : s.activeFile,
      mainFile: s.mainFile === oldPath ? newPath : s.mainFile
    })
  },

  setCompiling: (v) => set({ compiling: v }),
  setCompileResult: (r) => set({ compileResult: r }),
  setPdf: (path) => set({ pdfPath: path }),
  setCurrentPage: (page) => set({ currentPage: page }),
  setNumPages: (n) => set({ numPages: n }),

  setSidebarTab: (tab) => set({ sidebarTab: tab }),
  toggleSidebar: () => set({ sidebarOpen: !get().sidebarOpen }),
  setLogPanelOpen: (v) => set({ logPanelOpen: v }),
  toggleLogPanel: () => set({ logPanelOpen: !get().logPanelOpen }),
  setLogTab: (tab) => set({ logTab: tab }),

  setPrintModalOpen: (v) => set({ printModalOpen: v }),
  setSettingsModalOpen: (v) => set({ settingsModalOpen: v }),

  requestScroll: (path, line) => set({ scrollRequest: { path, line, seq: Date.now() + Math.random() } }),
  clearScrollRequest: () => set({ scrollRequest: null }),

  requestPdfCommand: (action) => set({ pdfCommand: { action, seq: Date.now() } }),
  clearPdfCommand: () => set({ pdfCommand: null }),

  setSyncTarget: (target) => set({ syncTarget: target }),

  showNotice: (message) => set({ notice: message }),
  clearNotice: () => set({ notice: null })
}))
