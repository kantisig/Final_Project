import { useEffect, useState } from 'react'
import { PanelLeft } from 'lucide-react'
import { useAppStore } from './store/useAppStore'
import { TopToolbar } from './components/TopToolbar'
import { Dashboard } from './components/Dashboard'
import { Sidebar } from './components/Sidebar'
import { EditorPane } from './components/EditorPane'
import { PdfViewerPane } from './components/PdfViewerPane'
import { LogPanel } from './components/LogPanel'
import { PrintModal } from './components/PrintModal'
import { SettingsModal } from './components/SettingsModal'
import { ResizeHandle } from './components/ResizeHandle'
import { Toast } from './components/Toast'
import { editorController } from './editor/editorController'
import {
  cleanAux,
  doCompile,
  goHome,
  insertThaiSetup,
  newFile,
  newThaiDoc,
  openProject,
  saveActive,
  toggleTheme
} from './lib/actions'
import type { MenuAction } from '@shared/types'

export default function App(): JSX.Element {
  const theme = useAppStore((s) => s.settings.theme)
  const view = useAppStore((s) => s.view)
  const sidebarOpen = useAppStore((s) => s.sidebarOpen)
  const toggleSidebar = useAppStore((s) => s.toggleSidebar)
  const logPanelOpen = useAppStore((s) => s.logPanelOpen)
  const setSettings = useAppStore((s) => s.setSettings)
  const setPrintModalOpen = useAppStore((s) => s.setPrintModalOpen)
  const setSettingsModalOpen = useAppStore((s) => s.setSettingsModalOpen)
  const workspaceDir = useAppStore((s) => s.settings.workspaceDir)

  const [sidebarWidth, setSidebarWidth] = useState(260)
  const [pdfWidth, setPdfWidth] = useState(560)

  // Apply light/dark theme to the document root (Tailwind `dark:` variants).
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  // Load persisted settings from the main process.
  useEffect(() => {
    window.api
      .getSettings()
      .then(setSettings)
      .catch(() => {})
  }, [setSettings])

  // Watch the workspace directory so external `.tex` files show up automatically.
  useEffect(() => {
    void window.api.watchWorkspace(workspaceDir)
    return () => {
      void window.api.stopWorkspaceWatch()
    }
  }, [workspaceDir])

  // When the workspace changes, refresh the File Explorer tree for the open project.
  useEffect(() => {
    const off = window.api.onWorkspaceChanged(() => {
      const st = useAppStore.getState()
      if (st.projectDir) {
        void window.api.readTree(st.projectDir).then((tree) => useAppStore.getState().setTree(tree))
      }
    })
    return off
  }, [])

  // Handle native application menu actions.
  useEffect(() => {
    const off = window.api.onMenuAction((action: MenuAction) => {
      switch (action) {
        case 'open-project':
          void openProject()
          break
        case 'new-file':
          void newFile()
          break
        case 'save':
          void saveActive()
          break
        case 'compile':
          void doCompile()
          break
        case 'print':
          if (useAppStore.getState().pdfPath) setPrintModalOpen(true)
          break
        case 'clean-aux':
          void cleanAux()
          break
        case 'settings':
          setSettingsModalOpen(true)
          break
        case 'toggle-sidebar':
          toggleSidebar()
          break
        case 'toggle-log':
          useAppStore.getState().toggleLogPanel()
          break
        case 'undo':
          editorController.undo()
          break
        case 'redo':
          editorController.redo()
          break
        case 'zoom-in':
        case 'zoom-out':
        case 'fit-width':
          useAppStore.getState().requestPdfCommand(action)
          break
        case 'new-thai-doc':
          void newThaiDoc()
          break
        case 'insert-thai-setup':
          void insertThaiSetup()
          break
        case 'toggle-theme':
          toggleTheme()
          break
        case 'home':
          void goHome()
          break
      }
    })
    return off
  }, [setPrintModalOpen, setSettingsModalOpen, toggleSidebar])

  return (
    <div className="relative flex h-screen flex-col bg-white text-gray-900 dark:bg-gray-900 dark:text-gray-100">
      <TopToolbar />
      {view === 'dashboard' ? (
        <Dashboard />
      ) : (
        <div className="flex min-h-0 flex-1">
          {sidebarOpen && (
            <>
              <div
                style={{ width: sidebarWidth }}
                className="flex shrink-0 flex-col border-r border-gray-200 dark:border-gray-700"
              >
                <Sidebar />
              </div>
              <ResizeHandle onDrag={(dx) => setSidebarWidth((w) => Math.max(160, Math.min(520, w + dx)))} />
            </>
          )}

          <div className="flex min-w-0 flex-1 flex-col">
            <EditorPane />
            {logPanelOpen && <LogPanel />}
          </div>

          <ResizeHandle onDrag={(dx) => setPdfWidth((w) => Math.max(300, Math.min(1000, w - dx)))} />
          <div style={{ width: pdfWidth }} className="flex shrink-0 flex-col border-l border-gray-200 dark:border-gray-700">
            <PdfViewerPane />
          </div>
        </div>
      )}

      {view === 'editor' && !sidebarOpen && (
        <button
          onClick={toggleSidebar}
          title="Show sidebar (Ctrl+B)"
          className="absolute left-2 top-14 z-10 rounded-md border border-gray-200 bg-white p-1.5 text-gray-500 shadow hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400"
        >
          <PanelLeft className="h-4 w-4" />
        </button>
      )}

      <PrintModal />
      <SettingsModal />
      <Toast />
    </div>
  )
}
