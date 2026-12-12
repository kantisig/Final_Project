import { spawn, spawnSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import type { Binaries, CompileOptions, CompileResult, CompilerTestResult, Engine, LogEntry } from '@shared/types'

function resolveBinary(engine: Engine, binaries: Binaries): string {
  const custom = (binaries?.[engine] ?? '').trim()
  return custom || engine
}

const miKTeXCache = new Map<string, boolean>()

/** Detect MiKTeX (which supports `-aux-directory`; TeX Live does not). Cached per binary path. */
function isMiKTeX(engine: string): boolean {
  const cached = miKTeXCache.get(engine)
  if (cached !== undefined) return cached
  let result = false
  try {
    const r = spawnSync(engine, ['--version'], { encoding: 'utf8', windowsHide: true, timeout: 8000 })
    result = /miktex/i.test((r.stdout || '') + (r.stderr || ''))
  } catch {
    result = false
  }
  miKTeXCache.set(engine, result)
  return result
}

function buildArgs(engine: Engine, mainName: string, binaries: Binaries): string[] {
  const binary = resolveBinary(engine, binaries)
  const miktex = isMiKTeX(binary)
  if (engine === 'latexmk') {
    // latexmk drives xelatex and isolates output with its own `-outdir` flag.
    const args = ['-synctex=1', '-interaction=nonstopmode', '-file-line-error', '-pdf', '-xelatex']
    if (miktex) args.push('--enable-installer')
    args.push('-outdir=.build', mainName)
    return args
  }
  const args = ['-interaction=nonstopmode', '-synctex=1', '-file-line-error']
  // MiKTeX: enable on-the-fly package installation and isolate auxiliary files.
  if (miktex) args.push('--enable-installer', '-aux-directory=.build')
  args.push('-output-directory=.build', mainName)
  return args
}

export function compile(opts: CompileOptions): Promise<CompileResult> {
  const started = Date.now()
  // Always run the compiler with `cwd` set to the active `.tex` file's parent
  // directory, so `.build/` output and relative `assets/` paths resolve there.
  const projectDir = opts.projectDir || path.dirname(opts.mainFile)
  const buildDir = path.join(projectDir, '.build')
  fs.mkdirSync(buildDir, { recursive: true })

  const mainName = path.basename(opts.mainFile)
  const engine = resolveBinary(opts.engine, opts.binaries)
  const args = buildArgs(opts.engine, mainName, opts.binaries)

  return new Promise<CompileResult>((resolve) => {
    let child: ReturnType<typeof spawn>
    try {
      child = spawn(engine, args, {
        cwd: projectDir,
        windowsHide: true,
        // Allow MiKTeX to auto-download missing packages (e.g. xcolor, pgf)
        // without hanging in `-interaction=nonstopmode`.
        env: { ...process.env, MIKTEX_AUTOINSTALL: '1' }
      })
    } catch (err) {
      const rawLog = `Failed to start "${engine}": ${(err as Error).message}`
      resolve({
        success: false,
        pdfPath: undefined,
        log: [{ type: 'error', message: rawLog, raw: rawLog }],
        rawLog,
        durationMs: Date.now() - started,
        exitCode: null
      })
      return
    }

    let stdout = ''
    let stderr = ''
    let settled = false
    let timedOut = false
    let timer: NodeJS.Timeout | null = null

    const finish = (result: CompileResult): void => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve(result)
    }

    // 60s timeout so first-time package downloads are not killed mid-install.
    timer = setTimeout(() => {
      if (settled) return
      timedOut = true
      try {
        child.kill()
      } catch {
        /* ignore */
      }
    }, 60000)

    child.stdout?.on('data', (d: Buffer) => (stdout += d.toString()))
    child.stderr?.on('data', (d: Buffer) => (stderr += d.toString()))

    child.on('error', (err: Error) => {
      const rawLog = `Failed to spawn "${engine}": ${err.message}. Make sure a TeX distribution (TeX Live / MiKTeX) is installed and on your PATH, or configure a custom binary path in Settings.`
      finish({
        success: false,
        pdfPath: undefined,
        log: [{ type: 'error', message: rawLog, raw: rawLog }],
        rawLog,
        durationMs: Date.now() - started,
        exitCode: null
      })
    })

    child.on('close', (code: number | null) => {
      const logName = mainName.replace(/\.tex$/i, '.log')
      const logPath = path.join(buildDir, logName)
      const logContent = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : ''
      const baseRaw = [stdout, stderr, logContent ? `\n--- ${logName} ---\n${logContent}` : '']
        .filter((s) => s.trim())
        .join('\n')

      if (timedOut) {
        const rawLog = `${baseRaw}\n\nCompilation timed out after 60 seconds. A missing package may still be downloading.`.trim()
        finish({
          success: false,
          pdfPath: undefined,
          log: [{ type: 'error', message: 'Compilation timed out after 60 seconds (a missing package may still be downloading).', raw: rawLog }],
          rawLog,
          durationMs: Date.now() - started,
          exitCode: code
        })
        return
      }

      const pdfPath = path.join(buildDir, mainName.replace(/\.tex$/i, '.pdf'))
      const success = code === 0 && fs.existsSync(pdfPath)
      finish({
        success,
        pdfPath: success ? pdfPath : undefined,
        log: parseLog(stdout + '\n' + stderr, logContent, projectDir),
        rawLog: baseRaw,
        durationMs: Date.now() - started,
        exitCode: code
      })
    })
  })
}

export function testCompiler(binary: string): Promise<CompilerTestResult> {
  return new Promise((resolve) => {
    const cmd = binary.trim()
    if (!cmd) {
      resolve({ ok: false, message: 'No binary path specified.' })
      return
    }
    let child
    try {
      child = spawn(cmd, ['--version'], { windowsHide: true })
    } catch (err) {
      resolve({ ok: false, message: `Failed to start: ${(err as Error).message}` })
      return
    }
    let out = ''
    child.stdout?.on('data', (d: Buffer) => (out += d.toString()))
    child.stderr?.on('data', (d: Buffer) => (out += d.toString()))
    child.on('error', (err: Error) => resolve({ ok: false, message: `Failed to run: ${err.message}` }))
    child.on('close', (code: number | null) => {
      const firstLine = out.split(/\r?\n/).map((s) => s.trim()).find(Boolean)
      if (code === 0) {
        resolve({ ok: true, message: 'Compiler found.', version: firstLine })
      } else {
        resolve({ ok: false, message: `Exit code ${code ?? '?'}: ${firstLine ?? 'no output'}` })
      }
    })
  })
}

// ---------------------------------------------------------------------------
// Log parsing
// ---------------------------------------------------------------------------

function cleanFile(file: string): string {
  return file.replace(/^\(/, '').replace(/^\.\/+/, '').trim()
}

function extractLineNumber(line: string): number | undefined {
  let m = line.match(/on input line (\d+)/)
  if (m) return Number(m[1])
  m = line.match(/at lines? (\d+)(?:--(\d+))?/)
  if (m) return Number(m[1])
  m = line.match(/lines? (\d+)(?:--(\d+))?/)
  if (m) return Number(m[1])
  return undefined
}

/** Best-effort tracking of the currently open source file from `(./file.tex` markers. */
function updateFileStack(line: string, stack: string[]): void {
  let i = 0
  while (i < line.length) {
    const ch = line[i]
    if (ch === '(') {
      let j = i + 1
      let name = ''
      while (j < line.length && !/[\s)]/.test(line[j])) {
        name += line[j]
        j += 1
      }
      if (/\.(tex|sty|cls|def|cfg|bib|bbl|aux)$/i.test(name)) {
        stack.push(name.replace(/^\.\//, ''))
      }
      i = j
    } else if (ch === ')') {
      if (stack.length) stack.pop()
      i += 1
    } else {
      i += 1
    }
  }
}

export function parseLog(stdoutStderr: string, logContent: string, _projectDir: string): LogEntry[] {
  const entries: LogEntry[] = []
  const lines = (stdoutStderr + '\n' + logContent).split(/\r?\n/)
  const fileStack: string[] = []
  const currentFile = (): string | undefined => fileStack[fileStack.length - 1]

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    updateFileStack(line, fileStack)

    // `-file-line-error` output: ./file.tex:12: Undefined control sequence.
    const fle = line.match(/^(?:\(\s*)?([^\s():]+\.[A-Za-z0-9]{1,8}):(\d+):\s*(.*)$/)
    if (fle && /\.(tex|sty|cls|def|cfg|bib|bbl|aux|ltx)$/i.test(fle[1])) {
      entries.push({
        type: 'error',
        file: cleanFile(fle[1]),
        lineNumber: Number(fle[2]),
        message: fle[3].trim(),
        raw: line
      })
      continue
    }

    // Classic "!" error with a following `l.<num>` context line.
    if (/^!\s/.test(line)) {
      const message = line.replace(/^!\s*/, '').trim()
      let lineNo: number | undefined
      for (let k = i + 1; k < Math.min(i + 10, lines.length); k += 1) {
        const m = lines[k].match(/^l\.(\d+)/)
        if (m) {
          lineNo = Number(m[1])
          break
        }
      }
      const file = currentFile()
      entries.push({
        type: 'error',
        file: file ? cleanFile(file) : undefined,
        lineNumber: lineNo,
        message,
        raw: line
      })
      continue
    }

    // Warnings.
    if (/Warning:|Overfull|Underfull|Missing character|Token not allowed/i.test(line)) {
      const file = currentFile()
      entries.push({
        type: 'warning',
        file: file ? cleanFile(file) : undefined,
        lineNumber: extractLineNumber(line),
        message: line.trim(),
        raw: line
      })
    }
  }

  return entries
}
