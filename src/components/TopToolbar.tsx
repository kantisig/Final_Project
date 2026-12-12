import { useState } from 'react'
import {
  ArrowLeft,
  ChevronDown,
  FolderOpen,
  Home,
  Languages,
  Link2,
  Loader2,
  Moon,
  Play,
  Settings,
  Sigma,
  Sun,
  Table2,
  Trash2
} from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { editorController } from '../editor/editorController'
import type { Engine } from '@shared/types'
import { basename } from '../lib/utils'
import { cleanAux, doCompile, forwardSyncActive, goHome, insertThaiSetup, openProject, toggleTheme } from '../lib/actions'
import { MatrixBuilder } from './MatrixBuilder'
import { TikzMenu } from './TikzMenu'

const GREEK = [
  'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta', 'iota', 'kappa',
  'lambda', 'mu', 'nu', 'xi', 'pi', 'rho', 'sigma', 'tau', 'upsilon', 'phi', 'chi', 'psi',
  'omega', 'Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Phi', 'Psi', 'Omega'
]

const ENGINES: { value: Engine; label: string }[] = [
  { value: 'xelatex', label: 'XeLaTeX' },
  { value: 'lualatex', label: 'LuaLaTeX' },
  { value: 'latexmk', label: 'latexmk' }
]

function ToolbarButton({
  title,
  onClick,
  disabled,
  children
}: {
  title: string
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}): JSX.Element {
  return (
    <button
      title={title}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-gray-700 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-40 dark:text-gray-200 dark:hover:bg-gray-700"
    >
      {children}
    </button>
  )
}

export function TopToolbar(): JSX.Element {
  const compiling = useAppStore((s) => s.compiling)
  const theme = useAppStore((s) => s.settings.theme)
  const engine = useAppStore((s) => s.settings.defaultEngine)
  const setEngine = useAppStore((s) => s.setEngine)
  const view = useAppStore((s) => s.view)
  const activeFile = useAppStore((s) => s.activeFile)
  const showEditor = useAppStore((s) => s.showEditor)
  const [greekOpen, setGreekOpen] = useState(false)

  // The exact file that will be compiled next (active file, unless it's a
  // sub-file and a main file is pinned).
  const targetName = useAppStore((s) => {
    if (!s.activeFile) return null
    const content = s.contents[s.activeFile] ?? ''
    const target = !/\\documentclass/.test(content) && s.mainFile ? s.mainFile : s.activeFile
    return basename(target)
  })

  const insert = (text: string): void => editorController.insert(text)
  const isDashboard = view === 'dashboard'

  return (
    <div className="flex h-11 shrink-0 items-center gap-1 border-b border-gray-200 bg-gray-100 px-2 dark:border-gray-700 dark:bg-gray-800">
      <span className="mr-1 select-none px-2 text-sm font-bold text-blue-600 dark:text-blue-400">LaTeX Studio</span>

      {isDashboard ? (
        activeFile && (
          <ToolbarButton title="Return to the open document" onClick={showEditor}>
            <ArrowLeft className="h-4 w-4" />
            Back to Editor
          </ToolbarButton>
        )
      ) : (
        <ToolbarButton title="Home / All Files" onClick={() => void goHome()}>
          <Home className="h-4 w-4" />
          Home
        </ToolbarButton>
      )}

      <ToolbarButton title="Open Project Folder" onClick={() => void openProject()}>
        <FolderOpen className="h-4 w-4" />
        Open
      </ToolbarButton>

      {!isDashboard && (
        <>
          <div className="mx-1 h-5 w-px bg-gray-300 dark:bg-gray-600" />

          <button
            onClick={() => void doCompile()}
            disabled={compiling || !activeFile}
            title="Compile (Ctrl+Enter)"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {compiling ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {compiling ? 'Compiling…' : 'Compile'}
          </button>

          <select
            value={engine}
            onChange={(e) => setEngine(e.target.value as Engine)}
            title="Compiler engine"
            className="h-8 rounded-md border border-gray-300 bg-white px-1.5 text-xs text-gray-700 outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
          >
            {ENGINES.map((e) => (
              <option key={e.value} value={e.value}>
                {e.label}
              </option>
            ))}
          </select>

          {targetName && (
            <span
              title={`Compilation target: ${targetName}`}
              className="inline-flex h-6 shrink-0 items-center rounded-full bg-blue-100 px-2.5 text-xs font-medium text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
            >
              Target: {targetName}
            </span>
          )}

          <div className="mx-1 h-5 w-px bg-gray-300 dark:bg-gray-600" />

          {/* Math & formatting quick toolbar */}
          <ToolbarButton title="Fraction" onClick={() => insert('\\frac{}{}')}>
            <span className="text-sm leading-none">frac</span>
          </ToolbarButton>
          <ToolbarButton title="Square root" onClick={() => insert('\\sqrt{}')}>
            <span className="text-sm leading-none">√</span>
          </ToolbarButton>
          <ToolbarButton title="Equation environment" onClick={() => insert('\\begin{equation}\n\t\n\\end{equation}')}>
            <Sigma className="h-4 w-4" />
          </ToolbarButton>
          <MatrixBuilder />
          <ToolbarButton title="Table environment" onClick={() => insert('\\begin{table}[h]\n\t\\centering\n\t\\begin{tabular}{lcr}\n\t\t\n\t\\end{tabular}\n\t\\caption{}\n\\end{table}')}>
            <Table2 className="h-4 w-4" />
          </ToolbarButton>

          <div className="relative">
            <ToolbarButton title="Greek letters" onClick={() => setGreekOpen((v) => !v)}>
              <span className="text-sm leading-none">α…ω</span>
              <ChevronDown className="h-3 w-3" />
            </ToolbarButton>
            {greekOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setGreekOpen(false)} />
                <div className="absolute left-0 top-9 z-20 grid max-h-72 w-56 grid-cols-4 gap-0.5 overflow-y-auto rounded-md border border-gray-200 bg-white p-2 shadow-lg dark:border-gray-600 dark:bg-gray-800">
                  {GREEK.map((g) => (
                    <button
                      key={g}
                      onClick={() => {
                        insert(`\\${g} `)
                        setGreekOpen(false)
                      }}
                      className="rounded px-1.5 py-1 text-center text-xs text-gray-700 hover:bg-blue-50 hover:text-blue-700 dark:text-gray-200 dark:hover:bg-gray-700"
                    >
                      \{g}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <TikzMenu />

          <div className="mx-1 h-5 w-px bg-gray-300 dark:bg-gray-600" />

          <ToolbarButton title="Insert Thai setup (fontspec + polyglossia)" onClick={() => void insertThaiSetup()}>
            <Languages className="h-4 w-4" />
            Thai Setup
          </ToolbarButton>
          <ToolbarButton title="SyncTeX: jump PDF to cursor (forward search)" onClick={() => void forwardSyncActive()}>
            <Link2 className="h-4 w-4" />
            Sync
          </ToolbarButton>
          <ToolbarButton title="Clean auxiliary files (.build/)" onClick={() => void cleanAux()}>
            <Trash2 className="h-4 w-4" />
            Clean
          </ToolbarButton>
        </>
      )}

      <div className="flex-1 overflow-hidden px-2">
        {compiling && (
          <span className="truncate text-xs text-gray-500 dark:text-gray-400">
            Compiling (installing missing packages if needed)…
          </span>
        )}
      </div>

      <ToolbarButton title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme}>
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </ToolbarButton>
      <ToolbarButton title="Settings" onClick={() => useAppStore.getState().setSettingsModalOpen(true)}>
        <Settings className="h-4 w-4" />
      </ToolbarButton>
    </div>
  )
}
