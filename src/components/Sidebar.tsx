import { useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Copy,
  File,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  ListTree,
  Pencil,
  Star,
  Trash2
} from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { editorController } from '../editor/editorController'
import type { FileNode } from '@shared/types'
import { basename, dirname, isTexFile, joinPath } from '../lib/utils'

type Editing =
  | { kind: 'new-file' | 'new-folder'; parent: string }
  | { kind: 'rename'; path: string }
  | null

function parseOutline(content: string): { level: number; title: string; line: number }[] {
  const out: { level: number; title: string; line: number }[] = []
  const lines = content.split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    const m = /\\(section|subsection|subsubsection)\*?\s*\{([^{}]*)\}/.exec(lines[i])
    if (m) {
      const level = m[1] === 'section' ? 1 : m[1] === 'subsection' ? 2 : 3
      out.push({ level, title: m[2], line: i + 1 })
    }
  }
  return out
}

export function Sidebar(): JSX.Element {
  const sidebarTab = useAppStore((s) => s.sidebarTab)
  const setSidebarTab = useAppStore((s) => s.setSidebarTab)

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-gray-50 dark:bg-gray-900">
      <div className="flex h-9 shrink-0 items-center border-b border-gray-200 dark:border-gray-700">
        <button
          onClick={() => setSidebarTab('files')}
          className={`flex h-full flex-1 items-center justify-center gap-1.5 text-xs font-medium ${
            sidebarTab === 'files'
              ? 'border-b-2 border-blue-600 text-blue-600 dark:text-blue-400'
              : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
          }`}
        >
          <File className="h-3.5 w-3.5" />
          Files
        </button>
        <button
          onClick={() => setSidebarTab('outline')}
          className={`flex h-full flex-1 items-center justify-center gap-1.5 text-xs font-medium ${
            sidebarTab === 'outline'
              ? 'border-b-2 border-blue-600 text-blue-600 dark:text-blue-400'
              : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
          }`}
        >
          <ListTree className="h-3.5 w-3.5" />
          Outline
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {sidebarTab === 'files' ? <FileTree /> : <Outline />}
      </div>
    </div>
  )
}

function FileTree(): JSX.Element {
  const tree = useAppStore((s) => s.tree)
  const projectDir = useAppStore((s) => s.projectDir)
  const mainFile = useAppStore((s) => s.mainFile)
  const setMainFile = useAppStore((s) => s.setMainFile)
  const setTree = useAppStore((s) => s.setTree)
  const openFiles = useAppStore((s) => s.openFiles)
  const activeFile = useAppStore((s) => s.activeFile)
  const closeFile = useAppStore((s) => s.closeFile)
  const renameTab = useAppStore((s) => s.renameTab)

  const [editing, setEditing] = useState<Editing>(null)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(tree.map((n) => n.path)))

  const refresh = async (): Promise<void> => {
    if (projectDir) setTree(await window.api.readTree(projectDir))
  }

  const submitEditing = async (value: string): Promise<void> => {
    if (!editing || !projectDir) {
      setEditing(null)
      return
    }
    const name = value.trim()
    setEditing(null)
    if (!name) return
    try {
      if (editing.kind === 'new-file') {
        await window.api.createFile(joinPath(editing.parent, name))
      } else if (editing.kind === 'new-folder') {
        await window.api.createFolder(joinPath(editing.parent, name))
      } else if (editing.kind === 'rename') {
        const newPath = joinPath(dirname(editing.path), name)
        await window.api.renameEntry(editing.path, newPath)
        if (openFiles.includes(editing.path)) renameTab(editing.path, newPath)
      }
      await refresh()
    } catch (err) {
      useAppStore.getState().showNotice(`Operation failed: ${(err as Error).message}`)
    }
  }

  const handleDelete = async (node: FileNode): Promise<void> => {
    if (!window.confirm(`Delete "${node.name}"? This cannot be undone.`)) return
    await window.api.deleteEntry(node.path)
    if (openFiles.includes(node.path)) closeFile(node.path)
    await refresh()
  }

  const handleDuplicate = async (node: FileNode): Promise<void> => {
    try {
      const newPath = await window.api.duplicateFile(node.path)
      await refresh()
      const content = await window.api.readFile(newPath)
      useAppStore.getState().openFile(newPath, content)
    } catch (err) {
      useAppStore.getState().showNotice(`Duplicate failed: ${(err as Error).message}`)
    }
  }

  const renderNode = (node: FileNode, depth: number): JSX.Element => {
    const isFolder = node.type === 'folder'
    const isExpanded = expanded.has(node.path)
    const isActive = activeFile === node.path
    const isMain = mainFile === node.path
    const renameTarget = editing?.kind === 'rename' && editing.path === node.path

    return (
      <div key={node.path}>
        <div
          className={`group flex h-7 cursor-pointer items-center gap-1 pr-1 text-xs ${
            isActive ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200' : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
          }`}
          style={{ paddingLeft: depth * 12 + 4 }}
          onClick={() => {
            if (isFolder) {
              setExpanded((prev) => {
                const next = new Set(prev)
                if (next.has(node.path)) next.delete(node.path)
                else next.add(node.path)
                return next
              })
            } else if (isTexFile(node.path)) {
              void useAppStore.getState().openFileAndScroll(node.path, 1)
            }
          }}
        >
          {isFolder ? (
            isExpanded ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-gray-400" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-gray-400" />
            )
          ) : (
            <span className="w-3.5 shrink-0" />
          )}
          {isFolder ? (
            isExpanded ? (
              <FolderOpen className="h-4 w-4 shrink-0 text-amber-500" />
            ) : (
              <Folder className="h-4 w-4 shrink-0 text-amber-500" />
            )
          ) : (
            <FileText className="h-4 w-4 shrink-0 text-gray-400" />
          )}
          {renameTarget ? (
            <InlineInput defaultValue={node.name} onSubmit={submitEditing} onCancel={() => setEditing(null)} />
          ) : (
            <span className="truncate">{node.name}</span>
          )}

          <span className="ml-auto hidden items-center gap-0.5 group-hover:flex">
            {!isFolder && isTexFile(node.path) && (
              <button
                title="Set as main file"
                onClick={(e) => {
                  e.stopPropagation()
                  setMainFile(node.path)
                }}
              >
                <Star className={`h-3.5 w-3.5 ${isMain ? 'fill-amber-400 text-amber-500' : 'text-gray-400 hover:text-amber-500'}`} />
              </button>
            )}
            {!isFolder && isTexFile(node.path) && (
              <button
                title="Duplicate file"
                onClick={(e) => {
                  e.stopPropagation()
                  void handleDuplicate(node)
                }}
              >
                <Copy className="h-3.5 w-3.5 text-gray-400 hover:text-blue-500" />
              </button>
            )}
            <button
              title="Rename"
              onClick={(e) => {
                e.stopPropagation()
                setEditing({ kind: 'rename', path: node.path })
              }}
            >
              <Pencil className="h-3.5 w-3.5 text-gray-400 hover:text-blue-500" />
            </button>
            <button
              title="Delete"
              onClick={(e) => {
                e.stopPropagation()
                void handleDelete(node)
              }}
            >
              <Trash2 className="h-3.5 w-3.5 text-gray-400 hover:text-red-500" />
            </button>
          </span>
        </div>

        {isFolder && isExpanded && (
          <div>{(node.children ?? []).map((child) => renderNode(child, depth + 1))}</div>
        )}
      </div>
    )
  }

  return (
    <div className="py-1">
      {!projectDir ? (
        <div className="px-4 py-8 text-center text-xs text-gray-400">Open a project folder to get started.</div>
      ) : (
        <>
          <div className="mb-1 flex items-center gap-1 px-2">
            <button
              className="flex flex-1 items-center gap-1 rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-800"
              onClick={() => setEditing({ kind: 'new-file', parent: projectDir })}
            >
              <FilePlus className="h-3.5 w-3.5" /> File
            </button>
            <button
              className="flex flex-1 items-center gap-1 rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-800"
              onClick={() => setEditing({ kind: 'new-folder', parent: projectDir })}
            >
              <FolderPlus className="h-3.5 w-3.5" /> Folder
            </button>
          </div>
          {editing?.kind === 'new-file' && (
            <div className="px-2 pb-1">
              <InlineInput placeholder="filename.tex" onSubmit={submitEditing} onCancel={() => setEditing(null)} autoFocus />
            </div>
          )}
          {editing?.kind === 'new-folder' && (
            <div className="px-2 pb-1">
              <InlineInput placeholder="folder-name" onSubmit={submitEditing} onCancel={() => setEditing(null)} autoFocus />
            </div>
          )}
          {tree.map((node) => renderNode(node, 0))}
        </>
      )}
    </div>
  )
}

function InlineInput({
  defaultValue = '',
  placeholder,
  onSubmit,
  onCancel,
  autoFocus
}: {
  defaultValue?: string
  placeholder?: string
  onSubmit: (value: string) => void
  onCancel: () => void
  autoFocus?: boolean
}): JSX.Element {
  const [value, setValue] = useState(defaultValue)
  return (
    <input
      autoFocus={autoFocus}
      value={value}
      placeholder={placeholder}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onSubmit(value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSubmit(value)
        if (e.key === 'Escape') onCancel()
      }}
      className="w-full rounded border border-blue-400 bg-white px-1 py-0.5 text-xs outline-none dark:bg-gray-800"
    />
  )
}

function Outline(): JSX.Element {
  const activeFile = useAppStore((s) => s.activeFile)
  const contents = useAppStore((s) => s.contents)

  const entries = useMemo(() => {
    if (!activeFile) return []
    return parseOutline(contents[activeFile] ?? '')
  }, [activeFile, contents])

  if (!activeFile) {
    return <div className="px-4 py-8 text-center text-xs text-gray-400">No open document.</div>
  }
  if (entries.length === 0) {
    return (
      <div className="px-4 py-8 text-center text-xs text-gray-400">
        No sections found in {basename(activeFile)}.
      </div>
    )
  }
  return (
    <div className="py-1">
      {entries.map((e, i) => (
        <button
          key={i}
          onClick={() => editorController.scrollToLine(e.line)}
          className="block w-full truncate px-2 py-1 text-left text-xs text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
          style={{ paddingLeft: 8 + e.level * 12 }}
          title={e.title}
        >
          {e.title}
        </button>
      ))}
    </div>
  )
}
