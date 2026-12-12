import { useMemo, useState } from 'react'
import { FileDown, Printer, X } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { defaultExportName } from '../lib/actions'

function parseRange(input: string, max: number): { pages: number[]; error?: string } {
  const pages: number[] = []
  const parts = input.split(',').map((s) => s.trim()).filter(Boolean)
  if (parts.length === 0) return { pages, error: 'Enter a page range, e.g. 1-3, 5, 8-10' }
  for (const part of parts) {
    const m = /^(\d+)\s*-\s*(\d+)$|^(\d+)$/.exec(part)
    if (!m) return { pages: [], error: `Invalid token: "${part}"` }
    if (m[3] !== undefined) {
      const n = Number(m[3])
      if (n < 1 || n > max) return { pages: [], error: `Page ${n} is out of range (1–${max})` }
      pages.push(n)
    } else {
      const a = Number(m[1])
      const b = Number(m[2])
      if (a > b) return { pages: [], error: `Invalid range "${part}" (start > end)` }
      if (a < 1 || b > max) return { pages: [], error: `Range ${part} is out of range (1–${max})` }
      for (let n = a; n <= b; n += 1) pages.push(n)
    }
  }
  return { pages: Array.from(new Set(pages)).sort((a, b) => a - b) }
}

export function PrintModal(): JSX.Element | null {
  const open = useAppStore((s) => s.printModalOpen)
  const setOpen = useAppStore((s) => s.setPrintModalOpen)
  const numPages = useAppStore((s) => s.numPages)
  const currentPage = useAppStore((s) => s.currentPage)
  const pdfPath = useAppStore((s) => s.pdfPath)

  const [mode, setMode] = useState<'all' | 'current' | 'range'>('all')
  const [range, setRange] = useState('')
  const [busy, setBusy] = useState(false)

  const rangeResult = useMemo(() => parseRange(range, numPages), [range, numPages])

  const selected = useMemo((): number[] => {
    if (mode === 'all') return Array.from({ length: numPages }, (_, i) => i + 1)
    if (mode === 'current') return [currentPage]
    return rangeResult.pages
  }, [mode, numPages, currentPage, rangeResult])

  const valid = mode !== 'range' || (selected.length > 0 && !rangeResult.error)

  if (!open) return null

  const doPrint = async (): Promise<void> => {
    if (!pdfPath || !valid) return
    setBusy(true)
    try {
      await window.api.printPages(pdfPath, selected.map((p) => p - 1), defaultExportName())
    } finally {
      setBusy(false)
      setOpen(false)
    }
  }

  const doExport = async (): Promise<void> => {
    if (!pdfPath || !valid) return
    setBusy(true)
    try {
      const saved = await window.api.exportPages(pdfPath, selected.map((p) => p - 1), defaultExportName())
      if (saved) useAppStore.getState().showNotice(`Exported ${saved}`)
    } finally {
      setBusy(false)
      setOpen(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40" onClick={() => setOpen(false)}>
      <div
        className="w-[420px] rounded-lg bg-white shadow-xl dark:bg-gray-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Print &amp; Export</h2>
          <button onClick={() => setOpen(false)} className="rounded p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-4 py-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Document has <span className="font-semibold">{numPages}</span> page{numPages === 1 ? '' : 's'}.
          </p>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
              <input type="radio" checked={mode === 'all'} onChange={() => setMode('all')} className="accent-blue-600" />
              All pages
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
              <input type="radio" checked={mode === 'current'} onChange={() => setMode('current')} className="accent-blue-600" />
              Current page <span className="text-xs text-gray-400">(page {currentPage})</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
              <input type="radio" checked={mode === 'range'} onChange={() => setMode('range')} className="accent-blue-600" />
              Custom range
            </label>
            {mode === 'range' && (
              <div className="pl-6">
                <input
                  value={range}
                  onChange={(e) => setRange(e.target.value)}
                  placeholder="e.g. 1-3, 5, 8-10"
                  className={`w-full rounded-md border px-2 py-1.5 font-mono text-sm outline-none dark:bg-gray-700 ${
                    rangeResult.error ? 'border-red-400' : 'border-gray-300 dark:border-gray-600'
                  }`}
                />
                {rangeResult.error ? (
                  <p className="mt-1 text-xs text-red-500">{rangeResult.error}</p>
                ) : (
                  selected.length > 0 && (
                    <p className="mt-1 text-xs text-green-600 dark:text-green-400">
                      {selected.length} page{selected.length === 1 ? '' : 's'} selected.
                    </p>
                  )
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 px-4 py-3 dark:border-gray-700">
          <button
            onClick={() => void doExport()}
            disabled={!valid || busy || !pdfPath}
            className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            <FileDown className="h-4 w-4" />
            Export Selected Pages
          </button>
          <button
            onClick={() => void doPrint()}
            disabled={!valid || busy || !pdfPath}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            {busy ? 'Working…' : 'Print'}
          </button>
        </div>
      </div>
    </div>
  )
}
