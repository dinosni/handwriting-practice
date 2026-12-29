export type Mode = 'trace' | 'copy' | 'blank'

import { isJapanese } from './chars.ts'

/** key는 글에서 몇 번째 자리인지. 칸 수가 바뀌어도 같아서 쓴 글씨가 따라온다. */
export type Cell = { row: number; col: number; char: string; kind: 'write' | 'model' | 'ruby'; key: number }

/** 남는 빈칸의 자리 번호는 여기부터. 글의 자리와 겹치지 않는다. */
const BLANK = 1_000_000

type Placed = { line: number; col: number; char: string; key: number }

/** 낱말·문장·짧은 글이 반복되는 가장 많은 횟수 */
export const MAX_REPEAT = 5

/** 반복과 반복 사이의 자리. 띄어쓰기처럼 자리 번호 하나를 쓰고, 다음 글을 새 줄에서 시작하게 한다 */
const NEXT_LINE = '\n'

/** 빈칸을 포함한 글자열을 cols칸 줄로 흘린다. 줄 맨 앞의 띄어쓰기는 자리만 쓰고 칸은 쓰지 않는다. */
function flow(chars: string[], cols: number): Placed[] {
  const out: Placed[] = []
  let line = 0
  let col = 0
  chars.forEach((char, key) => {
    if (char === NEXT_LINE) {
      if (col) [line, col] = [line + 1, 0]
      return
    }
    if (char === ' ' && col === 0) return
    out.push({ line, col, char: char === ' ' ? '' : char, key })
    if (++col === cols) [line, col] = [line + 1, 0]
  })
  return out
}

/** 한 쪽에 다 들어가면 통째로 반복해 채울 글자열을 만든다. 이미 쓴 자리(atLeast)까지는 쪽을 넘겨서라도 잇는다. */
function repeat(chars: string[], cols: number, lines: number, atLeast: number): string[] {
  const fits = (list: string[]) => (flow(list, cols).at(-1)?.line ?? 0) < lines
  // 한 글자 연습은 띄어 쓰지 않고 모든 칸을 채운다
  if (chars.length === 1) return Array.from({ length: Math.max(cols * lines, atLeast) }, () => chars[0])
  let out = chars
  for (let n = 1; n < MAX_REPEAT && ((fits(out) && fits([...out, NEXT_LINE, ...chars])) || out.length < atLeast); n++) out = [...out, NEXT_LINE, ...chars]
  return out
}

/** written은 획이 있는 자리들 */
export function layoutPages(text: string, cols: number, rows: number, mode: Mode, written: number[] = []): Cell[][] {
  // 보고 쓰기는 본보기 줄과 쓰는 줄이 한 벌이다
  const step = mode === 'copy' && rows > 1 ? 2 : 1
  const lines = Math.max(1, Math.floor(rows / step))
  const atLeast = written.reduce((max, key) => (key < BLANK ? Math.max(max, key + 1) : max), 0)
  const chars = repeat([...text], cols, lines, atLeast)
  const placed = flow(chars, cols)
  const count = Math.floor((placed.at(-1)?.line ?? 0) / lines) + 1

  let next = BLANK
  return Array.from({ length: count }, (_, page) => {
    const cells: Cell[] = []
    const used = new Set<number>()
    for (const p of placed) {
      if (Math.floor(p.line / lines) !== page) continue
      const row = (p.line % lines) * step + (step - 1)
      if (step === 2) cells.push({ row: row - 1, col: p.col, char: p.char, kind: 'model', key: p.key })
      cells.push({ row, col: p.col, char: p.char, kind: 'write', key: p.key })
      used.add(row * cols + p.col)
      if (step === 2) used.add((row - 1) * cols + p.col)
    }
    // 남는 칸에도 쓸 수 있다
    for (let i = 0; i < rows * cols; i++) {
      if (!used.has(i)) cells.push({ row: Math.floor(i / cols), col: i % cols, char: '', kind: 'write', key: next++ })
    }
    return cells
  })
}

/** 쓰는 칸에 있는 글. 자리 번호가 건너뛴 곳은 띄어쓰기다. */
export function pageText(cells: Pick<Cell, 'kind' | 'char' | 'key'>[]): string {
  let out = ''
  let previous = -2
  for (const cell of cells.filter(c => c.kind === 'write' && c.char).sort((a, b) => a.key - b.key)) {
    if (out && cell.key !== previous + 1) out += ' '
    out += cell.char
    previous = cell.key
  }
  return out
}

/** 글 위에 보여줄 말. 한 쪽에 다 들어가면 원래 글, 나뉘면 지금 쪽의 글 */
export function shownText(pages: Cell[][], page: number, text: string): string {
  return pages.length > 1 ? pageText(pages[page]) : text
}

/** 글에서 아직 판정받지 않은 글자 자리의 수. 반복해 채운 칸에서 받은 것도 센다. */
export function unjudged(text: string, judged: number[]): number {
  const chars = [...text]
  // 반복해 채울 때는 글 사이에 자리 하나가 들어간다
  const done = new Set(judged.filter(key => key < BLANK).map(key => key % (chars.length + 1)))
  return chars.filter((char, i) => (/[가-힣]/.test(char) || isJapanese(char)) && !done.has(i)).length
}
