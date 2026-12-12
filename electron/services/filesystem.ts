import { app, dialog } from 'electron'
import fs from 'fs'
import path from 'path'
import type { DocumentMeta, FileNode, WorkspaceListing } from '@shared/types'

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.pdf', '.gif', '.svg', '.bmp'])
const FONT_EXTENSIONS = new Set(['.ttf', '.otf'])

// Strict extension whitelist shown in the File Explorer. Build artifacts and
// system files are deliberately excluded.
const DISPLAY_EXTENSIONS = new Set(['.tex', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'])

/** Locate the bundled Thai fonts directory (works in dev and packaged apps). */
export function getBundledFontsDir(): string {
  const candidates = [
    path.join(process.resourcesPath || '', 'assets', 'fonts'),
    path.join(app.getAppPath(), 'assets', 'fonts')
  ]
  for (const dir of candidates) {
    try {
      if (fs.existsSync(dir)) return dir
    } catch {
      /* ignore */
    }
  }
  return candidates[candidates.length - 1]
}

export async function openProjectDialog(): Promise<{ dir: string } | null> {
  const result = await dialog.showOpenDialog({
    title: 'Open LaTeX Project Folder',
    properties: ['openDirectory']
  })
  if (result.canceled || result.filePaths.length === 0) return null
  return { dir: result.filePaths[0] }
}

export function isImageFile(name: string): boolean {
  return IMAGE_EXTENSIONS.has(path.extname(name).toLowerCase())
}

export function isFontFile(name: string): boolean {
  return FONT_EXTENSIONS.has(path.extname(name).toLowerCase())
}

/** True if a file should be shown in the File Explorer. `.pdf` is allowed only inside `assets/`. */
function isDisplayableFile(name: string, insideAssets: boolean): boolean {
  const ext = path.extname(name).toLowerCase()
  if (DISPLAY_EXTENSIONS.has(ext)) return true
  return ext === '.pdf' && insideAssets
}

/** Recursively build the project tree, hiding build/system artifacts and dot-directories. */
export function buildTree(dir: string, insideAssets = false): FileNode[] {
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return []
  }
  const nodes: FileNode[] = []
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue // skip .build, .git, node_modules, etc.
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      const childInsideAssets = insideAssets || entry.name.toLowerCase() === 'assets'
      nodes.push({ name: entry.name, path: full, type: 'folder', children: buildTree(full, childInsideAssets) })
    } else {
      if (!isDisplayableFile(entry.name, insideAssets)) continue
      nodes.push({ name: entry.name, path: full, type: 'file' })
    }
  }
  nodes.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  })
  return nodes
}

/** Heuristically detect the project's main .tex file. */
export function detectMainFile(dir: string, tree: FileNode[]): string | null {
  const rootFiles = tree.filter((n) => n.type === 'file')
  const mainTex = rootFiles.find((n) => n.name.toLowerCase() === 'main.tex')
  if (mainTex) return mainTex.path

  const texFiles: string[] = []
  const walk = (nodes: FileNode[]): void => {
    for (const n of nodes) {
      if (n.type === 'file' && n.name.toLowerCase().endsWith('.tex')) texFiles.push(n.path)
      else if (n.children) walk(n.children)
    }
  }
  walk(tree)

  for (const f of texFiles) {
    try {
      const content = fs.readFileSync(f, 'utf8')
      if (/\\begin\s*\{\s*document\s*\}/.test(content)) return f
    } catch {
      /* ignore */
    }
  }
  return texFiles[0] ?? null
}

export function readFileText(p: string): string {
  return fs.readFileSync(p, 'utf8')
}

export function readFileBinary(p: string): Uint8Array {
  const buf = fs.readFileSync(p)
  return new Uint8Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
}

export function writeFileText(p: string, content: string): void {
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, content, 'utf8')
}

export function createFile(p: string): void {
  writeFileText(p, '')
}

export function createFolder(p: string): void {
  fs.mkdirSync(p, { recursive: true })
}

export function renameEntry(oldPath: string, newPath: string): void {
  fs.mkdirSync(path.dirname(newPath), { recursive: true })
  fs.renameSync(oldPath, newPath)
}

export function deleteEntry(p: string): void {
  fs.rmSync(p, { recursive: true, force: true })
}

/** Copy a dragged-in asset into the project's `assets/` dir, resolving name collisions. */
export function copyAssetToProject(srcPath: string, projectDir: string, fileName: string): string {
  const assetsDir = path.join(projectDir, 'assets')
  fs.mkdirSync(assetsDir, { recursive: true })
  const ext = path.extname(fileName)
  const base = path.basename(fileName, ext)
  let dest = path.join(assetsDir, fileName)
  let counter = 1
  while (fs.existsSync(dest)) {
    dest = path.join(assetsDir, `${base}-${counter}${ext}`)
    counter += 1
  }
  fs.copyFileSync(srcPath, dest)
  return path.join('assets', path.basename(dest)).split(path.sep).join('/')
}

/** Copy bundled Thai fonts into the project's `assets/fonts/` directory. */
export function ensureThaiFonts(projectDir: string): string[] {
  const srcDir = getBundledFontsDir()
  const destDir = path.join(projectDir, 'assets', 'fonts')
  fs.mkdirSync(destDir, { recursive: true })
  const copied: string[] = []
  let entries: string[] = []
  try {
    entries = fs.readdirSync(srcDir)
  } catch {
    return copied
  }
  for (const name of entries) {
    if (!isFontFile(name)) continue
    const dest = path.join(destDir, name)
    if (!fs.existsSync(dest)) {
      fs.copyFileSync(path.join(srcDir, name), dest)
      copied.push(name)
    }
  }
  return copied
}

/** Remove the hidden `.build/` directory containing auxiliary + output files. */
export function cleanAuxFiles(projectDir: string): void {
  fs.rmSync(path.join(projectDir, '.build'), { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// Workspace / document dashboard helpers
// ---------------------------------------------------------------------------

export function getDefaultWorkspaceDir(): string {
  return path.join(app.getPath('documents'), 'LaTeX-Workspace')
}

/** Resolve the workspace directory, falling back to the OS default, and ensure it exists. */
export function resolveWorkspaceDir(configured?: string): string {
  const dir = (configured ?? '').trim()
  const resolved = dir || getDefaultWorkspaceDir()
  fs.mkdirSync(resolved, { recursive: true })
  return resolved
}

/** Strip illegal characters and force a `.tex` extension. */
function sanitizeTexName(name: string): string {
  let clean = (name ?? '').trim()
  if (!clean) clean = 'untitled.tex'
  clean = clean.replace(/[\\/:*?"<>|]/g, '')
  if (!/\.tex$/i.test(clean)) clean += '.tex'
  return clean
}

function collectTexFiles(dir: string, root: string, out: DocumentMeta[]): void {
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue // skip .build, .git, node_modules, dot-files
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      collectTexFiles(full, root, out)
    } else if (path.extname(entry.name).toLowerCase() === '.tex') {
      let stat: fs.Stats
      try {
        stat = fs.statSync(full)
      } catch {
        continue
      }
      out.push({
        path: full,
        name: entry.name,
        relativePath: path.relative(root, full),
        birthtime: stat.birthtimeMs,
        mtime: stat.mtimeMs,
        size: stat.size
      })
    }
  }
}

/** Scan the workspace for all `.tex` documents, sorted by most recently modified. */
export function listDocuments(configured?: string): WorkspaceListing {
  const workspaceDir = resolveWorkspaceDir(configured)
  const documents: DocumentMeta[] = []
  collectTexFiles(workspaceDir, workspaceDir, documents)
  documents.sort((a, b) => b.mtime - a.mtime)
  return { workspaceDir, documents }
}

/** Create a new `.tex` document in the workspace, resolving name collisions. */
export function createDocument(configured: string, name: string, content: string): DocumentMeta {
  const workspaceDir = resolveWorkspaceDir(configured)
  const baseName = sanitizeTexName(name)
  const ext = path.extname(baseName)
  const stem = path.basename(baseName, ext)
  let full = path.join(workspaceDir, baseName)
  let counter = 1
  while (fs.existsSync(full)) {
    full = path.join(workspaceDir, `${stem}-${counter}${ext}`)
    counter += 1
  }
  fs.writeFileSync(full, content ?? '', 'utf8')
  const stat = fs.statSync(full)
  return {
    path: full,
    name: path.basename(full),
    relativePath: path.relative(workspaceDir, full),
    birthtime: stat.birthtimeMs,
    mtime: stat.mtimeMs,
    size: stat.size
  }
}

/** Rename a `.tex` file and its matching `.build/<basename>.*` artifacts. */
export function renameDocument(oldPath: string, newName: string): { newPath: string } {
  const dir = path.dirname(oldPath)
  const cleanName = sanitizeTexName(newName)
  const newPath = path.join(dir, cleanName)
  if (oldPath === newPath) return { newPath }
  if (fs.existsSync(newPath)) {
    throw new Error(`A file named "${cleanName}" already exists.`)
  }
  fs.renameSync(oldPath, newPath)

  const oldBase = path.basename(oldPath, path.extname(oldPath))
  const newBase = path.basename(newPath, path.extname(newPath))
  const buildDir = path.join(dir, '.build')
  if (fs.existsSync(buildDir)) {
    let artifacts: string[] = []
    try {
      artifacts = fs.readdirSync(buildDir)
    } catch {
      artifacts = []
    }
    for (const file of artifacts) {
      if (file === oldBase || file.startsWith(`${oldBase}.`)) {
        const renamed = file === oldBase ? newBase : `${newBase}${file.slice(oldBase.length)}`
        try {
          fs.renameSync(path.join(buildDir, file), path.join(buildDir, renamed))
        } catch {
          /* ignore individual artifact rename failures */
        }
      }
    }
  }
  return { newPath }
}

/** Delete a `.tex` file and its corresponding `.build/<basename>.*` artifacts. */
export function deleteDocument(docPath: string): void {
  const dir = path.dirname(docPath)
  const base = path.basename(docPath, path.extname(docPath))
  fs.rmSync(docPath, { force: true })

  const buildDir = path.join(dir, '.build')
  if (!fs.existsSync(buildDir)) return
  let artifacts: string[] = []
  try {
    artifacts = fs.readdirSync(buildDir)
  } catch {
    return
  }
  for (const file of artifacts) {
    if (file === base || file.startsWith(`${base}.`)) {
      fs.rmSync(path.join(buildDir, file), { recursive: true, force: true })
    }
  }
}

/**
 * Duplicate a `.tex` file with a unique non-overwriting name in the same
 * directory (e.g. `วงกลม_copy.tex`, then `วงกลม_copy2.tex`, …). Returns the
 * new file's absolute path. UTF-8 content is copied byte-for-byte.
 */
export function duplicateFile(srcPath: string): string {
  const dir = path.dirname(srcPath)
  const ext = path.extname(srcPath)
  const base = path.basename(srcPath, ext)
  let counter = 1
  let dest: string
  do {
    const name = counter === 1 ? `${base}_copy${ext}` : `${base}_copy${counter}${ext}`
    dest = path.join(dir, name)
    counter += 1
  } while (fs.existsSync(dest))
  fs.copyFileSync(srcPath, dest)
  return dest
}
