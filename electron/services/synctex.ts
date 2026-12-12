import { spawn } from 'child_process'
import type { SyncTexEditResult, SyncTexViewResult } from '@shared/types'

/**
 * Run the `synctex` CLI. Resolves with combined output on success, rejects when
 * the binary is missing so callers can degrade gracefully.
 */
function runSynctex(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    let child
    try {
      child = spawn('synctex', args, { windowsHide: true })
    } catch (err) {
      reject(err)
      return
    }
    let out = ''
    child.stdout?.on('data', (d: Buffer) => (out += d.toString()))
    child.stderr?.on('data', (d: Buffer) => (out += d.toString()))
    child.on('error', (err: Error) => reject(err))
    child.on('close', () => resolve(out))
  })
}

/**
 * Backward search: map a point in the PDF (page + top-left-origin coordinates
 * in big points) back to the corresponding `.tex` source location.
 */
export async function synctexEdit(
  pdfPath: string,
  page: number,
  x: number,
  y: number
): Promise<SyncTexEditResult | null> {
  try {
    const out = await runSynctex(['edit', '-o', `${page}:${x}:${y}:${pdfPath}`])
    const input = out.match(/^Input:(.*)$/m)?.[1]?.trim()
    const line = out.match(/^Line:(\d+)$/m)?.[1]
    const column = out.match(/^Column:(\d+)$/m)?.[1]
    if (!input || !line) return null
    return { file: input, line: Number(line), column: column ? Number(column) : 0 }
  } catch {
    return null
  }
}

/**
 * Forward search: map a `.tex` source location to a point in the PDF.
 */
export async function synctexView(
  pdfPath: string,
  texPath: string,
  line: number,
  column: number
): Promise<SyncTexViewResult | null> {
  try {
    const out = await runSynctex(['view', '-i', `${line}:${column}:${texPath}`, '-o', pdfPath])
    const page = out.match(/^Page:(\d+)$/m)?.[1]
    const x = out.match(/^x:([\d.]+)$/m)?.[1]
    const y = out.match(/^y:([\d.]+)$/m)?.[1]
    if (!page || x === undefined || y === undefined) return null
    return { page: Number(page), x: Number(x), y: Number(y) }
  } catch {
    return null
  }
}
