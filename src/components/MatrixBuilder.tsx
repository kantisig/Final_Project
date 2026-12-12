import { useState } from 'react'
import { Braces, ChevronDown } from 'lucide-react'
import { editorController } from '../editor/editorController'

type Bracket = 'matrix' | 'pmatrix' | 'bmatrix' | 'vmatrix' | 'Bmatrix'

const BRACKETS: { value: Bracket; env: string; preview: string; label: string }[] = [
  { value: 'matrix', env: 'matrix', preview: '∅', label: 'plain matrix' },
  { value: 'pmatrix', env: 'pmatrix', preview: '( )', label: 'parentheses' },
  { value: 'bmatrix', env: 'bmatrix', preview: '[ ]', label: 'square brackets' },
  { value: 'vmatrix', env: 'vmatrix', preview: '| |', label: 'determinant' },
  { value: 'Bmatrix', env: 'Bmatrix', preview: '{ }', label: 'braces' }
]

const PRESETS: { rows: number; cols: number; label: string }[] = [
  { rows: 2, cols: 2, label: '2×2' },
  { rows: 2, cols: 3, label: '2×3' },
  { rows: 3, cols: 2, label: '3×2' },
  { rows: 3, cols: 3, label: '3×3' }
]

function buildMatrix(env: string, rows: number, cols: number): string {
  const lines: string[] = []
  for (let r = 0; r < rows; r += 1) {
    const cells: string[] = []
    for (let c = 0; c < cols; c += 1) {
      cells.push(`a_{${r + 1}${c + 1}}`)
    }
    lines.push(`  ${cells.join(' & ')} \\\\`)
  }
  return `\\begin{${env}}\n${lines.join('\n')}\n\\end{${env}}`
}

export function MatrixBuilder(): JSX.Element {
  const [open, setOpen] = useState(false)
  const [bracket, setBracket] = useState<Bracket>('pmatrix')
  const [hover, setHover] = useState<{ r: number; c: number } | null>(null)

  const insertMatrix = (rows: number, cols: number): void => {
    const env = BRACKETS.find((b) => b.value === bracket)?.env ?? 'pmatrix'
    const snippet = buildMatrix(env, rows, cols)
    const cursorOffset = Math.max(0, snippet.indexOf('a_{11}'))
    editorController.insertSnippetWithPreamble(snippet, { kind: 'package', line: '\\usepackage{amsmath}' }, cursorOffset)
    setOpen(false)
    setHover(null)
  }

  return (
    <div className="relative">
      <button
        title="Matrix builder"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-gray-700 hover:bg-gray-200 dark:text-gray-200 dark:hover:bg-gray-700"
      >
        <Braces className="h-4 w-4" />
        <ChevronDown className="h-3 w-3" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-9 z-20 w-64 rounded-md border border-gray-200 bg-white p-3 shadow-lg dark:border-gray-600 dark:bg-gray-800">
            <div className="mb-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">Bracket type</div>
            <div className="mb-3 flex gap-1">
              {BRACKETS.map((b) => (
                <button
                  key={b.value}
                  title={b.label}
                  onClick={() => setBracket(b.value)}
                  className={`flex h-8 flex-1 items-center justify-center rounded-md border text-xs ${
                    bracket === b.value
                      ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                      : 'border-gray-300 text-gray-600 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700'
                  }`}
                >
                  {b.preview}
                </button>
              ))}
            </div>

            <div className="mb-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">
              {hover ? `${hover.r + 1} × ${hover.c + 1}` : 'Pick dimensions'}
            </div>
            <div className="grid grid-cols-5 gap-1" onMouseLeave={() => setHover(null)}>
              {Array.from({ length: 25 }).map((_, i) => {
                const r = Math.floor(i / 5)
                const c = i % 5
                const active = hover !== null && r <= hover.r && c <= hover.c
                return (
                  <div
                    key={i}
                    onMouseEnter={() => setHover({ r, c })}
                    onClick={() => insertMatrix(r + 1, c + 1)}
                    className={`h-5 w-5 cursor-pointer rounded-sm border transition-colors ${
                      active ? 'border-blue-500 bg-blue-500/30' : 'border-gray-300 dark:border-gray-600'
                    }`}
                  />
                )
              })}
            </div>

            <div className="mt-3 flex flex-wrap gap-1">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => insertMatrix(p.rows, p.cols)}
                  className="rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
