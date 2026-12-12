import { useEffect, useState } from 'react'
import { Check, FolderOpen, Loader2, X } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import type { Engine, ThemeName } from '@shared/types'

interface TestState {
  running: boolean
  result?: { ok: boolean; message: string; version?: string }
}

export function SettingsModal(): JSX.Element | null {
  const open = useAppStore((s) => s.settingsModalOpen)
  const setOpen = useAppStore((s) => s.setSettingsModalOpen)
  const settings = useAppStore((s) => s.settings)
  const setBinaries = useAppStore((s) => s.setBinaries)
  const setEngine = useAppStore((s) => s.setEngine)
  const setFontSize = useAppStore((s) => s.setFontSize)
  const setTheme = useAppStore((s) => s.setTheme)
  const setWorkspaceDir = useAppStore((s) => s.setWorkspaceDir)

  const [xelatex, setXelatex] = useState('')
  const [lualatex, setLualatex] = useState('')
  const [latexmk, setLatexmk] = useState('')
  const [engine, setEngineLocal] = useState<Engine>('xelatex')
  const [fontSize, setFontSizeLocal] = useState(14)
  const [theme, setThemeLocal] = useState<ThemeName>('light')
  const [workspaceDir, setWorkspaceDirLocal] = useState('')
  const [defaultWorkspaceDir, setDefaultWorkspaceDir] = useState('')
  const [tests, setTests] = useState<Record<string, TestState>>({})

  useEffect(() => {
    if (open) {
      setXelatex(settings.binaries.xelatex)
      setLualatex(settings.binaries.lualatex)
      setLatexmk(settings.binaries.latexmk)
      setEngineLocal(settings.defaultEngine)
      setFontSizeLocal(settings.fontSize)
      setThemeLocal(settings.theme)
      setWorkspaceDirLocal(settings.workspaceDir)
      setTests({})
      window.api
        .getDefaultWorkspaceDir()
        .then(setDefaultWorkspaceDir)
        .catch(() => setDefaultWorkspaceDir(''))
    }
  }, [open, settings])

  if (!open) return null

  const runTest = async (key: string, binary: string): Promise<void> => {
    setTests((t) => ({ ...t, [key]: { running: true } }))
    const result = await window.api.testCompiler(binary)
    setTests((t) => ({ ...t, [key]: { running: false, result } }))
  }

  const save = (): void => {
    setBinaries({ xelatex: xelatex.trim(), lualatex: lualatex.trim(), latexmk: latexmk.trim() })
    setEngine(engine)
    setFontSize(Math.max(8, Math.min(32, Math.round(fontSize) || 14)))
    setTheme(theme)
    setWorkspaceDir(workspaceDir.trim())
    setOpen(false)
  }

  const chooseWorkspace = async (): Promise<void> => {
    const dir = await window.api.chooseWorkspaceDir()
    if (dir) setWorkspaceDirLocal(dir)
  }

  const field = (
    label: string,
    value: string,
    setValue: (v: string) => void,
    placeholder: string,
    testKey: string
  ): JSX.Element => {
    const t = tests[testKey]
    return (
      <div className="space-y-1">
        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">{label}</label>
        <div className="flex gap-2">
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            className="min-w-0 flex-1 rounded-md border border-gray-300 px-2 py-1.5 font-mono text-xs outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
          />
          <button
            onClick={() => void runTest(testKey, value.trim() || testKey)}
            disabled={t?.running}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-gray-300 px-2 py-1.5 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            {t?.running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Test
          </button>
        </div>
        {t?.result && (
          <p className={`text-xs ${t.result.ok ? 'text-green-600 dark:text-green-400' : 'text-red-500'}`}>
            {t.result.message}
            {t.result.version ? ` — ${t.result.version}` : ''}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40" onClick={() => setOpen(false)}>
      <div className="w-[520px] rounded-lg bg-white shadow-xl dark:bg-gray-800" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Settings</h2>
          <button onClick={() => setOpen(false)} className="rounded p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-4 py-4">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Compiler binaries</h3>
            <div className="space-y-3">
              {field('XeLaTeX', xelatex, setXelatex, 'xelatex (from system PATH)', 'xelatex')}
              {field('LuaLaTeX', lualatex, setLualatex, 'lualatex (from system PATH)', 'lualatex')}
              {field('latexmk', latexmk, setLatexmk, 'latexmk (from system PATH)', 'latexmk')}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Workspace</h3>
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Workspace directory</label>
              <div className="flex gap-2">
                <input
                  value={workspaceDir}
                  onChange={(e) => setWorkspaceDirLocal(e.target.value)}
                  placeholder={defaultWorkspaceDir || 'Documents\\LaTeX-Workspace'}
                  className="min-w-0 flex-1 rounded-md border border-gray-300 px-2 py-1.5 font-mono text-xs outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
                />
                <button
                  onClick={() => void chooseWorkspace()}
                  title="Choose a folder"
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-gray-300 px-2 py-1.5 text-xs text-gray-600 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Browse…
                </button>
                <button
                  onClick={() => setWorkspaceDirLocal('')}
                  title="Use the default location"
                  className="shrink-0 rounded-md border border-gray-300 px-2 py-1.5 text-xs text-gray-600 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
                >
                  Default
                </button>
              </div>
              <p className="text-xs text-gray-400">
                Leave empty to use the default <code className="font-mono">{defaultWorkspaceDir || 'Documents/LaTeX-Workspace'}</code>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Default engine</label>
              <select
                value={engine}
                onChange={(e) => setEngineLocal(e.target.value as Engine)}
                className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
              >
                <option value="xelatex">XeLaTeX</option>
                <option value="lualatex">LuaLaTeX</option>
                <option value="latexmk">latexmk</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Editor font size</label>
              <input
                type="number"
                min={8}
                max={32}
                value={fontSize}
                onChange={(e) => setFontSizeLocal(Number(e.target.value))}
                className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Theme</label>
              <select
                value={theme}
                onChange={(e) => setThemeLocal(e.target.value as ThemeName)}
                className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>
          </div>

          <p className="text-xs text-gray-400">
            Leave a binary path empty to use the default from your system PATH. You may need the full path if TeX Live /
            MiKTeX is not on your PATH (e.g. <code className="font-mono">C:\texlive\2024\bin\windows\xelatex.exe</code>).
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 px-4 py-3 dark:border-gray-700">
          <button
            onClick={() => setOpen(false)}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            Cancel
          </button>
          <button
            onClick={save}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}
