import { expect, test } from 'vitest'
import { getGlyph, hasGlyph } from '../src/data/glyphs.ts'
import { createVerdicts, gradePage, passedChars } from '../src/page/grade-page.ts'
import { createInk, touches } from '../src/page/ink.ts'
import { layoutPages, pageText, shownText, unjudged, type Cell } from '../src/page/layout.ts'
import { pageSummary } from '../src/page/summary.ts'
import type { Stroke, XY } from '../src/types.ts'
import { scale, shift, write } from './helpers.ts'

const at = (page: Cell[], row: number, col: number) => page.find(c => c.row === row && c.col === col)!
const rowText = (page: Cell[], row: number, cols: number) => Array.from({ length: cols }, (_, col) => at(page, row, col).char || '·').join('')

test('짧은 말은 반복할 때마다 새 줄에서 시작해, 한 줄에 두 번 들어가지 않는다', () => {
  const [page, ...rest] = layoutPages('아침 햇살', 7, 2, 'trace')
  expect(rest).toHaveLength(0)
  expect(page).toHaveLength(14)
  expect([0, 1].map(r => rowText(page, r, 7))).toEqual(['아침·햇살··', '아침·햇살··'])
  expect(new Set(page.map(c => c.key)).size).toBe(14)
})
test('두 줄에 걸치는 문장도 다음 반복은 새 줄에서 시작한다', () => {
  const [page, ...rest] = layoutPages('가나 다라', 4, 5, 'trace')
  // 다 들어가지 않는 세 번째 반복은 쓰지 않는다
  expect(rest).toHaveLength(0)
  expect([0, 1, 2, 3, 4].map(r => rowText(page, r, 4))).toEqual(['가나·다', '라···', '가나·다', '라···', '····'])
})
test('줄 맨 앞의 띄어쓰기는 칸을 쓰지 않는다', () => {
  const [page] = layoutPages('가나 다라', 2, 4, 'trace')
  expect([0, 1, 2, 3].map(r => rowText(page, r, 2))).toEqual(['가나', '다라', '가나', '다라'])
})
test('긴 글은 한 번만 쓰고 여러 쪽으로 나눈다', () => {
  const pages = layoutPages('가나다라마바사', 3, 2, 'trace')
  expect(pages.map(p => [rowText(p, 0, 3), rowText(p, 1, 3)])).toEqual([['가나다', '라마바'], ['사··', '···']])
})
test('한 글자는 모든 칸에 반복한다', () => {
  const [page, ...rest] = layoutPages('ㄱ', 4, 2, 'trace')
  expect(rest).toHaveLength(0)
  expect(page.filter(c => c.char === 'ㄱ')).toHaveLength(8)
})
test('보고 쓰기는 본보기 줄 아래에 쓰는 줄이 온다', () => {
  const [page] = layoutPages('가나', 2, 5, 'copy')
  expect([0, 1, 2, 3].map(r => at(page, r, 0).kind)).toEqual(['model', 'write', 'model', 'write'])
  expect(at(page, 1, 1)).toMatchObject({ kind: 'write', char: '나' })
  expect(at(page, 4, 0)).toMatchObject({ kind: 'write', char: '' })
})
test('화면을 돌려 칸 수가 바뀌어도 같은 글자는 같은 열쇠', () => {
  const keys = (cols: number, rows: number) => layoutPages('가나 다라 마바', cols, rows, 'trace').flat()
    .filter(c => c.char && c.kind === 'write').slice(0, 6).map(c => [c.char, c.key])
  expect(keys(4, 6)).toEqual(keys(7, 3))
})

test('지우개는 지나간 자리의 획만 고른다', () => {
  const line: Stroke = [{ x: 0, y: 0, p: 0.5, tilt: 0, t: 0 }, { x: 100, y: 0, p: 0.5, tilt: 0, t: 8 }]
  expect(touches(line, [[50, 9]], 10)).toBe(true)
  expect(touches(line, [[50, 11]], 10)).toBe(false)
  // 지우개가 빠르게 지나가 점 사이를 건너뛰어도 잡는다
  expect(touches(line, [[50, -40], [50, 40]], 5)).toBe(true)
})
test('되돌리기는 마지막 일 하나를 되돌린다: 쓰기, 지우개 한 번, 전체 지우기', () => {
  const [a, b, c] = write(getGlyph('가').layouts[0].strokes)
  const ink = createInk()
  ink.add(0, a); ink.add(0, b); ink.add(1, c)
  ink.erase([{ key: 0, stroke: a }], 7)
  ink.erase([{ key: 1, stroke: c }], 7)
  expect([ink.of(0), ink.of(1)]).toEqual([[b], []])
  ink.undo()
  expect([ink.of(0), ink.of(1)]).toEqual([[a, b], [c]])
  ink.clear([0, 1])
  expect(ink.of(0)).toEqual([])
  ink.undo()
  expect(ink.of(0)).toEqual([a, b])
  ink.undo()
  expect([ink.of(0), ink.of(1)]).toEqual([[a, b], []])
})

test('글자가 있고 획이 있는 쓰기 칸만 채점한다', () => {
  expect([hasGlyph('가'), hasGlyph('ㄱ'), hasGlyph('.'), hasGlyph('A'), hasGlyph('')]).toEqual([true, true, false, false, false])
  const [page] = layoutPages('가. 나', 4, 1, 'trace')
  const ink = createInk()
  const keys = page.map(c => c.key)
  for (const s of write(getGlyph('가').layouts[0].strokes)) ink.add(keys[0], s)
  ink.add(keys[1], write([[[10, 10], [60, 60]]])[0]) // 마침표 칸
  ink.add(keys[2], write([[[10, 10], [60, 60]]])[0]) // 빈칸
  const results = gradePage(page, ink, 'general')
  expect([...results.keys()]).toEqual([keys[0]])
  expect(results.get(keys[0])!.passed).toBe(true)
  expect(passedChars(page, results)).toEqual(['가'])
})
test('같은 글자를 한 번이라도 틀리면 통과한 글자가 아니다', () => {
  const [page] = layoutPages('ㅣ', 2, 1, 'blank')
  const ink = createInk()
  ink.add(page[0].key, write(getGlyph('ㅣ').layouts[0].strokes)[0])
  ink.add(page[1].key, write([[[10, 50], [90, 50]]])[0])
  expect(passedChars(page, gradePage(page, ink, 'general'))).toEqual([])
})

const written = (char: string, change: (s: XY[][]) => XY[][] = s => s) => {
  const template = getGlyph(char).layouts[0].strokes
  return { user: change(template), template }
}
test('고르게 쓰면 페이지 평가는 비어 있다', () => {
  expect(pageSummary([...'가나다소'].map(c => written(c)))).toEqual([])
})
test('크기가 들쭉날쭉하거나 높낮이가 다르면 알려준다', () => {
  const sizes = [...'가나다소'].map((c, i) => written(c, s => scale(s, i % 2 ? 0.7 : 1.1)))
  expect(pageSummary(sizes)).toEqual(['글자 크기가 들쭉날쭉해요. 칸마다 비슷한 크기로 써 보세요.'])
  const lines = [...'가나다소'].map((c, i) => written(c, s => shift(s, 0, i % 2 ? 9 : -9)))
  expect(pageSummary(lines)).toEqual(['글자 높낮이가 고르지 않아요. 칸 가운데에 맞춰 써 보세요.'])
})
test('네 글자 미만이면 페이지 평가를 하지 않는다', () => {
  expect(pageSummary([written('가', s => scale(s, 0.5)), written('나')])).toEqual([])
})

test('쪽에 적힌 글을 칸에서 되살린다', () => {
  const pages = layoutPages('가나 다라 마', 2, 2, 'trace')
  expect(pages.map(pageText)).toEqual(['가나 다라', '마'])
})

test('글 위에 보여주는 말은 반복해 채운 칸이 아니라 원래 글이다', () => {
  const short = layoutPages('아침 햇살', 7, 6, 'blank')
  expect(pageText(short[0]).length).toBeGreaterThan('아침 햇살'.length)
  expect(shownText(short, 0, '아침 햇살')).toBe('아침 햇살')
  const long = layoutPages('가나 다라 마', 2, 2, 'trace')
  expect(shownText(long, 1, '가나 다라 마')).toBe('마')
})

test('칸이 커져 반복 수가 줄어도 쓴 글씨는 같은 글자 칸에 남는다', () => {
  const text = '아침 햇살'
  const last = layoutPages(text, 12, 4, 'trace')[0].filter(c => c.char).at(-1)!
  const found = layoutPages(text, 6, 2, 'trace', [last.key]).flat().find(c => c.key === last.key)
  expect(found?.char).toBe(last.char)
  const single = layoutPages('ㄱ', 3, 2, 'trace', [20]).flat().find(c => c.key === 20)
  expect(single?.char).toBe('ㄱ')
})
test('남는 빈칸의 낙서는 배치가 바뀌어도 글자 칸으로 옮겨 가지 않는다', () => {
  const text = '아침 햇살'
  const leftover = layoutPages(text, 8, 1, 'trace')[0].filter(c => c.col >= 5).map(c => c.key)
  const textKeys = layoutPages(text, 8, 4, 'trace').flat().filter(c => c.char).map(c => c.key)
  expect(leftover.filter(k => textKeys.includes(k))).toEqual([])
  // 빈칸에 쓴 것 때문에 쪽이 늘어나지 않는다
  expect(layoutPages(text, 8, 1, 'trace', leftover)).toHaveLength(1)
})
test('쓴 자리 목록에는 지금 획이 있는 자리만 있다', () => {
  const ink = createInk()
  const stroke = [{ x: 0, y: 0, p: 0.5, tilt: 0, t: 0 }]
  ink.add(3, stroke); ink.add(7, stroke)
  ink.clear([3])
  expect(ink.written()).toEqual([7])
})

test('글을 한 번 다 썼는지는 아직 안 쓴 한글 자리로 센다', () => {
  // "아침, 햇살": 한글 자리는 0 1 4 5. 반복해 채운 두 번째 글의 자리는 7부터다
  expect(unjudged('아침, 햇살', [])).toBe(4)
  expect(unjudged('아침, 햇살', [0, 1, 4])).toBe(1)
  expect(unjudged('아침, 햇살', [0, 8, 4, 12])).toBe(0)
  // 빈칸의 낙서는 세지 않는다
  expect(unjudged('아침', [1_000_000, 1_000_001])).toBe(2)
})

test('판정받은 칸만 세고, 판정 뒤에 획이 달라지면 다시 받아야 한다', () => {
  const [a, b] = write(getGlyph('가').layouts[0].strokes)
  const ink = createInk()
  const verdicts = createVerdicts(ink)
  ink.add(0, a); ink.add(1, a)
  expect(verdicts.keys()).toEqual([])
  verdicts.add([0, 1])
  expect(verdicts.keys()).toEqual([0, 1])
  ink.add(1, b)
  expect(verdicts.keys()).toEqual([0])
  verdicts.add([1])
  expect(verdicts.keys()).toEqual([0, 1])
  ink.clear([0])
  expect(verdicts.keys()).toEqual([1])
})
test('넓은 종이에서도 글은 다섯 번까지만 반복하고, 남는 칸은 빈칸이다', () => {
  for (const mode of ['trace', 'copy'] as const) {
    const [page, ...rest] = layoutPages('가나', 13, 20, mode)
    expect(rest).toHaveLength(0)
    const written = page.filter(c => c.kind === 'write' && c.char === '가')
    expect(written).toHaveLength(5)
    expect(new Set(written.map(c => c.row)).size).toBe(5)
    expect(page).toHaveLength(13 * 20)
  }
})

test('일본어 글도 가나와 한자를 모두 판정받아야 끝난다', () => {
  expect(unjudged('花が咲く。', [])).toBe(4)
  expect(unjudged('花が咲く。', [0, 1, 2, 3])).toBe(0)
  expect(unjudged('ノート', [0, 2])).toBe(1)
})
