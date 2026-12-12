import { EditorView } from '@codemirror/view'
import { redo, undo } from '@codemirror/commands'
import { findPackageInsertion, findTikzInsertion } from '../lib/preamble'

/**
 * A tiny imperative bridge so non-editor UI (toolbar, sidebar, log panel,
 * menu actions) can drive the currently active CodeMirror view without
 * threading refs through the whole component tree.
 */
class EditorController {
  private view: EditorView | null = null

  setView(view: EditorView | null): void {
    this.view = view
  }

  getView(): EditorView | null {
    return this.view
  }

  focus(): void {
    this.view?.focus()
  }

  /** Insert text at the cursor/replacing the selection, moving the cursor into the first `{}` if present. */
  insert(text: string): void {
    const view = this.view
    if (!view) return
    const from = view.state.selection.main.from
    const to = view.state.selection.main.to
    const braceIndex = text.indexOf('{}')
    if (braceIndex >= 0) {
      view.dispatch({
        changes: { from, to, insert: text },
        selection: { anchor: from + braceIndex + 1 }
      })
    } else {
      // For multi-line snippets, place the cursor on the first empty line.
      const mid = /\n([ \t]*)\n/.exec(text)
      if (mid) {
        const anchor = from + (mid.index ?? 0) + 1 + mid[1].length
        view.dispatch({ changes: { from, to, insert: text }, selection: { anchor } })
      } else {
        view.dispatch(view.state.replaceSelection(text))
      }
    }
    view.focus()
  }

  replaceAll(text: string): void {
    const view = this.view
    if (!view) return
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } })
    view.focus()
  }

  /**
   * Insert a snippet at the cursor, auto-injecting preamble setup before the
   * document body when it is missing (single atomic transaction, so undo works
   * correctly and the cursor position is preserved).
   */
  insertSnippetWithPreamble(
    snippet: string,
    preamble: { kind: 'package'; line: string } | { kind: 'tikz' },
    cursorOffset: number
  ): void {
    const view = this.view
    if (!view) return
    const doc = view.state.doc.toString()
    const from = view.state.selection.main.from
    const to = view.state.selection.main.to

    const changes: { from: number; to: number; insert: string }[] = []
    let preambleBeforeCursor = 0

    const insertion = preamble.kind === 'tikz' ? findTikzInsertion(doc) : findPackageInsertion(doc, preamble.line)
    if (insertion) {
      changes.push({ from: insertion.from, to: insertion.from, insert: insertion.insert })
      if (insertion.from <= from) preambleBeforeCursor = insertion.insert.length
    }

    changes.push({ from, to, insert: snippet })

    const anchor = from + preambleBeforeCursor + cursorOffset
    view.dispatch({ changes, selection: { anchor }, userEvent: 'input' })
    view.focus()
  }

  getContent(): string {
    return this.view?.state.doc.toString() ?? ''
  }

  getCursorLine(): number {
    const view = this.view
    if (!view) return 1
    return view.state.doc.lineAt(view.state.selection.main.head).number
  }

  scrollToLine(line: number): void {
    const view = this.view
    if (!view) return
    const clamped = Math.max(1, Math.min(line, view.state.doc.lines))
    const pos = view.state.doc.line(clamped).from
    view.dispatch({
      selection: { anchor: pos },
      effects: EditorView.scrollIntoView(pos, { y: 'center' })
    })
    view.focus()
  }

  undo(): void {
    if (this.view) undo(this.view)
  }

  redo(): void {
    if (this.view) redo(this.view)
  }
}

export const editorController = new EditorController()
