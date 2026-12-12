import { useState } from 'react'
import { ChevronDown, Shapes } from 'lucide-react'
import { editorController } from '../editor/editorController'
import { TIKZ_SNIPPETS } from '../editor/tikzSnippets'

export function TikzMenu(): JSX.Element {
  const [open, setOpen] = useState(false)

  const insert = (code: string): void => {
    editorController.insertSnippetWithPreamble(code, '\\usepackage{tikz}', code.length)
    setOpen(false)
  }

  return (
    <div className="relative">
      <button
        title="TikZ / Geometry diagrams"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-gray-700 hover:bg-gray-200 dark:text-gray-200 dark:hover:bg-gray-700"
      >
        <Shapes className="h-4 w-4" />
        TikZ
        <ChevronDown className="h-3 w-3" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-9 z-20 w-80 rounded-md border border-gray-200 bg-white p-2 shadow-lg dark:border-gray-600 dark:bg-gray-800">
            {TIKZ_SNIPPETS.map((s) => (
              <button
                key={s.id}
                onClick={() => insert(s.code)}
                className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-gray-800 dark:text-gray-100">{s.label}</div>
                  <div className="text-xs text-gray-400">{s.description}</div>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
