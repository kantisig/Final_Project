import { app } from 'electron'
import fs from 'fs'
import path from 'path'
import type { AppSettings } from '@shared/types'

const DEFAULT_SETTINGS: AppSettings = {
  binaries: { xelatex: '', lualatex: '', latexmk: '' },
  defaultEngine: 'xelatex',
  fontSize: 14,
  theme: 'light',
  workspaceDir: ''
}

function settingsPath(): string {
  return path.join(app.getPath('userData'), 'settings.json')
}

export function loadSettings(): AppSettings {
  try {
    const raw = fs.readFileSync(settingsPath(), 'utf8')
    const parsed = JSON.parse(raw) as Partial<AppSettings>
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      binaries: { ...DEFAULT_SETTINGS.binaries, ...(parsed.binaries ?? {}) }
    }
  } catch {
    return { ...DEFAULT_SETTINGS, binaries: { ...DEFAULT_SETTINGS.binaries } }
  }
}

export function saveSettings(settings: AppSettings): AppSettings {
  const merged: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...settings,
    binaries: { ...DEFAULT_SETTINGS.binaries, ...(settings.binaries ?? {}) }
  }
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true })
  fs.writeFileSync(settingsPath(), JSON.stringify(merged, null, 2), 'utf8')
  return merged
}
