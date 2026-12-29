export type Mode = 'trace' | 'copy' | 'blank'

/** key는 글에서 몇 번째 자리인지. 칸 수가 바뀌어도 같아서 쓴 글씨가 따라온다. */
export type Cell = { row: number; col: number; char: string; kind: 'write' | 'model'; key: number }

type Placed = { line: number; col: number; char: string; key: number }

/** 빈칸을 포함한 글자열을 cols칸 줄로 흘린다. 줄 맨 앞의 띄어쓰기는 자리만 쓰고 칸은 쓰지 않는다. */
function flow(chars: string[], cols: number): Placed[] {
  const out: Placed[] = []
  let line = 0
  let col = 0
  chars.forEach((char, key) => {
    if (char === ' ' && col === 0) return
    out.push({ line, col, char: char === ' ' ? '' : char, key })
    if (++col === cols) [line, col] = [line + 1, 0]
  })
  return out
}

/** 한 쪽에 다 들어가면 통째로 반복해 채울 글자열을 만든다 */
function repeat(chars: string[], cols: number, lines: number): string[] {
  const fits = (list: string[]) => (flow(list, cols).at(-1)?.line ?? 0) < lines
  // 한 글자 연습은 띄어 쓰지 않고 모든 칸을 채운다
  if (chars.length === 1) return Array.from({ length: cols * lines }, () => chars[0])
  let out = chars
  while (fits(out) && fits([...out, ' ', ...chars])) out = [...out, ' ', ...chars]
  return out
}

export function layoutPages(text: string, cols: number, rows: number, mode: Mode): Cell[][] {
  // 보고 쓰기는 본보기 줄과 쓰는 줄이 한 벌이다
  const step = mode === 'copy' && rows > 1 ? 2 : 1
  const lines = Math.max(1, Math.floor(rows / step))
  const chars = repeat([...text], cols, lines)
  const placed = flow(chars, cols)
  const count = Math.floor((placed.at(-1)?.line ?? 0) / lines) + 1

  let next = chars.length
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
