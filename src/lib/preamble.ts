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

// ---------------------------------------------------------------------------
// TikZ-specific preamble handling (must be placed before polyglossia's Thai
// line-breaking and carry a per-picture line-break guard).
// ---------------------------------------------------------------------------

export const TIKZ_SETUP_BLOCK = `\\usepackage{tikz}\n\\usetikzlibrary{arrows.meta,calc,positioning}\n\\tikzset{every picture/.style={execute at begin picture={\\XeTeXlinebreaklocale ""}}}`

export const TIKZ_GUARD_LINE = `\\tikzset{every picture/.style={execute at begin picture={\\XeTeXlinebreaklocale ""}}}`

const HAS_TIKZ = /\\usepackage\s*(?:\[[^\]]*\])?\s*\{tikz\}/

function endOfLine(content: string, from: number): number {
  const idx = content.indexOf('\n', from)
  return idx === -1 ? content.length : idx + 1
}

/**
 * Resolve the TikZ preamble insertion.
 * - No `\usepackage{tikz}` → insert the full setup right after
 *   `\usepackage{fontspec}` (or after `\documentclass` when fontspec is absent).
 * - `\usepackage{tikz}` present but the Thai line-break guard missing → insert
 *   the guard line right after `\usepackage{tikz}`.
 * Returns null when nothing needs to be inserted.
 */
export function findTikzInsertion(content: string): PreambleInsertion | null {
  const tikzMatch = HAS_TIKZ.exec(content)
  const hasGuard = /execute at begin picture/.test(content) && /\\XeTeXlinebreaklocale\s*""/.test(content)

  if (!tikzMatch) {
    const fontspec = /\\usepackage\s*(?:\[[^\]]*\])?\s*\{fontspec\}/.exec(content)
    if (fontspec && fontspec.index !== undefined) {
      return { from: endOfLine(content, fontspec.index), insert: `${TIKZ_SETUP_BLOCK}\n` }
    }
    const cls = /\\documentclass[^\n]*/.exec(content)
    if (cls && cls.index !== undefined) {
      return { from: cls.index + cls[0].length, insert: `\n${TIKZ_SETUP_BLOCK}` }
    }
    return { from: 0, insert: `${TIKZ_SETUP_BLOCK}\n` }
  }

  if (!hasGuard) {
    return { from: endOfLine(content, tikzMatch.index), insert: `${TIKZ_GUARD_LINE}\n` }
  }

  return null
}
