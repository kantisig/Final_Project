import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ChevronLeft, ChevronRight, Maximize2, Printer, ZoomIn, ZoomOut } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { resolveToAbs } from '../lib/utils'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

const GAP = 16 // vertical gap between pages, px

function isRenderCancelled(err: unknown): boolean {
  return err instanceof Error && err.name === 'RenderingCancelledException'
}

export function PdfViewerPane(): JSX.Element {
  const pdfPath = useAppStore((s) => s.pdfPath)
  const currentPage = useAppStore((s) => s.currentPage)
  const numPages = useAppStore((s) => s.numPages)
  const setCurrentPage = useAppStore((s) => s.setCurrentPage)
  const setNumPages = useAppStore((s) => s.setNumPages)
  const pdfCommand = useAppStore((s) => s.pdfCommand)
  const clearPdfCommand = useAppStore((s) => s.clearPdfCommand)
  const syncTarget = useAppStore((s) => s.syncTarget)
  const projectDir = useAppStore((s) => s.projectDir)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const pageCanvasRef = useRef<Record<number, HTMLCanvasElement | null>>({})
  const pageCacheRef = useRef<Map<number, pdfjsLib.PDFPageProxy>>(new Map())
  const renderedRef = useRef<Set<string>>(new Set())
  const renderTaskRef = useRef<Map<number, pdfjsLib.RenderTask>>(new Map())
  const restoreScrollRef = useRef<number | null>(null)

  const [doc, setDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [pageDims, setPageDims] = useState<{ w: number; h: number }[]>([])
  const [containerWidth, setContainerWidth] = useState(0)
  const [scale, setScale] = useState(1.0)
  const [fitWidth, setFitWidth] = useState(true)
  const [highlight, setHighlight] = useState<{ page: number; x: number; y: number } | null>(null)

  const cancelAllRenders = useCallback((): void => {
    for (const task of renderTaskRef.current.values()) {
      try {
        task.cancel()
      } catch {
        /* ignore */
      }
    }
    renderTaskRef.current.clear()
  }, [])

  const effScale = useMemo(() => {
    if (fitWidth && pageDims.length > 0 && containerWidth > 100) {
      const maxW = Math.max(...pageDims.map((d) => d.w))
      const raw = (containerWidth - 32) / maxW
      return Number.isFinite(raw) && raw > 0.1 ? raw : 1.0
    }
    return Number.isFinite(scale) && scale > 0.1 ? scale : 1.0
  }, [fitWidth, scale, pageDims, containerWidth])

  // Load (and reload) the PDF document, preserving scroll position for no-flicker updates.
  useEffect(() => {
    let cancelled = false
    pageCacheRef.current.clear()
    renderedRef.current.clear()
    cancelAllRenders()
    setDoc(null)
    setPageDims([])
    setHighlight(null)
    if (!pdfPath) {
      setNumPages(0)
      return
    }
    restoreScrollRef.current = containerRef.current?.scrollTop ?? 0
    window.api
      .readBinary(pdfPath)
      .then((bytes) => {
        if (cancelled) return
        return pdfjsLib.getDocument({ data: bytes }).promise
      })
      .then(async (d) => {
        if (cancelled || !d) return
        setDoc(d)
        setNumPages(d.numPages)
        const dims: { w: number; h: number }[] = []
        for (let n = 1; n <= d.numPages; n += 1) {
          const page = await d.getPage(n)
          pageCacheRef.current.set(n, page)
          const vp = page.getViewport({ scale: 1 })
          dims.push({ w: vp.width, h: vp.height })
        }
        if (cancelled) return
        setPageDims(dims)
      })
      .catch((err) => {
        console.error('Failed to load PDF', err)
        useAppStore.getState().showNotice(`Failed to load PDF: ${(err as Error).message}`)
      })
    return () => {
      cancelled = true
    }
  }, [pdfPath, setNumPages, cancelAllRenders])

  // Track container width for fit-width mode (only update on meaningful changes).
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    let lastWidth = 0
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0
      if (Math.abs(w - lastWidth) <= 2) return
      lastWidth = w
      setContainerWidth(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const renderPage = useCallback(async (n: number, s: number): Promise<void> => {
    const page = pageCacheRef.current.get(n)
    const canvas = pageCanvasRef.current[n]
    if (!page || !canvas) return
    // Strictly positive scale; fall back to 1.0 when the incoming scale is invalid.
    const safeScale = Number.isFinite(s) && s > 0.1 ? s : 1.0
    const key = `${n}@${Math.round(safeScale * 100)}`
    if (renderedRef.current.has(key)) return

    // Cancel any previous render for this page before starting a new one.
    const previous = renderTaskRef.current.get(n)
    if (previous) {
      try {
        previous.cancel()
      } catch {
        /* ignore */
      }
    }

    const dpr = window.devicePixelRatio || 1
    const viewport = page.getViewport({ scale: safeScale })

    // Size the canvas (with devicePixelRatio) immediately before rendering only.
    canvas.width = Math.max(1, Math.floor(viewport.width * dpr))
    canvas.height = Math.max(1, Math.floor(viewport.height * dpr))
    canvas.style.width = `${Math.max(1, Math.floor(viewport.width))}px`
    canvas.style.height = `${Math.max(1, Math.floor(viewport.height))}px`

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let task: pdfjsLib.RenderTask | undefined
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      task = page.render({
        canvasContext: ctx,
        viewport,
        transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined
      })
      renderTaskRef.current.set(n, task)
      await task.promise
      renderedRef.current.add(key)
    } catch (err) {
      if (!isRenderCancelled(err)) {
        console.error(`Failed to render PDF page ${n}`, err)
      }
    } finally {
      if (task && renderTaskRef.current.get(n) === task) {
        renderTaskRef.current.delete(n)
      }
    }
  }, [])

  const computeVisible = useCallback((): number[] => {
    const el = containerRef.current
    if (!el || pageDims.length === 0) return []
    const viewTop = el.scrollTop
    const viewBottom = viewTop + el.clientHeight
    const visible: number[] = []
    let offset = 0
    for (let n = 1; n <= pageDims.length; n += 1) {
      const h = pageDims[n - 1].h * effScale + GAP
      const bottom = offset + h
      if (bottom >= viewTop - 240 && offset <= viewBottom + 240) visible.push(n)
      offset = bottom
    }
    return visible
  }, [pageDims, effScale])

  const renderVisible = useCallback((): void => {
    for (const n of computeVisible()) void renderPage(n, effScale)
  }, [computeVisible, renderPage, effScale])

  useEffect(() => {
    if (!doc || pageDims.length === 0 || containerWidth <= 0) return
    cancelAllRenders()
    renderVisible()
    if (restoreScrollRef.current !== null && containerRef.current) {
      const target = restoreScrollRef.current
      restoreScrollRef.current = null
      requestAnimationFrame(() => {
        const el = containerRef.current
        if (!el) return
        el.scrollTop = Math.max(0, Math.min(target, el.scrollHeight - el.clientHeight))
      })
    }
  }, [doc, pageDims, effScale, renderVisible, containerWidth, cancelAllRenders])

  const onScroll = useCallback((): void => {
    renderVisible()
    const el = containerRef.current
    if (!el || pageDims.length === 0) return
    const target = el.scrollTop + el.clientHeight / 2
    let offset = 0
    let current = 1
    for (let n = 1; n <= pageDims.length; n += 1) {
      const h = pageDims[n - 1].h * effScale + GAP
      if (target < offset + h) {
        current = n
        break
      }
      current = n
      offset += h
    }
    setCurrentPage(current)
  }, [renderVisible, pageDims, effScale, setCurrentPage])

  const goToPage = useCallback(
    (n: number): void => {
      const el = containerRef.current
      if (!el || pageDims.length === 0) return
      const clamped = Math.max(1, Math.min(n, pageDims.length))
      let offset = 0
      for (let k = 1; k < clamped; k += 1) offset += pageDims[k - 1].h * effScale + GAP
      el.scrollTop = offset
      setCurrentPage(clamped)
    },
    [pageDims, effScale, setCurrentPage]
  )

  const handleDoubleClick = useCallback(
    async (n: number, e: React.MouseEvent<HTMLCanvasElement>): Promise<void> => {
      if (!pdfPath || pageDims.length === 0) return
      const canvas = e.currentTarget
      const rect = canvas.getBoundingClientRect()
      const xBp = ((e.clientX - rect.left) / rect.width) * pageDims[n - 1].w
      const yBp = ((e.clientY - rect.top) / rect.height) * pageDims[n - 1].h
      const res = await window.api.synctexEdit(pdfPath, n, xBp, yBp)
      if (res) {
        const abs = resolveToAbs(res.file, projectDir ?? undefined)
        await useAppStore.getState().openFileAndScroll(abs, res.line)
      } else {
        useAppStore.getState().showNotice('SyncTeX could not resolve this location.')
      }
    },
    [pdfPath, pageDims, projectDir]
  )

  // Menu-driven zoom commands.
  useEffect(() => {
    if (!pdfCommand) return
    if (pdfCommand.action === 'zoom-in') {
      setFitWidth(false)
      setScale((s) => Math.min(s * 1.2, 10))
    } else if (pdfCommand.action === 'zoom-out') {
      setFitWidth(false)
      setScale((s) => Math.max(s / 1.2, 0.25))
    } else {
      setFitWidth(true)
    }
    clearPdfCommand()
  }, [pdfCommand, clearPdfCommand])

  // Forward SyncTeX: scroll to a page and flash a highlight marker.
  useEffect(() => {
    if (!syncTarget || pageDims.length === 0) return
    const el = containerRef.current
    if (!el) return
    let offset = 0
    for (let n = 1; n < syncTarget.page; n += 1) offset += pageDims[n - 1].h * effScale + GAP
    el.scrollTop = offset
    const dim = pageDims[syncTarget.page - 1]
    setHighlight({ page: syncTarget.page, x: syncTarget.x * effScale, y: syncTarget.y * effScale })
    const timer = setTimeout(() => setHighlight(null), 2200)
    return () => clearTimeout(timer)
  }, [syncTarget, pageDims, effScale])

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-gray-200 dark:bg-gray-800">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-gray-300 bg-gray-100 px-2 dark:border-gray-700 dark:bg-gray-800">
        <button
          title="Previous page"
          onClick={() => goToPage(currentPage - 1)}
          disabled={currentPage <= 1}
          className="rounded p-1 text-gray-600 hover:bg-gray-200 disabled:opacity-40 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="min-w-[72px] text-center text-xs text-gray-700 dark:text-gray-300">
          {numPages > 0 ? `${currentPage} / ${numPages}` : '— / —'}
        </span>
        <button
          title="Next page"
          onClick={() => goToPage(currentPage + 1)}
          disabled={currentPage >= numPages}
          className="rounded p-1 text-gray-600 hover:bg-gray-200 disabled:opacity-40 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <div className="flex-1" />
        <button
          title="Zoom out"
          onClick={() => {
            setFitWidth(false)
            setScale((s) => Math.max(s / 1.2, 0.25))
          }}
          className="rounded p-1 text-gray-600 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <span className="w-12 text-center text-xs text-gray-700 dark:text-gray-300">{Math.round(effScale * 100)}%</span>
        <button
          title="Zoom in"
          onClick={() => {
            setFitWidth(false)
            setScale((s) => Math.min(s * 1.2, 10))
          }}
          className="rounded p-1 text-gray-600 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          title="Fit width"
          onClick={() => setFitWidth(true)}
          className="rounded p-1 text-gray-600 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
        <button
          title="Print / Export"
          onClick={() => useAppStore.getState().setPrintModalOpen(true)}
          disabled={!pdfPath}
          className="rounded p-1 text-gray-600 hover:bg-gray-200 disabled:opacity-40 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          <Printer className="h-4 w-4" />
        </button>
      </div>

      <div ref={containerRef} className="min-h-0 flex-1 overflow-auto" onScroll={onScroll}>
        {!pdfPath ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-gray-400">
            <div className="text-5xl">📄</div>
            <p className="px-6 text-center text-sm">Compile a document to preview its PDF here.</p>
          </div>
        ) : !doc ? (
          <div className="flex h-full items-center justify-center text-sm text-gray-400">Loading PDF…</div>
        ) : (
          <div className="py-4">
            {pageDims.map((dim, i) => {
              const n = i + 1
              return (
                <div key={n} className="flex justify-center" style={{ height: dim.h * effScale + GAP }}>
                  <div className="relative inline-block">
                    <canvas
                      ref={(el) => {
                        pageCanvasRef.current[n] = el
                      }}
                      className="block rounded bg-white shadow-lg"
                      onDoubleClick={(e) => void handleDoubleClick(n, e)}
                    />
                    {highlight && highlight.page === n && (
                      <div
                        className="pointer-events-none absolute rounded-full ring-2 ring-amber-400/90"
                        style={{ left: highlight.x - 7, top: highlight.y - 7, width: 14, height: 14 }}
                      />
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
