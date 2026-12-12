// Small cross-platform path helpers for the renderer (which has no access to
// Node's `path` module).

export function pathSep(p: string): string {
  return p.includes('\\') ? '\\' : '/'
}

export function joinPath(...parts: string[]): string {
  const nonEmpty = parts.filter((p) => p && p.length > 0)
  if (nonEmpty.length === 0) return ''
  const sep = pathSep(nonEmpty[0])
  return nonEmpty
    .map((p, i) => (i === 0 ? p.replace(/[\\/]+$/, '') : p.replace(/^[\\/]+/, '').replace(/[\\/]+$/, '')))
    .filter((p) => p.length > 0)
    .join(sep)
}

export function basename(p: string): string {
  const sep = pathSep(p)
  const idx = p.lastIndexOf(sep)
  return idx >= 0 ? p.slice(idx + 1) : p
}

export function dirname(p: string): string {
  const sep = pathSep(p)
  const idx = p.lastIndexOf(sep)
  return idx >= 0 ? p.slice(0, idx) : ''
}

export function extname(p: string): string {
  const b = basename(p)
  const idx = b.lastIndexOf('.')
  return idx > 0 ? b.slice(idx).toLowerCase() : ''
}

export function isTexFile(p: string): boolean {
  return extname(p) === '.tex'
}

export function isImageFile(name: string): boolean {
  return /\.(png|jpe?g|gif|svg|bmp|webp)$/i.test(name)
}

export function isPdfFile(name: string): boolean {
  return /\.pdf$/i.test(name)
}

/** Resolve a path that may be relative to the project directory. */
export function resolveToAbs(file: string, projectDir?: string): string {
  if (!file) return ''
  const cleaned = file.replace(/^\(/, '').replace(/^\.\/+/, '').replace(/^\.\\(?=[^\\])/, '')
  if (/^[a-zA-Z]:[\\/]/.test(cleaned) || cleaned.startsWith('/') || cleaned.startsWith('\\\\')) {
    return cleaned
  }
  return projectDir ? joinPath(projectDir, cleaned) : cleaned
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms} ms`
  return `${(ms / 1000).toFixed(2)} s`
}

export function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}
