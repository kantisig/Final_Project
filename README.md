# LaTeX Studio

An **offline-first desktop LaTeX editor** that combines the modern UX of Overleaf with the local speed of TeXworks. Built with Electron, React, TypeScript, CodeMirror 6, PDF.js and `pdf-lib`.

## Features

- **Home / All Files dashboard** — a landing screen that scans a configurable workspace directory and lists every `.tex` document with its created/modified dates. Create (optionally with the Thai template), open-and-compile, rename, and delete documents (including their `.build/` artifacts).
- **Modern, resizable split UI** — collapsible file/outline sidebar, multi-tab editor, live PDF preview, bottom diagnostics panel, light/dark themes.
- **CodeMirror 6 editor** — custom LaTeX syntax highlighting, line numbers, bracket matching, search & replace, undo/redo, auto-close `\begin{…}` environments, LaTeX auto-completion, and drag-and-drop image insertion into `\includegraphics{}`.
- **First-class Thai support** — bundled TH Sarabun fonts, one-click **Insert Thai Setup** (`fontspec` + `polyglossia`), and a ready-to-compile Thai template.
- **Clean build management** — compiles into a hidden `.build/` directory, parses errors/warnings with file + line, and one-click aux cleanup. The active `.tex` file is compiled by default (a pinned Main File is only used when editing a sub-file).
- **PDF viewer** — PDF.js canvas rendering, zoom / fit-width, page tracking, and no-flicker reloads.
- **SyncTeX** — double-click the PDF to jump to source; Ctrl+Click in the editor (or the **Sync** button) to jump to the PDF.
- **Selective page printing & export** — print or export any subset of pages (`1-3, 5, 8-10`) via `pdf-lib`.

## Requirements

- **Node.js 18+** and npm.
- A local TeX distribution with `xelatex` (recommended) or `lualatex`/`latexmk`:
  - [TeX Live](https://tug.org/texlive/) or [MiKTeX](https://miktex.org/).
  - Ensure `xelatex` is on your `PATH`, or configure a custom binary path in **Settings → Compiler binaries**.
- Optional: the `synctex` CLI (ships with TeX Live/MiKTeX) for forward/backward search.

## Fonts

Thai fonts are already bundled in [`assets/fonts/`](assets/fonts/):

- `THSarabunNew.ttf`
- `THSarabunNew Bold.ttf`
- `THSarabunNew Italic.ttf`
- `THSarabunNew BoldItalic.ttf`

To swap in different fonts, just drop `.ttf` files into `assets/fonts/` and update the `\setmainfont{…}` block in the Thai template (`src/templates/thaiTemplate.ts`) to match the new file names.

## Getting started

```bash
npm install
npm run dev
```

`npm run dev` starts Vite + Electron with hot module reload. Open a project folder (a directory containing `.tex` files) via **Open** or `Ctrl+O`.

### Other scripts

```bash
npm run typecheck     # type-check main, preload, and renderer
npm run build         # build production bundles into out/
npm run preview       # run the built app
npm run dist          # package an installer (uses electron-builder)
```

## Usage notes

| Action | Shortcut / where |
| --- | --- |
| Compile | `Ctrl+Enter` or the **Compile** button |
| Save | `Ctrl+S` |
| Open project | `Ctrl+O` |
| Toggle sidebar | `Ctrl+B` |
| Toggle log panel | `Ctrl+J` |
| Print / export | `Ctrl+P` |
| Search in editor | `Ctrl+F` |
| Forward SyncTeX | Ctrl+Click in editor, or **Sync** button |
| Backward SyncTeX | Double-click in the PDF viewer |

The **Main File** is marked with a star (★) in the file explorer. Compilation always builds the main file even when you are editing an included child file such as `chapter1.tex`.

## Project structure

```text
├── electron/             # Electron main process
│   ├── main.ts           #   window, menu, app:// protocol, IPC wiring
│   ├── preload.ts        #   typed contextBridge API (window.api)
│   └── services/         #   compiler, filesystem, pdfService, synctex, settings
├── src/                  # React renderer
│   ├── components/       #   toolbar, sidebar, editor, PDF viewer, modals…
│   ├── editor/           #   CodeMirror language, themes, completion, controller
│   ├── store/            #   Zustand state
│   ├── templates/        #   Thai XeLaTeX boilerplate
│   └── lib/              #   actions + path helpers
├── shared/               # Types + IPC channel names shared across processes
└── assets/fonts/         # Bundled Thai .ttf fonts
```

## Security

The renderer runs with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`. All privileged operations (filesystem, compilation, PDF printing) go through a strictly-typed `window.api` bridge defined in `electron/preload.ts`, and IPC handlers validate inputs in the main process. A Content-Security-Policy is applied in `src/index.html`.

## Troubleshooting

- **"Failed to spawn xelatex"** — install TeX Live/MiKTeX, or set a custom binary path in **Settings** and use **Test**.
- **Thai text doesn't render** — make sure you compile with **XeLaTeX** (or LuaLaTeX) and that the fonts exist in your project's `assets/fonts/`.
- **SyncTeX does nothing** — install the `synctex` CLI; the app degrades gracefully if it is missing.
