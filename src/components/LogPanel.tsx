import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, AlertTriangle, Check, Copy, Maximize2, Minimize2, X } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import type { LogEntry } from '@shared/types'
import { basename, resolveToAbs } from '../lib/utils'

const HEIGHT_KEY = 'latex-studio.logpanel-height'

function loadHeight(): number {
  try {
    const value = Number(localStorage.getItem(HEIGHT_KEY))
    if (Number.isFinite(value) && value >= 100) {
      return Math.min(value, window.innerHeight * 0.7)
    }
  } catch {
    /* ignore */
  }
  return 192
}

function ProblemRow({
  entry,
  index,
  copied,
  onCopy
}: {
  entry: LogEntry
  index: number
  copied: boolean
  onCopy: () => void
}): JSX.Element {
  const projectDir = useAppStore((s) => s.projectDir)
  const isError = entry.type === 'error'

  const handleClick = (): void => {
    if (entry.file && entry.lineNumber) {
      const abs = resolveToAbs(entry.file, projectDir ?? undefined)
      void useAppStore.getState().openFileAndScroll(abs, entry.lineNumber)
    }
  }

  return (
    <div
      onClick={handleClick}
      className="group flex w-full cursor-pointer items-start gap-2 border-b border-gray-100 px-3 py-1.5 text-left hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800/60"
    >
      {isError ? (
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
      ) : (
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2 text-xs">
          {entry.file && (
            <span className="shrink-0 select-text font-mono text-blue-600 dark:text-blue-400">{basename(entry.file)}</span>
          )}
          {entry.lineNumber && <span className="shrink-0 select-text text-gray-400">line {entry.lineNumber}</span>}
        </div>
        <div className="select-text font-mono text-xs text-gray-700 dark:text-gray-300" title={entry.message}>
          {entry.message}
        </div>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation()
          onCopy()
        }}
        title={copied ? 'Copied' : 'Copy error details'}
        className="shrink-0 rounded p-1.5 text-gray-400 opacity-0 hover:bg-gray-100 hover:text-gray-600 group-hover:opacity-100 dark:hover:bg-gray-700 dark:hover:text-gray-200"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  )
}

export function LogPanel(): JSX.Element {
  const setOpen = useAppStore((s) => s.setLogPanelOpen)
  const logTab = useAppStore((s) => s.logTab)
  const setLogTab = useAppStore((s) => s.setLogTab)
  const compileResult = useAppStore((s) => s.compileResult)

  const rootRef = useRef<HTMLDivElement | null>(null)
  const [height, setHeight] = useState<number>(() => loadHeight())
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)
  const [errorsOnly, setErrorsOnly] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(HEIGHT_KEY, String(height))
    } catch {
      /* ignore */
    }
  }, [height])

  // Sort fatal `!` errors above warnings, and optionally hide warnings entirely.
  const problems = useMemo(() => {
    const list = (compileResult?.log ?? [])
      .filter((e) => e.type !== 'info')
      .sort((a, b) => (a.type === b.type ? 0 : a.type === 'error' ? -1 : 1))
    return errorsOnly ? list.filter((e) => e.type === 'error') : list
  }, [compileResult, errorsOnly])
  const isExpanded = height >= 300

  const toggleExpand = (): void => setHeight((h) => (h >= 300 ? 160 : 420))

  const startDrag = (e: React.MouseEvent): void => {
    e.preventDefault()
    const startY = e.clientY
    const startH = height
    const move = (ev: MouseEvent): void => {
      const parent = rootRef.current?.parentElement
      const maxH = parent && parent.clientHeight > 0 ? parent.clientHeight * 0.7 : window.innerHeight * 0.7
      const next = Math.min(maxH, Math.max(100, startH - (ev.clientY - startY)))
      setHeight(next)
    }
    const up = (): void => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
    document.body.style.cursor = 'row-resize'
    document.body.style.userSelect = 'none'
  }

  const copyProblem = async (entry: LogEntry, idx: number): Promise<void> => {
    const loc = entry.file ? (entry.lineNumber ? `${entry.file}:${entry.lineNumber}` : entry.file) : ''
    const text = loc ? `${loc} — ${entry.message}` : entry.message
    try {
      await navigator.clipboard.writeText(text)
      setCopiedIdx(idx)
      setTimeout(() => setCopiedIdx((c) => (c === idx ? null : c)), 1600)
    } catch {
      useAppStore.getState().showNotice('Could not copy to clipboard.')
    }
  }

  return (
    <div
      ref={rootRef}
      style={{ height }}
      className="flex shrink-0 flex-col border-t border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
    >
      {/* Draggable resize splitter (drag = resize, double-click = expand/collapse). */}
      <div
        onMouseDown={startDrag}
        onDoubleClick={toggleExpand}
        title="Drag to resize · double-click to expand/collapse"
        className="h-[5px] shrink-0 cursor-row-resize select-none bg-gray-100 transition-colors hover:bg-blue-400/70 dark:bg-gray-800 dark:hover:bg-blue-500/60"
      />

      <div className="flex h-8 shrink-0 items-center gap-1 border-b border-gray-200 px-2 dark:border-gray-700">
        <button
          onClick={() => setLogTab('problems')}
          className={`rounded px-2 py-1 text-xs font-medium ${
            logTab === 'problems'
              ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
              : 'text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'
          }`}
        >
          Problems {problems.length > 0 && `(${problems.length})`}
        </button>
        <button
          onClick={() => setLogTab('raw')}
          className={`rounded px-2 py-1 text-xs font-medium ${
            logTab === 'raw'
              ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
              : 'text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'
          }`}
        >
          Raw Log
        </button>
        <button
          onClick={() => setErrorsOnly((v) => !v)}
          title={errorsOnly ? 'Show all problems' : 'Show only fatal errors (hide warnings)'}
          className={`rounded-full px-2 py-0.5 text-xs font-medium transition-colors ${
            errorsOnly
              ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
              : 'text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'
          }`}
        >
          Errors Only
        </button>
        <div className="flex-1" />
        {compileResult && <span className="text-xs text-gray-400">{compileResult.durationMs} ms</span>}
        <button
          onClick={toggleExpand}
          title={isExpanded ? 'Restore (compact height)' : 'Expand panel'}
          className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200"
        >
          {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
        <button
          onClick={() => setOpen(false)}
          className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          title="Close log panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {logTab === 'problems' ? (
          problems.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-gray-400">
              {compileResult
                ? errorsOnly
                  ? 'No errors detected. ✓'
                  : 'No errors or warnings detected. 🎉'
                : 'Compile the document to see diagnostics here.'}
            </div>
          ) : (
            problems.map((p, i) => (
              <ProblemRow key={i} entry={p} index={i} copied={copiedIdx === i} onCopy={() => void copyProblem(p, i)} />
            ))
          )
        ) : (
          <pre className="select-text whitespace-pre-wrap px-3 py-2 font-mono text-xs text-gray-700 dark:text-gray-300">
            {compileResult?.rawLog || 'No log output yet.'}
          </pre>
        )}
      </div>
    </div>
  )
}
