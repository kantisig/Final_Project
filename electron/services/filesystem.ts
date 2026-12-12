import { app, dialog } from 'electron'
import fs from 'fs'
import path from 'path'
import type { FileNode } from '@shared/types'

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.pdf', '.gif', '.svg', '.bmp'])
const FONT_EXTENSIONS = new Set(['.ttf', '.otf'])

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

/** Recursively build the project tree, skipping hidden directories. */
export function buildTree(dir: string): FileNode[] {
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
      nodes.push({ name: entry.name, path: full, type: 'folder', children: buildTree(full) })
    } else {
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
