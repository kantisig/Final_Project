import { useCallback, useEffect, useState } from 'react'
import { FilePlus, FileText, Pencil, RefreshCw, Trash2 } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import type { DocumentMeta, WorkspaceListing } from '@shared/types'
import { openDocument } from '../lib/actions'
import { dirname, formatDateTime } from '../lib/utils'
import { THAI_TEMPLATE } from '../templates/thaiTemplate'

const BASIC_TEMPLATE = `\\documentclass[12pt,a4paper]{article}

\\begin{document}

\\end{document}
`

export function Dashboard(): JSX.Element {
  const workspaceDirSetting = useAppStore((s) => s.settings.workspaceDir)

  const [listing, setListing] = useState<WorkspaceListing | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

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

  const documents = listing?.documents ?? []
  const subDir = (doc: DocumentMeta): string => dirname(doc.relativePath)

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-gray-50 dark:bg-gray-900">
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-gray-200 px-4 dark:border-gray-700">
        <h1 className="text-base font-semibold text-gray-900 dark:text-gray-100">All Files</h1>
        <span className="truncate text-xs text-gray-400" title={listing?.workspaceDir}>
          {listing?.workspaceDir ?? 'Loading…'}
        </span>
        <div className="flex-1" />
        <button
          onClick={() => void refresh()}
          disabled={busy}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-300 px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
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
        <div className="mx-4 mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}

      {showNew && (
        <div className="mx-4 mt-4 rounded-lg border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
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
              className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto p-4">
        {documents.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-gray-400">
            <FileText className="h-12 w-12" />
            <p className="text-sm">No documents yet. Create your first .tex document to get started.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-400 dark:border-gray-700">
                  <th className="px-4 py-2.5 font-medium">Document Name</th>
                  <th className="px-4 py-2.5 font-medium">Created</th>
                  <th className="px-4 py-2.5 font-medium">Last Modified</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr
                    key={doc.path}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50 dark:border-gray-700/60 dark:hover:bg-gray-700/40"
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
                          title="Rename"
                          onClick={() => {
                            setRenaming(doc.path)
                            setRenameValue(doc.name)
                          }}
                          className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-gray-700"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          title="Delete"
                          onClick={() => void handleDelete(doc)}
                          className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-red-500 dark:hover:bg-gray-700"
                        >
                          <Trash2 className="h-4 w-4" />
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
  )
}
