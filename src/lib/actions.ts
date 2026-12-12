import { useAppStore } from '../store/useAppStore'
import { editorController } from '../editor/editorController'
import { joinPath, basename } from './utils'
import { THAI_TEMPLATE, hasThaiSetup, insertThaiPreamble } from '../templates/thaiTemplate'

export async function openProject(): Promise<void> {
  const info = await window.api.openProject()
  if (!info) return
  const s = useAppStore.getState()
  s.setProject(info.dir, info.tree, info.mainFile)
  if (info.mainFile) {
    try {
      const content = await window.api.readFile(info.mainFile)
      useAppStore.getState().openFile(info.mainFile, content)
    } catch {
      /* ignore */
    }
  }
}

export async function saveFile(path: string): Promise<void> {
  const s = useAppStore.getState()
  const content = s.contents[path]
  if (content === undefined) return
  await window.api.writeFile(path, content)
  useAppStore.getState().markSaved(path)
}

export async function saveActive(): Promise<void> {
  const s = useAppStore.getState()
  if (s.activeFile) await saveFile(s.activeFile)
}

export async function doCompile(): Promise<void> {
  const initial = useAppStore.getState()
  if (!initial.projectDir || !initial.mainFile) {
    initial.showNotice('Open a project and set a main file first.')
    return
  }
  const projectDir = initial.projectDir
  const mainFile = initial.mainFile
  if (initial.activeFile && initial.contents[initial.activeFile] !== initial.savedContents[initial.activeFile]) {
    await saveFile(initial.activeFile)
  }
  const s = useAppStore.getState()
  s.setCompiling(true)
  s.setLogTab('problems')
  const result = await window.api.compile({
    engine: s.settings.defaultEngine,
    mainFile,
    projectDir,
    binaries: s.settings.binaries
  })
  s.setCompileResult(result)
  s.setCompiling(false)
  if (result.success && result.pdfPath) {
    s.setPdf(result.pdfPath)
    if (result.log.length > 0) s.setLogPanelOpen(true)
  } else {
    s.setLogPanelOpen(true)
    s.showNotice('Compilation failed — see the log panel.')
  }
}

export async function cleanAux(): Promise<void> {
  const s = useAppStore.getState()
  if (!s.projectDir) return
  await window.api.cleanAuxFiles(s.projectDir)
  s.setPdf(null)
  s.setCompileResult(null)
  s.setNumPages(0)
  s.showNotice('Auxiliary files cleaned.')
}

export async function newFile(): Promise<void> {
  const s = useAppStore.getState()
  if (!s.projectDir) {
    s.showNotice('Open a project first.')
    return
  }
  const rootNames = new Set(s.tree.filter((n) => n.type === 'file').map((n) => n.name.toLowerCase()))
  let name = 'untitled.tex'
  let i = 1
  while (rootNames.has(name.toLowerCase())) {
    name = `untitled-${i}.tex`
    i += 1
  }
  const p = joinPath(s.projectDir, name)
  await window.api.createFile(p)
  const tree = await window.api.readTree(s.projectDir)
  const st = useAppStore.getState()
  st.setTree(tree)
  st.openFile(p, '')
}

export async function newThaiDoc(): Promise<void> {
  const s = useAppStore.getState()
  if (!s.projectDir) {
    s.showNotice('Open a project first.')
    return
  }
  await window.api.ensureThaiFonts(s.projectDir)
  const name = 'thai-document.tex'
  const p = joinPath(s.projectDir, name)
  const exists = s.tree.some((n) => n.type === 'file' && n.name.toLowerCase() === name.toLowerCase())
  if (!exists) {
    await window.api.writeFile(p, THAI_TEMPLATE)
    const tree = await window.api.readTree(s.projectDir)
    useAppStore.getState().setTree(tree)
  }
  const content = await window.api.readFile(p)
  useAppStore.getState().openFile(p, content)
}

export async function insertThaiSetup(): Promise<void> {
  const s = useAppStore.getState()
  if (!s.activeFile || !s.projectDir) {
    s.showNotice('Open a document first.')
    return
  }
  await window.api.ensureThaiFonts(s.projectDir)
  const content = editorController.getContent()
  if (hasThaiSetup(content)) {
    s.showNotice('Thai setup is already present.')
    return
  }
  editorController.replaceAll(insertThaiPreamble(content))
  s.showNotice('Thai fontspec setup inserted.')
}

export async function forwardSync(texPath: string, line: number, column: number): Promise<void> {
  const s = useAppStore.getState()
  if (!s.pdfPath) {
    s.showNotice('Compile the document first to enable SyncTeX.')
    return
  }
  const res = await window.api.synctexView(s.pdfPath, texPath, line, column)
  if (res) {
    useAppStore.getState().setSyncTarget({ page: res.page, x: res.x, y: res.y, seq: Date.now() })
  } else {
    s.showNotice('SyncTeX returned no result (is `synctex` installed?).')
  }
}

export async function forwardSyncActive(): Promise<void> {
  const s = useAppStore.getState()
  if (!s.activeFile) return
  await forwardSync(s.activeFile, editorController.getCursorLine(), 0)
}

export function toggleTheme(): void {
  const s = useAppStore.getState()
  s.setTheme(s.settings.theme === 'light' ? 'dark' : 'light')
}

export function defaultExportName(): string {
  const s = useAppStore.getState()
  const base = s.mainFile ? basename(s.mainFile).replace(/\.tex$/i, '') : 'document'
  return `${base}-pages.pdf`
}
