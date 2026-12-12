import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Copy,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  X
} from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import type { DocumentMeta, WorkspaceListing } from '@shared/types'
import { openDocument } from '../lib/actions'
import { dirname, formatDateTime } from '../lib/utils'
import { THAI_TEMPLATE } from '../templates/thaiTemplate'

const BASIC_TEMPLATE = `\\documentclass[12pt,a4paper]{article}

\\begin{document}

\\end{document}
`

type SortKey = 'name' | 'birthtime' | 'mtime'
type SortDir = 'asc' | 'desc'

function compareDocs(a: DocumentMeta, b: DocumentMeta, key: SortKey): number {
  if (key === 'name') return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  return (a[key] as number) - (b[key] as number)
}

export function Dashboard(): JSX.Element {
  const workspaceDirSetting = useAppStore((s) => s.settings.workspaceDir)

  const [listing, setListing] = useState<WorkspaceListing | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('mtime')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  const [showNew, setShowNew] = useState(false)
  const [newName, setNewName] = useState('')
  const [newThai, setNewThai] = useState(false)

  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const res = await window.api.listDocuments(workspaceDirSetting)
      setListing(res)
      setError('')
    } catch (err) {
      setError((err as Error).message)
    }
  }, [workspaceDirSetting])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Refresh when the main process detects workspace changes (external .tex files).
  useEffect(() => {
    const off = window.api.onWorkspaceChanged(() => void refresh())
    return off
  }, [refresh])

  // Also refresh when the window regains focus (covers files copied from outside).
  useEffect(() => {
    const onFocus = (): void => void refresh()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refresh])

  const chooseWorkspace = async (): Promise<void> => {
    const dir = await window.api.chooseWorkspaceDir()
    if (dir) useAppStore.getState().setWorkspaceDir(dir)
  }

  const toggleSort = (key: SortKey): void => {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const documents = useMemo(() => {
    const all = listing?.documents ?? []
    const q = query.trim().toLowerCase()
    const filtered = q ? all.filter((d) => d.name.toLowerCase().includes(q)) : all
    return [...filtered].sort((a, b) => {
      const cmp = compareDocs(a, b, sortKey)
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [listing, query, sortKey, sortDir])

  const openWorkspacePath = async (): Promise<void> => {
    if (!listing?.workspaceDir) return
    const ok = await window.api.openPath(listing.workspaceDir)
    if (!ok) useAppStore.getState().showNotice('Could not open the workspace folder.')
  }

  const handleOpen = async (doc: DocumentMeta): Promise<void> => {
    setBusy(true)
    try {
      await openDocument(doc.path)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const handleCreate = async (): Promise<void> => {
    const name = newName.trim()
    if (!name) return
    setBusy(true)
    try {
      const content = newThai ? THAI_TEMPLATE : BASIC_TEMPLATE
      const doc = await window.api.createDocument(workspaceDirSetting, name, content)
      // Copy bundled Thai fonts next to the new document so `./assets/fonts/` resolves.
      if (newThai) {
        await window.api.ensureThaiFonts(dirname(doc.path))
      }
      setShowNew(false)
      setNewName('')
      setNewThai(false)
      await refresh()
      await openDocument(doc.path)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const handleRename = async (doc: DocumentMeta): Promise<void> => {
    const name = renameValue.trim()
    if (!name) {
      setRenaming(null)
      return
    }
    setBusy(true)
    try {
      const res = await window.api.renameDocument(doc.path, name)
      const st = useAppStore.getState()
      st.renameTab(doc.path, res.newPath)
      st.setPdf(null)
      st.setCompileResult(null)
      if (st.projectDir) st.setTree(await window.api.readTree(st.projectDir))
      setRenaming(null)
      await refresh()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (doc: DocumentMeta): Promise<void> => {
    if (!window.confirm(`Delete "${doc.name}"? Its .build artifacts will also be removed. This cannot be undone.`)) return
    setBusy(true)
    try {
      await window.api.deleteDocument(doc.path)
      const st = useAppStore.getState()
      st.closeFile(doc.path)
      if (st.projectDir) st.setTree(await window.api.readTree(st.projectDir))
      await refresh()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const handleDuplicate = async (doc: DocumentMeta): Promise<void> => {
    setBusy(true)
    try {
      await window.api.duplicateFile(doc.path)
      await refresh()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const subDir = (doc: DocumentMeta): string => dirname(doc.relativePath)

  const renderSortIcon = (key: SortKey): JSX.Element => {
    if (key !== sortKey) return <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
    return sortDir === 'asc' ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-slate-50 dark:bg-gray-900">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col px-4 py-4">
        {/* Header */}
        <div className="flex shrink-0 items-center gap-3">
          <h1 className="text-lg font-semibold text-gray-900 dark:text-gray-100">All Files</h1>
          <button
            onClick={() => void openWorkspacePath()}
            title="Open workspace folder in File Explorer"
            className="group inline-flex min-w-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs text-gray-500 hover:bg-slate-200 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-100"
          >
            <FolderOpen className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span className="truncate font-mono">{listing?.workspaceDir ?? 'Loading…'}</span>
          </button>
          <button
            onClick={() => void chooseWorkspace()}
            title="Choose a different workspace folder"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-gray-300 px-2.5 text-xs font-medium text-gray-700 hover:bg-slate-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            <Folder className="h-3.5 w-3.5" />
            Change Folder
          </button>

          <div className="flex-1" />

          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documents…"
              className="h-8 w-52 rounded-md border border-gray-300 bg-white pl-7 pr-7 text-xs text-gray-700 outline-none placeholder:text-gray-400 focus:border-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                title="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            onClick={() => void refresh()}
            disabled={busy}
            title="Refresh document list"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-300 px-2.5 text-xs font-medium text-gray-700 hover:bg-slate-100 disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            onClick={() => setShowNew((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <FilePlus className="h-4 w-4" />
            New Document
          </button>
        </div>

        {error && (
          <div className="mt-3 shrink-0 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-400">
            {error}
          </div>
        )}

        {showNew && (
          <div className="mt-4 shrink-0 rounded-lg border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="flex items-end gap-3">
              <div className="flex-1 space-y-1">
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Document name</label>
                <input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleCreate()
                    if (e.key === 'Escape') setShowNew(false)
                  }}
                  placeholder="my-document.tex"
                  className="w-full rounded-md border border-gray-300 px-2 py-1.5 font-mono text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
                />
              </div>
              <label className="flex items-center gap-2 pb-2 text-sm text-gray-700 dark:text-gray-200">
                <input type="checkbox" checked={newThai} onChange={(e) => setNewThai(e.target.checked)} className="accent-blue-600" />
                Thai XeLaTeX template
              </label>
              <button
                onClick={() => void handleCreate()}
                disabled={busy}
                className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Create
              </button>
              <button
                onClick={() => setShowNew(false)}
                className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-slate-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="mt-4 min-h-0 flex-1 overflow-auto">
          {documents.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-20 text-gray-400">
              <FileText className="h-12 w-12" />
              <p className="text-sm">
                {query ? 'No documents match your search.' : 'No documents yet. Create your first .tex document to get started.'}
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left dark:border-gray-700">
                    <th className="px-4 py-2.5">
                      <button
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                      >
                        Document Name {renderSortIcon('name')}
                      </button>
                    </th>
                    <th className="px-4 py-2.5">
                      <button
                        onClick={() => toggleSort('birthtime')}
                        className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                      >
                        Created {renderSortIcon('birthtime')}
                      </button>
                    </th>
                    <th className="px-4 py-2.5">
                      <button
                        onClick={() => toggleSort('mtime')}
                        className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                      >
                        Last Modified {renderSortIcon('mtime')}
                      </button>
                    </th>
                    <th className="px-4 py-2.5 text-right">
                      <span className="text-xs font-semibold uppercase tracking-wide text-gray-400">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr
                      key={doc.path}
                      className="border-b border-gray-100 last:border-0 hover:bg-slate-100 dark:border-gray-700/60 dark:hover:bg-slate-800/60"
                    >
                      <td className="px-4 py-2.5">
                        {renaming === doc.path ? (
                          <input
                            autoFocus
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void handleRename(doc)
                              if (e.key === 'Escape') setRenaming(null)
                            }}
                            onBlur={() => void handleRename(doc)}
                            className="w-56 rounded-md border border-blue-400 px-2 py-1 font-mono text-xs outline-none dark:bg-gray-700"
                          />
                        ) : (
                          <div className="min-w-0">
                            <button
                              onClick={() => void handleOpen(doc)}
                              className="truncate font-medium text-blue-600 hover:underline dark:text-blue-400"
                              title={doc.path}
                            >
                              {doc.name}
                            </button>
                            {subDir(doc) && (
                              <div className="truncate text-xs text-gray-400" title={doc.relativePath}>
                                {doc.relativePath}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-gray-500 dark:text-gray-400">
                        {formatDateTime(doc.birthtime)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-gray-500 dark:text-gray-400">
                        {formatDateTime(doc.mtime)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <div className="flex justify-end gap-1">
                          <button
                            title="Duplicate"
                            onClick={() => void handleDuplicate(doc)}
                            className="rounded-md p-2 text-gray-400 hover:bg-slate-200 hover:text-blue-600 dark:hover:bg-gray-600 dark:hover:text-blue-400"
                          >
                            <Copy className="h-[18px] w-[18px]" />
                          </button>
                          <button
                            title="Rename"
                            onClick={() => {
                              setRenaming(doc.path)
                              setRenameValue(doc.name)
                            }}
                            className="rounded-md p-2 text-gray-400 hover:bg-slate-200 hover:text-blue-600 dark:hover:bg-gray-600 dark:hover:text-blue-400"
                          >
                            <Pencil className="h-[18px] w-[18px]" />
                          </button>
                          <button
                            title="Delete"
                            onClick={() => void handleDelete(doc)}
                            className="rounded-md p-2 text-gray-400 hover:bg-slate-200 hover:text-red-500 dark:hover:bg-gray-600 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-[18px] w-[18px]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
