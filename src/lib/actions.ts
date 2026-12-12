import { useAppStore } from '../store/useAppStore'
import { editorController } from '../editor/editorController'
import { joinPath, basename, dirname } from './utils'
import { THAI_TEMPLATE, hasThaiSetup, insertThaiPreamble } from '../templates/thaiTemplate'

export async function openProject(): Promise<void> {
  const info = await window.api.openProject()
  if (!info) return
  await saveAllDirty()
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
  useAppStore.getState().showEditor()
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

/** Flush every open dirty buffer to disk (used before navigation that resets the editor). */
export async function saveAllDirty(): Promise<void> {
  const s = useAppStore.getState()
  for (const path of s.openFiles) {
    if (s.contents[path] !== s.savedContents[path]) {
      await saveFile(path)
    }
  }
}

/** Flush dirty buffers and return to the Home / All Files dashboard. */
export async function goHome(): Promise<void> {
  await saveAllDirty()
  useAppStore.getState().showDashboard()
}

export function hasDocumentClass(content: string): boolean {
  return /\\documentclass/.test(content)
}

/** Compute which file will be compiled: the active file unless it is a sub-file with a pinned main. */
export function computeCompileTargetInfo(): { targetFile: string; name: string; projectDir: string } | null {
  const s = useAppStore.getState()
  if (!s.activeFile) return null
  const content = s.contents[s.activeFile] ?? ''
  const targetFile = !hasDocumentClass(content) && s.mainFile ? s.mainFile : s.activeFile
  return { targetFile, name: basename(targetFile), projectDir: dirname(targetFile) }
}

export async function doCompile(): Promise<void> {
  const st = useAppStore.getState()
  if (!st.activeFile) {
    st.showNotice('Open a document to compile.')
    return
  }
  // 1. Always flush the active editor buffer to disk before invoking the compiler.
  await saveFile(st.activeFile)
  // 2. Resolve the compilation target (active .tex file by default).
  const target = computeCompileTargetInfo()
  if (!target) {
    st.showNotice('Nothing to compile.')
    return
  }
  // Self-heal: if the target references `assets/fonts/`, make sure the bundled
  // Thai fonts are copied next to it before compiling.
  const targetContent = useAppStore.getState().contents[target.targetFile] ?? ''
  if (/\bassets\/fonts\b/.test(targetContent)) {
    await window.api.ensureThaiFonts(target.projectDir)
  }
  const s = useAppStore.getState()
  s.setCompiling(true)
  s.setLogTab('problems')
  const result = await window.api.compile({
    engine: s.settings.defaultEngine,
    mainFile: target.targetFile,
    projectDir: target.projectDir,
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

/** Open a workspace document in the editor and immediately compile its preview. */
export async function openDocument(path: string): Promise<void> {
  await saveAllDirty()
  const projectDir = dirname(path)
  const tree = await window.api.readTree(projectDir)
  const st = useAppStore.getState()
  st.setProject(projectDir, tree, path)
  const content = await window.api.readFile(path)
  useAppStore.getState().openFile(path, content)
  useAppStore.getState().showEditor()
  await doCompile()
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
  st.showEditor()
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
  useAppStore.getState().showEditor()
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
  const target = computeCompileTargetInfo()
  const base = target ? target.name : basename(s.mainFile ?? 'document')
  return `${base.replace(/\.tex$/i, '')}-pages.pdf`
}
