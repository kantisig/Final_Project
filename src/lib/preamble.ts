// Helpers for injecting `\usepackage{...}` lines into a LaTeX preamble.

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export interface PreambleInsertion {
  from: number
  insert: string
}

/**
 * Determine where `packageLine` (e.g. `\usepackage{amsmath}`) should be
 * inserted so it lands just before `\begin{document}`. Returns `null` when the
 * package is already present in the document.
 */
export function findPackageInsertion(content: string, packageLine: string): PreambleInsertion | null {
  const nameMatch = packageLine.match(/\\usepackage\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}/)
  const name = nameMatch?.[1]
  if (name) {
    const re = new RegExp(`\\\\usepackage\\s*(?:\\[[^\\]]*\\])?\\s*\\{${escapeRegExp(name)}\\}`)
    if (re.test(content)) return null
  }

  const begin = /\\begin\s*\{\s*document\s*\}/.exec(content)
  if (begin && begin.index !== undefined) {
    const at = begin.index
    const needLeadingNewline = at > 0 && content[at - 1] !== '\n'
    return { from: at, insert: `${needLeadingNewline ? '\n' : ''}${packageLine}\n` }
  }

  const cls = /\\documentclass[^\n]*/.exec(content)
  if (cls && cls.index !== undefined) {
    return { from: cls.index + cls[0].length, insert: `\n${packageLine}` }
  }

  return { from: 0, insert: `${packageLine}\n` }
}
