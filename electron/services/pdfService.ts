import { BrowserWindow, dialog } from 'electron'
import { PDFDocument } from 'pdf-lib'
import fs from 'fs'
import os from 'os'
import path from 'path'

/**
 * Create a new PDF containing only the requested pages (0-indexed, sorted,
 * deduplicated). Preserves exact page dimensions and vector quality because
 * `pdf-lib` copies page objects rather than rasterising them.
 */
export async function slicePages(srcPdf: string, pages: number[]): Promise<Uint8Array> {
  const source = await PDFDocument.load(fs.readFileSync(srcPdf), { ignoreEncryption: true })
  const total = source.getPageCount()
  const indices = Array.from(new Set(pages))
    .filter((p) => Number.isInteger(p) && p >= 0 && p < total)
    .sort((a, b) => a - b)
  if (indices.length === 0) {
    throw new Error('No valid pages selected.')
  }
  const dest = await PDFDocument.create()
  const copied = await dest.copyPages(source, indices)
  for (const page of copied) dest.addPage(page)
  return dest.save()
}

function writeTempPdf(bytes: Uint8Array): string {
  const file = path.join(
    os.tmpdir(),
    `latex-studio-${Date.now()}-${Math.random().toString(36).slice(2)}.pdf`
  )
  fs.writeFileSync(file, bytes)
  return file
}

/** Print a PDF slice via a hidden BrowserWindow's native print dialog. */
export async function printPdf(bytes: Uint8Array): Promise<boolean> {
  const tempPath = writeTempPdf(bytes)
  const win = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  try {
    await win.loadFile(tempPath)
    await new Promise<void>((resolve) => {
      win.webContents.print(
        { printBackground: true, silent: false },
        (_success: boolean, _failureReason: string) => resolve()
      )
    })
    return true
  } catch {
    return false
  } finally {
    if (!win.isDestroyed()) win.destroy()
    try {
      fs.rmSync(tempPath, { force: true })
    } catch {
      /* ignore */
    }
  }
}

/** Export a PDF slice to a user-chosen location on disk. */
export async function exportPdf(bytes: Uint8Array, defaultName: string): Promise<string | null> {
  const result = await dialog.showSaveDialog({
    title: 'Export Selected Pages as PDF',
    defaultPath: defaultName,
    filters: [{ name: 'PDF Document', extensions: ['pdf'] }]
  })
  if (result.canceled || !result.filePath) return null
  fs.writeFileSync(result.filePath, bytes)
  return result.filePath
}

export async function printPages(srcPdf: string, pages: number[], _defaultTitle: string): Promise<{ printed: boolean }> {
  const bytes = await slicePages(srcPdf, pages)
  const printed = await printPdf(bytes)
  return { printed }
}

export async function exportPages(srcPdf: string, pages: number[], defaultTitle: string): Promise<string | null> {
  const bytes = await slicePages(srcPdf, pages)
  return exportPdf(bytes, defaultTitle)
}
