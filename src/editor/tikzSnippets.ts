// Ready-to-compile TikZ diagram snippets. Each is a self-contained
// `tikzpicture` (wrapped in `center`) using only standard TikZ syntax so it
// compiles as soon as `\usepackage{tikz}` is present.

export interface TikzSnippet {
  id: string
  label: string
  description: string
  code: string
}

export const TIKZ_SNIPPETS: TikzSnippet[] = [
  {
    id: 'numberline',
    label: 'เส้นจำนวน (Number Line)',
    description: 'Horizontal axis, tick marks, interval circles',
    code: String.raw`\begin{center}
\begin{tikzpicture}
  % แกนจำนวน (number line) จาก -5 ถึง 5
  \draw[->] (-5.5,0) -- (5.5,0);
  \foreach \x in {-5,-4,-3,-2,-1,0,1,2,3,4,5} {
    \draw (\x,0.15) -- (\x,-0.15) node[below] {\x};
  }
  % ช่วง (-2, 3] : วงกลมเปิดที่ -2, วงกลมทึบที่ 3
  \draw[blue, very thick] (-2,0) -- (3,0);
  \filldraw[fill=white, draw=blue, very thick] (-2,0) circle (2.5pt);
  \filldraw[fill=blue, draw=blue, very thick] (3,0) circle (2.5pt);
\end{tikzpicture}
\end{center}`
  },
  {
    id: 'parabola',
    label: 'แกนพิกัดฉาก XY & กราฟพาราโบลา',
    description: 'Coordinate grid, axes and quadratic curve',
    code: String.raw`\begin{center}
\begin{tikzpicture}
  \draw[step=1, gray!40, thin] (-4,-1) grid (4,7);
  \draw[->] (-4,0) -- (4,0) node[right] {$x$};
  \draw[->] (0,-1) -- (0,7) node[above] {$y$};
  % กราฟพาราโบลา y = x^2 - 4
  \draw[domain=-2.4:2.4, smooth, variable=\x, blue, very thick]
    plot ({\x}, {\x*\x - 4});
  \filldraw[red] (0,-4) circle (2pt) node[below right] {$(0,-4)$};
  \filldraw[red] (-2,0) circle (2pt) node[above left] {$(-2,0)$};
  \filldraw[red] (2,0) circle (2pt) node[above right] {$(2,0)$};
\end{tikzpicture}
\end{center}`
  },
  {
    id: 'circle',
    label: 'รูปวงกลมและเส้นสัมผัส',
    description: 'Circle, center, chord and tangent',
    code: String.raw`\begin{center}
\begin{tikzpicture}
  \coordinate (O) at (0,0);
  \draw[thick] (O) circle (2);
  \filldraw (O) circle (1.5pt) node[below left] {$O$};
  % คอร์ด AB
  \draw[thick] (1.414,1.414) node[above right] {$A$} -- (1.732,-1) node[below right] {$B$};
  % เส้นสัมผัสที่จุด P
  \coordinate (P) at (2,0);
  \filldraw[red] (P) circle (1.5pt) node[right] {$P$};
  \draw[blue, very thick] (2,-2.5) -- (2,2.5);
  \draw[dashed] (O) -- (P) node[midway, below] {$r$};
\end{tikzpicture}
\end{center}`
  },
  {
    id: 'triangle',
    label: 'รูปสามเหลี่ยมมุมฉาก',
    description: 'Right triangle with right-angle marker',
    code: String.raw`\begin{center}
\begin{tikzpicture}
  \coordinate (A) at (0,0);
  \coordinate (B) at (3,0);
  \coordinate (C) at (0,4);
  \draw[thick] (A) -- (B) node[midway, below] {$c$};
  \draw[thick] (B) -- (C) node[midway, right] {$a$};
  \draw[thick] (C) -- (A) node[midway, left] {$b$};
  % มุมฉากที่ A
  \draw (0.4,0) -- (0.4,0.4) -- (0,0.4);
  \node[below left] at (A) {$A$};
  \node[below right] at (B) {$B$};
  \node[above] at (C) {$C$};
\end{tikzpicture}
\end{center}`
  },
  {
    id: 'venn',
    label: 'แผนภาพเวนน์ 2 เซต',
    description: 'Venn diagram with sets A and B',
    code: String.raw`\begin{center}
\begin{tikzpicture}
  % เซตเอกภพสัมพัทธ์ U
  \draw[thick] (-3,-2.2) rectangle (3,2.2) node[below left] {$U$};
  % เซต A และ B
  \fill[blue!30, opacity=0.5] (-0.8,0) circle (1.5);
  \fill[red!30, opacity=0.5] (0.8,0) circle (1.5);
  \draw[blue, thick] (-0.8,0) circle (1.5);
  \draw[red, thick] (0.8,0) circle (1.5);
  \node[blue] at (-1.4,0.9) {$A$};
  \node[red] at (1.4,0.9) {$B$};
\end{tikzpicture}
\end{center}`
  }
]
