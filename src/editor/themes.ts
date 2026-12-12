import { EditorView } from '@codemirror/view'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'
import type { Extension } from '@codemirror/state'

function baseEditorTheme(background: string, foreground: string, fontSize: number): Extension {
  return EditorView.theme(
    {
      '&': {
        backgroundColor: background,
        color: foreground,
        height: '100%',
        fontSize: `${fontSize}px`
      },
      '&.cm-focused': { outline: 'none' },
      '.cm-scroller': {
        fontFamily: '"Cascadia Code", Consolas, Menlo, ui-monospace, monospace',
        lineHeight: '1.6'
      },
      '.cm-content': { caretColor: foreground, padding: '8px 0' },
      '.cm-line': { padding: '0 8px' },
      '.cm-gutters': {
        backgroundColor: 'transparent',
        color: '#9ca3af',
        border: 'none',
        borderRight: '1px solid rgba(148, 163, 184, 0.25)'
      },
      '.cm-activeLine': { backgroundColor: 'transparent' },
      '.cm-cursor': { borderLeftWidth: '2px' },
      '.cm-selectionBackground': {},
      '.cm-panels': {},
      '.cm-panel.cm-search': { padding: '4px 8px' },
      '.cm-tooltip': {},
      '.cm-tooltip-autocomplete': {}
    },
    { dark: background !== '#ffffff' }
  )
}

const lightHighlight = HighlightStyle.define([
  { tag: t.comment, color: '#6b7280', fontStyle: 'italic' },
  { tag: t.keyword, color: '#7c3aed', fontWeight: '600' },
  { tag: t.macroName, color: '#1d4ed8' },
  { tag: t.special(t.punctuation), color: '#0d9488' },
  { tag: t.number, color: '#b45309' },
  { tag: t.bracket, color: '#64748b' },
  { tag: t.labelName, color: '#0e7490' },
  { tag: t.string, color: '#15803d' },
  { tag: t.escape, color: '#9333ea' },
  { tag: t.invalid, color: '#dc2626' }
])

const darkHighlight = HighlightStyle.define([
  { tag: t.comment, color: '#6b7280', fontStyle: 'italic' },
  { tag: t.keyword, color: '#c4b5fd', fontWeight: '600' },
  { tag: t.macroName, color: '#60a5fa' },
  { tag: t.special(t.punctuation), color: '#2dd4bf' },
  { tag: t.number, color: '#fbbf24' },
  { tag: t.bracket, color: '#94a3b8' },
  { tag: t.labelName, color: '#22d3ee' },
  { tag: t.string, color: '#4ade80' },
  { tag: t.escape, color: '#d8b4fe' },
  { tag: t.invalid, color: '#f87171' }
])

/** Custom Light theme: crisp black text (#111827), royal blue commands (#1D4ED8). */
export function lightTheme(fontSize: number): Extension[] {
  return [
    baseEditorTheme('#ffffff', '#111827', fontSize),
    EditorView.theme({
      '.cm-activeLine': { backgroundColor: '#f3f4f6' },
      '.cm-activeLineGutter': { backgroundColor: '#eef2ff', color: '#1d4ed8' },
      '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { backgroundColor: '#bfdbfe' },
      '.cm-cursor': { borderLeftColor: '#111827' },
      '.cm-matchingBracket': { backgroundColor: '#dbeafe', outline: '1px solid #93c5fd' },
      '.cm-searchMatch': { backgroundColor: '#fde68a' },
      '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: '#f59e0b' },
      '.cm-panels': { backgroundColor: '#f9fafb', color: '#111827', borderBottom: '1px solid #e5e7eb' },
      '.cm-tooltip': { backgroundColor: '#ffffff', border: '1px solid #e5e7eb', color: '#111827' },
      '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: '#eff6ff', color: '#1d4ed8' }
    }),
    syntaxHighlighting(lightHighlight)
  ]
}

/** Custom Dark theme: deep charcoal (#1E1E1E), soft white text (#E5E7EB), sky blue commands (#60A5FA). */
export function darkTheme(fontSize: number): Extension[] {
  return [
    baseEditorTheme('#1e1e1e', '#e5e7eb', fontSize),
    EditorView.theme({
      '.cm-activeLine': { backgroundColor: '#2a2a2a' },
      '.cm-activeLineGutter': { backgroundColor: '#2a2a2a', color: '#60a5fa' },
      '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { backgroundColor: '#264f78' },
      '.cm-cursor': { borderLeftColor: '#e5e7eb' },
      '.cm-matchingBracket': { backgroundColor: '#3b3f46', outline: '1px solid #60a5fa' },
      '.cm-searchMatch': { backgroundColor: '#615028' },
      '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: '#b45309' },
      '.cm-panels': { backgroundColor: '#252526', color: '#e5e7eb', borderBottom: '1px solid #3f3f46' },
      '.cm-tooltip': { backgroundColor: '#252526', border: '1px solid #3f3f46', color: '#e5e7eb' },
      '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: '#264f78', color: '#e5e7eb' }
    }),
    syntaxHighlighting(darkHighlight)
  ]
}

export function themeExtensions(theme: 'light' | 'dark', fontSize: number): Extension[] {
  return theme === 'dark' ? darkTheme(fontSize) : lightTheme(fontSize)
}
