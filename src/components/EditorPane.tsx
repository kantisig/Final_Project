import { useEffect, useRef } from 'react'
import { EditorView } from '@codemirror/view'
import { Compartment, EditorState } from '@codemirror/state'
import { FileText, Plus, X } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { editorController } from '../editor/editorController'
import { baseExtensions } from '../editor/setup'
import { themeExtensions } from '../editor/themes'
import { forwardSync, newFile } from '../lib/actions'
import { basename, isImageFile, isPdfFile } from '../lib/utils'

interface FileEditorProps {
  path: string
  active: boolean
  theme: 'light' | 'dark'
  fontSize: number
}

function FileEditor({ path, active, theme, fontSize }: FileEditorProps): JSX.Element {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const viewRef = useRef<EditorView | null>(null)
  const themeCompRef = useRef<Compartment | null>(null)
  if (!themeCompRef.current) themeCompRef.current = new Compartment()

  const scrollRequest = useAppStore((s) => s.scrollRequest)
  const clearScrollRequest = useAppStore((s) => s.clearScrollRequest)
  const consumedSeq = useRef(0)

  // Create the editor once per file path.
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const initialContent = useAppStore.getState().contents[path] ?? ''
    const state = EditorState.create({
      doc: initialContent,
      extensions: [
        ...baseExtensions({
          path,
          onForwardSync: (line, column) => void forwardSync(path, line, column)
        }),
        themeCompRef.current!.of(themeExtensions(theme, fontSize))
      ]
    })
    const view = new EditorView({ state, parent: host })
    viewRef.current = view
    return () => {
      if (editorController.getView() === view) editorController.setView(null)
      view.destroy()
      viewRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path])

  // Reconfigure theme / font size without recreating the editor (preserves undo history).
  useEffect(() => {
    viewRef.current?.dispatch({
      effects: themeCompRef.current!.reconfigure(themeExtensions(theme, fontSize))
    })
  }, [theme, fontSize])

  // Register this editor as the active controller target and re-measure after it becomes visible.
  useEffect(() => {
    if (active && viewRef.current) {
      editorController.setView(viewRef.current)
      requestAnimationFrame(() => viewRef.current?.requestMeasure())
    }
    return () => {
      if (editorController.getView() === viewRef.current) editorController.setView(null)
    }
  }, [active])

  // Scroll to a requested line (outline / error navigation).
  useEffect(() => {
    if (active && scrollRequest && scrollRequest.path === path && scrollRequest.seq !== consumedSeq.current) {
      consumedSeq.current = scrollRequest.seq
      editorController.scrollToLine(scrollRequest.line)
      clearScrollRequest()
    }
  }, [active, scrollRequest, path, clearScrollRequest])

  return <div ref={hostRef} className="h-full w-full overflow-hidden" />
}

function Tab({
  path,
  active,
  onActivate,
  onClose
}: {
  path: string
  active: boolean
  onActivate: () => void
  onClose: () => void
}): JSX.Element {
  const dirty = useAppStore((s) => s.contents[path] !== s.savedContents[path])
  return (
    <div
      onClick={onActivate}
      onMouseDown={(e) => {
        if (e.button === 1) {
          e.preventDefault()
          onClose()
        }
      }}
      className={`group flex h-full max-w-[190px] shrink-0 cursor-pointer items-center gap-1.5 border-r border-gray-200 px-2.5 text-xs dark:border-gray-700 ${
        active
          ? 'bg-white text-gray-900 dark:bg-gray-900 dark:text-gray-100'
          : 'text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700'
      }`}
    >
      <FileText className="h-3.5 w-3.5 shrink-0 text-gray-400" />
      <span className="truncate">{basename(path)}</span>
      <span className={`w-1.5 text-sm font-bold leading-none ${dirty ? 'text-blue-500' : 'text-transparent'}`}>•</span>
      <button
        className="ml-auto shrink-0 rounded p-0.5 opacity-0 hover:bg-gray-200 hover:text-red-500 group-hover:opacity-100 dark:hover:bg-gray-600"
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
        title="Close"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

export function EditorPane(): JSX.Element {
  const openFiles = useAppStore((s) => s.openFiles)
  const activeFile = useAppStore((s) => s.activeFile)
  const theme = useAppStore((s) => s.settings.theme)
  const fontSize = useAppStore((s) => s.settings.fontSize)
  const setActiveFile = useAppStore((s) => s.setActiveFile)
  const closeFile = useAppStore((s) => s.closeFile)

  const handleDrop = async (e: React.DragEvent): Promise<void> => {
    e.preventDefault()
    const s = useAppStore.getState()
    if (!s.projectDir) {
      s.showNotice('Open a project folder first.')
      return
    }
    for (const file of Array.from(e.dataTransfer.files)) {
      if (!isImageFile(file.name) && !isPdfFile(file.name)) continue
      const src = window.api.getPathForFile(file)
      if (!src) continue
      try {
        const rel = await window.api.copyAssetToProject(src, s.projectDir, file.name)
        const tree = await window.api.readTree(s.projectDir)
        useAppStore.getState().setTree(tree)
        editorController.insert(`\\includegraphics[width=0.8\\textwidth]{${rel}}`)
      } catch (err) {
        s.showNotice(`Image import failed: ${(err as Error).message}`)
      }
    }
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-white dark:bg-gray-900">
      <div className="flex h-9 shrink-0 items-stretch overflow-x-auto border-b border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800">
        {openFiles.map((p) => (
          <Tab
            key={p}
            path={p}
            active={p === activeFile}
            onActivate={() => setActiveFile(p)}
            onClose={() => closeFile(p)}
          />
        ))}
        <button
          title="New file"
          onClick={() => void newFile()}
          className="ml-1 flex items-center px-2 text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div
        className="relative min-h-0 flex-1"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => void handleDrop(e)}
      >
        {openFiles.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-gray-400">
            <div className="text-5xl">📄</div>
            <p className="px-6 text-center text-sm">
              Open a <span className="font-medium">.tex</span> file from the sidebar, or drop images here to insert{' '}
              <code className="rounded bg-gray-100 px-1 dark:bg-gray-800">\includegraphics</code>.
            </p>
          </div>
        ) : (
          openFiles.map((p) => (
            <div key={p} className="absolute inset-0" style={{ display: p === activeFile ? 'block' : 'none' }}>
              <FileEditor path={p} active={p === activeFile} theme={theme} fontSize={fontSize} />
            </div>
          ))
        )}
      </div>
    </div>
  )
}
