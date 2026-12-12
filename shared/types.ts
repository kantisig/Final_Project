// Shared type definitions used by the Electron main process, the preload
// bridge, and the React renderer. Type-only imports are erased at build time,
// so these are safe to reference from all three environments.

export type Engine = 'xelatex' | 'lualatex' | 'latexmk'

export interface Binaries {
  xelatex: string
  lualatex: string
  latexmk: string
}

export type ThemeName = 'light' | 'dark'

export interface AppSettings {
  binaries: Binaries
  defaultEngine: Engine
  fontSize: number
  theme: ThemeName
  /** Configured workspace directory (empty = use the OS default). */
  workspaceDir: string
}

export interface FileNode {
  name: string
  path: string
  type: 'file' | 'folder'
  children?: FileNode[]
}

export interface ProjectInfo {
  dir: string
  tree: FileNode[]
  mainFile: string | null
}

export interface DocumentMeta {
  /** Absolute path to the `.tex` file. */
  path: string
  /** File name including extension. */
  name: string
  /** Path relative to the workspace root. */
  relativePath: string
  /** Creation time (ms since epoch). */
  birthtime: number
  /** Last modified time (ms since epoch). */
  mtime: number
  /** File size in bytes. */
  size: number
}

export interface WorkspaceListing {
  /** The resolved (absolute) workspace directory that was scanned. */
  workspaceDir: string
  documents: DocumentMeta[]
}

export type LogEntryType = 'error' | 'warning' | 'info'

export interface LogEntry {
  type: LogEntryType
  /** Relative (to the project) or absolute path of the source file. */
  file?: string
  lineNumber?: number
  message: string
  raw: string
}

export interface CompileResult {
  success: boolean
  pdfPath?: string
  log: LogEntry[]
  rawLog: string
  durationMs: number
  exitCode: number | null
}

export interface CompileOptions {
  engine: Engine
  mainFile: string
  projectDir: string
  binaries: Binaries
}

export interface CompilerTestResult {
  ok: boolean
  message: string
  version?: string
}

export interface SyncTexEditResult {
  file: string
  line: number
  column: number
}

export interface SyncTexViewResult {
  page: number
  /** Horizontal coordinate in big points (1/72 in), origin at top-left. */
  x: number
  /** Vertical coordinate in big points (1/72 in), origin at top-left. */
  y: number
}

export type MenuAction =
  | 'open-project'
  | 'new-file'
  | 'save'
  | 'compile'
  | 'print'
  | 'clean-aux'
  | 'settings'
  | 'toggle-sidebar'
  | 'toggle-log'
  | 'undo'
  | 'redo'
  | 'zoom-in'
  | 'zoom-out'
  | 'fit-width'
  | 'new-thai-doc'
  | 'insert-thai-setup'
  | 'toggle-theme'
  | 'home'

export interface PdfCommand {
  action: 'zoom-in' | 'zoom-out' | 'fit-width'
  seq: number
}

export interface SyncTarget {
  page: number
  x: number
  y: number
  seq: number
}

/** The strictly-typed API surface exposed on `window.api` by the preload. */
export interface Api {
  platform: string

  // --- filesystem ---------------------------------------------------------
  openProject(): Promise<ProjectInfo | null>
  readTree(dir: string): Promise<FileNode[]>
  readFile(path: string): Promise<string>
  readBinary(path: string): Promise<Uint8Array>
  writeFile(path: string, content: string): Promise<void>
  createFile(path: string): Promise<void>
  createFolder(path: string): Promise<void>
  renameEntry(oldPath: string, newPath: string): Promise<void>
  deleteEntry(path: string): Promise<void>
  copyAssetToProject(srcPath: string, projectDir: string, fileName: string): Promise<string>
  ensureThaiFonts(projectDir: string): Promise<string[]>
  cleanAuxFiles(projectDir: string): Promise<void>
  getBundledFontsDir(): Promise<string>
  getDefaultWorkspaceDir(): Promise<string>
  listDocuments(workspaceDir?: string): Promise<WorkspaceListing>
  createDocument(workspaceDir: string, name: string, content: string): Promise<DocumentMeta>
  renameDocument(path: string, newName: string): Promise<{ newPath: string }>
  deleteDocument(path: string): Promise<void>
  duplicateFile(filePath: string): Promise<string>
  openPath(path: string): Promise<boolean>
  chooseWorkspaceDir(): Promise<string | null>
  watchWorkspace(dir?: string): Promise<boolean>
  stopWorkspaceWatch(): Promise<boolean>

  // --- compilation --------------------------------------------------------
  compile(opts: CompileOptions): Promise<CompileResult>
  testCompiler(binary: string): Promise<CompilerTestResult>

  // --- settings -----------------------------------------------------------
  getSettings(): Promise<AppSettings>
  saveSettings(settings: AppSettings): Promise<AppSettings>

  // --- PDF printing / export ---------------------------------------------
  printPages(srcPdf: string, pages: number[], defaultTitle: string): Promise<{ printed: boolean }>
  exportPages(srcPdf: string, pages: number[], defaultTitle: string): Promise<string | null>

  // --- SyncTeX ------------------------------------------------------------
  synctexEdit(pdfPath: string, page: number, x: number, y: number): Promise<SyncTexEditResult | null>
  synctexView(pdfPath: string, texPath: string, line: number, column: number): Promise<SyncTexViewResult | null>

  // --- events -------------------------------------------------------------
  onMenuAction(cb: (action: MenuAction) => void): () => void
  onProjectOpened(cb: (dir: string) => void): () => void
  onWorkspaceChanged(cb: () => void): () => void

  // --- misc ---------------------------------------------------------------
  getPathForFile(file: unknown): string
}
