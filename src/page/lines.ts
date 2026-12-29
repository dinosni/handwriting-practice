import { MAX_REPEAT, type Mode } from './layout.ts'

/** 4선 노트 한 줄의 높이. 칸 = 100 기준 */
export const ROW = 120
const MARGIN = 10
/** 빈 곳의 번호는 여기부터. 낱말의 번호와 겹치지 않는다. */
const BLANK = 1_000_000

/** 종이의 한 구역. 획은 글자가 시작하는 곳(x + pad, y)을 원점으로 저장해 낱말을 따라다닌다. */
export type Box = {
  key: number; x: number; y: number; w: number; h: number; pad: number; char: string
  /** ruby는 쓸 수 있지만 채점하지 않는 후리가나 띠 */
  kind: 'write' | 'model' | 'ruby'
  /** 일본어 원고지의 후리가나 띠. 읽기(char)가 걸친 칸 수 */
  furigana?: number
}

/** 글꼴로 잰 낱말 너비와 띄어쓰기 너비 */
export type Measure = { measure(word: string): number; space: number }

type Placed = { line: number; x: number; pad: number; w: number; char: string; key: number }

/** count는 반복하기 전 글의 낱말 수. 반복마다 새 줄에서 시작한다 */
function flow(words: string[], { measure, space }: Measure, width: number, count: number): Placed[] {
  let line = 0
  let right = 0
  return words.map((char, key) => {
    const word = measure(char)
    if (right && key % count === 0) [line, right] = [line + 1, 0]
    // 줄의 첫 낱말은 왼쪽 여백까지, 다음 낱말은 띄어쓰기의 절반씩을 갖는다
    let pad = right ? space / 2 : MARGIN
    if (right && right + pad + word > width - MARGIN) [line, right, pad] = [line + 1, 0, MARGIN]
    const placed = { line, x: right, pad, w: Math.min(pad + word + space / 2, width - right), char, key }
    right += placed.w
    return placed
  })
}

/** 한 쪽에 다 들어가면 통째로 반복해 채운다. 이미 쓴 낱말(atLeast)까지는 쪽을 넘겨서라도 잇는다. */
function repeat(words: string[], font: Measure, width: number, lines: number, atLeast: number): string[] {
  const fits = (list: string[]) => (flow(list, font, width, words.length).at(-1)?.line ?? 0) < lines
  let out = words
  for (let n = 1; n < MAX_REPEAT && ((fits(out) && fits([...out, ...words])) || out.length < atLeast); n++) out = [...out, ...words]
  return out
}

/** written은 획이 있는 번호들 */
export function layoutLines(words: string[], font: Measure, width: number, rows: number, mode: Mode, written: number[] = []): Box[][] {
  // 보고 쓰기는 본보기 줄과 쓰는 줄이 한 벌이다
  const step = mode === 'copy' && rows > 1 ? 2 : 1
  const lines = Math.max(1, Math.floor(rows / step))
  const atLeast = written.reduce((max, key) => (key < BLANK ? Math.max(max, key + 1) : max), 0)
  const placed = flow(repeat(words, font, width, lines, atLeast), font, width, words.length)
  const count = Math.floor((placed.at(-1)?.line ?? 0) / lines) + 1

  return Array.from({ length: count }, (_, page) => Array.from({ length: rows }, (_, row): Box[] => {
    const blank = (kind: Box['kind'], x = 0): Box => ({ key: BLANK + page * rows + row, x, y: row * ROW, w: width - x, h: ROW, pad: 0, char: '', kind })
    const writing = step === 2 && row % 2 === 1
    if (writing || Math.floor(row / step) >= lines) return [blank('write')]
    const kind = step === 2 ? 'model' : 'write'
    const words = placed
      .filter(p => p.line === page * lines + row / step)
      .map(({ line, ...p }): Box => ({ ...p, y: row * ROW, h: ROW, kind }))
    // 혼자 쓰기는 줄 전체가 쓰는 곳이다. 그려지지 않는 낱말은 위에 보여줄 말로 남긴다
    if (mode === 'blank') return [{ ...blank('write'), char: words.map(w => w.char).join(' ') }]
    if (!words.length) return [blank(kind)]
    const right = words.at(-1)!.x + words.at(-1)!.w
    return right < width ? [...words, blank(kind, right)] : words
  }).flat())
}

/** 글의 낱말 중 아직 판정받지 않은 것의 수. 반복해 채운 곳에서 받은 것도 센다. */
export function unjudgedWords(count: number, judged: number[]): number {
  return count - new Set(judged.filter(key => key < BLANK).map(key => key % count)).size
}
