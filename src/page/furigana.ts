import type { Cell } from './layout.ts'
import type { Box } from './lines.ts'

/** 후리가나 띠의 높이. 칸 = 100 기준 */
export const RUBY = 50
/** 띠의 자리 번호는 아래 글자 칸의 번호에 이만큼 더한 것. 글자·빈칸의 번호보다 커서 판정에 세지 않는다 */
export const RUBY_KEY = 2_000_000

/** 띠의 번호면 아래 글자 칸의 번호 */
export const charKey = (key: number) => (key >= RUBY_KEY ? key - RUBY_KEY : key)

/** 글의 start번째부터 length글자의 읽기 */
export type Ruby = { start: number; length: number; reading: string }
export type Furigana = { text: string; groups: Ruby[] }

const GROUP = /([\p{Script=Han}々〆0-9０-９]+)\[([^\]]*)\]/gu

/** "花[はな]が咲[さ]く" 꼴 */
export function parseRuby(value: string): Furigana {
  const groups: Ruby[] = []
  let text = ''
  let last = 0
  for (const match of value.matchAll(GROUP)) {
    text += value.slice(last, match.index)
    groups.push({ start: [...text].length, length: [...match[1]].length, reading: match[2] })
    text += match[1]
    last = match.index + match[0].length
  }
  return { text: text + value.slice(last), groups }
}

/** 원고지 한 쪽의 칸 위에 후리가나 띠를 얹은 상자들. 띠의 furigana는 읽기가 걸친 칸 수 */
export function furiganaBoxes(cells: Cell[], { text, groups }: Furigana): Box[] {
  const length = [...text].length
  // 반복해 채운 글은 사이에 자리 하나가 있다. 한 글자 글은 자리마다 같은 글자다
  const every = length === 1 ? 1 : length + 1
  const ordered = [...cells].sort((a, b) => a.row - b.row || a.col - b.col)
  const groupAt = (cell: Cell) => (cell.char ? groups.find(g => cell.key % every >= g.start && cell.key % every < g.start + g.length) : undefined)

  const readings = new Map<Cell, { char: string; span: number }>()
  for (let i = 0; i < ordered.length; i++) {
    const first = ordered[i]
    const group = groupAt(first)
    if (!group) continue
    let span = 1
    while (ordered[i + span]?.row === first.row && groupAt(ordered[i + span]) === group) span++
    // 줄이 바뀌어 나뉜 묶음은 읽기도 칸 수에 맞춰 나눈다
    const from = (first.key % every) - group.start
    const letters = [...group.reading]
    const cut = (n: number) => Math.round((letters.length * n) / group.length)
    readings.set(first, { char: letters.slice(cut(from), cut(from + span)).join(''), span })
    i += span - 1
  }

  return ordered.flatMap(cell => {
    const x = cell.col * 100
    const y = cell.row * (100 + RUBY)
    const reading = readings.get(cell)
    return [
      { key: RUBY_KEY + cell.key, x, y, w: 100, h: RUBY, pad: 0, char: reading?.char ?? '', kind: cell.kind === 'model' ? 'model' as const : 'ruby' as const, furigana: reading?.span ?? 1 },
      { key: cell.key, x, y: y + RUBY, w: 100, h: 100, pad: 0, char: cell.char, kind: cell.kind },
    ]
  })
}
