// Thai-ready XeLaTeX boilerplate and helpers.

export const THAI_PREAMBLE = `\\usepackage{fontspec}
\\usepackage{polyglossia}
\\setdefaultlanguage{thai}
\\XeTeXlinebreaklocale "th"
\\XeTeXlinebreakskip = 0pt plus 1pt
\\setmainfont[
  Path = ./assets/fonts/,
  Extension = .ttf,
  UprightFont = THSarabunNew,
  BoldFont = THSarabunNew Bold,
  ItalicFont = THSarabunNew Italic,
  BoldItalicFont = THSarabunNew BoldItalic,
  Scale = 1.25
]{THSarabunNew}`

export const THAI_TEMPLATE = `\\documentclass[12pt,a4paper]{article}
${THAI_PREAMBLE}

\\begin{document}

\\section*{ทดสอบภาษาไทย}
สวัสดีครับ นี่คือเอกสาร \\LaTeX{} ภาษาไทย พร้อมใช้งานแบบออฟไลน์

\\end{document}
`

/** True if the document already contains the Thai fontspec setup. */
export function hasThaiSetup(content: string): boolean {
  return /\\setmainfont/.test(content)
}

/** Insert the Thai preamble right after the `\documentclass{...}` line. */
export function insertThaiPreamble(content: string): string {
  if (hasThaiSetup(content)) return content
  const lines = content.split(/\r?\n/)
  const idx = lines.findIndex((line) => /\\documentclass/.test(line))
  if (idx === -1) {
    // No documentclass yet — prepend a minimal class + preamble.
    return `\\documentclass[12pt,a4paper]{article}\n${THAI_PREAMBLE}\n\n${content}`
  }
  lines.splice(idx + 1, 0, THAI_PREAMBLE)
  return lines.join('\n')
}
