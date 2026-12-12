import { AlertCircle, AlertTriangle, X } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import type { LogEntry } from '@shared/types'
import { basename, resolveToAbs } from '../lib/utils'

function ProblemRow({ entry }: { entry: LogEntry }): JSX.Element {
  const projectDir = useAppStore((s) => s.projectDir)
  const isError = entry.type === 'error'

  const handleClick = (): void => {
    if (entry.file && entry.lineNumber) {
      const abs = resolveToAbs(entry.file, projectDir ?? undefined)
      void useAppStore.getState().openFileAndScroll(abs, entry.lineNumber)
    }
  }

  return (
    <button
      onClick={handleClick}
      className="flex w-full items-start gap-2 border-b border-gray-100 px-3 py-1.5 text-left hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800/60"
    >
      {isError ? (
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
      ) : (
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2 text-xs">
          {entry.file && <span className="shrink-0 font-mono text-blue-600 dark:text-blue-400">{basename(entry.file)}</span>}
          {entry.lineNumber && <span className="shrink-0 text-gray-400">line {entry.lineNumber}</span>}
        </div>
        <div className="truncate font-mono text-xs text-gray-700 dark:text-gray-300" title={entry.message}>
          {entry.message}
        </div>
      </div>
    </button>
  )
}

export function LogPanel(): JSX.Element {
  const open = useAppStore((s) => s.logPanelOpen)
  const setOpen = useAppStore((s) => s.setLogPanelOpen)
  const logTab = useAppStore((s) => s.logTab)
  const setLogTab = useAppStore((s) => s.setLogTab)
  const compileResult = useAppStore((s) => s.compileResult)

  if (!open) return <div />

  const problems = compileResult?.log.filter((e) => e.type !== 'info') ?? []

  return (
    <div className="flex h-48 shrink-0 flex-col border-t border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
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
        <div className="flex-1" />
        {compileResult && (
          <span className="text-xs text-gray-400">{compileResult.durationMs} ms</span>
        )}
        <button
          onClick={() => setOpen(false)}
          className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"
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
                ? 'No errors or warnings detected. 🎉'
                : 'Compile the document to see diagnostics here.'}
            </div>
          ) : (
            problems.map((p, i) => <ProblemRow key={i} entry={p} />)
          )
        ) : (
          <pre className="whitespace-pre-wrap px-3 py-2 font-mono text-xs text-gray-700 dark:text-gray-300">
            {compileResult?.rawLog || 'No log output yet.'}
          </pre>
        )}
      </div>
    </div>
  )
}
