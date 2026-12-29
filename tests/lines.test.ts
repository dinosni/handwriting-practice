import { expect, test } from 'vitest'
import { layoutLines, ROW, unjudgedWords, type Box } from '../src/page/lines.ts'
import { placeInBoxes } from '../src/page/ink.ts'
import type { Stroke } from '../src/types.ts'

/** 글자 하나의 너비가 30, 띄어쓰기가 20인 글꼴 */
const paper = { measure: (word: string) => word.length * 30, space: 20 }
const lay = (words: string, width: number, rows: number, mode: 'trace' | 'copy' | 'blank' = 'trace', written: number[] = []) =>
  layoutLines(words.split(' '), paper, width, rows, mode, written)
/** 줄마다의 낱말. 빈 상자는 · */
const lines = (page: Box[]) => [...new Set(page.map(b => b.y))].map(y => page.filter(b => b.y === y).map(b => b.char || '·').join(' '))

test('낱말은 너비만큼 흐르고 줄이 넘치면 다음 줄로 간다', () => {
  const [page] = lay('aaa bb cccc', 250, 2)
  // 여백 10 + aaa 90 + 20 + bb 60 = 180. cccc(120)는 다음 줄
  expect(lines(page)).toEqual(['aaa bb ·', 'cccc ·'])
  expect(page[0]).toMatchObject({ x: 0, y: 0, pad: 10, w: 110, h: ROW, key: 0, kind: 'write' })
  expect(page[1]).toMatchObject({ x: 110, pad: 10, w: 80, key: 1 })
})
test('상자는 종이를 빈틈도 겹침도 없이 덮는다', () => {
  for (const mode of ['trace', 'blank'] as const) {
    const [page] = lay('aaa bb cccc', 250, 3, mode)
    for (let row = 0; row < 3; row++) {
      const line = page.filter(b => b.y === row * ROW).sort((a, b) => a.x - b.x)
      expect(line[0].x).toBe(0)
      line.slice(1).forEach((b, i) => expect(b.x).toBe(line[i].x + line[i].w))
      expect(line.at(-1)!.x + line.at(-1)!.w).toBe(250)
    }
  }
})
test('짧은 말은 새 줄마다 한 번씩 반복하고, 번호를 낱말 수로 나누면 몇 번째 낱말인지 안다', () => {
  const [page, ...rest] = lay('go up', 250, 3)
  expect(rest).toHaveLength(0)
  expect(lines(page)).toEqual(['go up ·', 'go up ·', 'go up ·'])
  expect(page.filter(b => b.char).map(b => b.key)).toEqual([0, 1, 2, 3, 4, 5])
})
test('긴 글은 여러 쪽으로 나눈다', () => {
  const pages = lay('aaaa bbbb cccc', 150, 2)
  expect(pages.map(lines)).toEqual([['aaaa ·', 'bbbb ·'], ['cccc ·', '·']])
})
test('보고 쓰기는 본보기 줄 아래에 빈 줄이 오고, 혼자 쓰기는 모두 빈 줄', () => {
  const [copy] = lay('go up', 250, 4, 'copy')
  expect([0, 1].map(r => copy.filter(b => b.y === r * ROW).map(b => [b.kind, b.char]))).toEqual([
    [['model', 'go'], ['model', 'up'], ['model', '']],
    [['write', '']],
  ])
  const [blank] = lay('go up', 250, 2, 'blank')
  // 빈 줄에는 그려지지 않는 그 줄의 낱말이 남아, 위에 보여줄 말을 알 수 있다
  expect(blank.map(b => [b.kind, b.char, b.w])).toEqual([['write', 'go up', 250], ['write', 'go up', 250]])
  // 빈 줄의 번호는 낱말 번호와 겹치지 않는다
  expect(blank.every(b => b.key >= 1_000_000)).toBe(true)
  expect(new Set(copy.filter(b => b.kind === 'write').map(b => b.key)).size).toBe(2)
})
test('쓴 낱말은 화면이 좁아져도 쪽을 넘겨 남아 있다', () => {
  const keys = lay('go up', 150, 1, 'trace', [5]).flat().map(b => b.key)
  expect(keys).toContain(5)
})
test('아직 판정받지 않은 낱말 수. 반복해 채운 곳에서 받은 것도 센다', () => {
  expect(unjudgedWords(3, [])).toBe(3)
  expect(unjudgedWords(3, [0, 4])).toBe(1)
  expect(unjudgedWords(3, [3, 1, 8, 1_000_002])).toBe(0)
})

const dash = (x: number, y: number): Stroke => [{ x: x - 5, y, p: 0.5, tilt: 0, t: 0 }, { x: x + 5, y, p: 0.5, tilt: 0, t: 8 }]
test('획은 가운데가 있는 상자에 넣고, 글자가 시작하는 곳을 원점으로 삼는다', () => {
  const [page] = lay('aaa bb cccc', 250, 2)
  const placed = placeInBoxes(dash(130, 40), page)
  expect(placed.box.key).toBe(1)
  expect(placed.stroke.map(p => [p.x, p.y])).toEqual([[5, 40], [15, 40]])
  expect(placeInBoxes(dash(20, ROW + 40), page).box.char).toBe('cccc')
  // 종이 밖으로 나간 획은 가장 가까운 상자
  expect(placeInBoxes(dash(400, -30), page).box).toMatchObject({ y: 0, char: '' })
})
test('4선 노트에서도 글은 다섯 번까지만 반복한다', () => {
  const [page] = lay('go up', 250, 20)
  expect(page.filter(b => b.char === 'go')).toHaveLength(5)
  expect(lines(page).slice(0, 6)).toEqual(['go up ·', 'go up ·', 'go up ·', 'go up ·', 'go up ·', '·'])
  expect(lines(page).at(-1)).toBe('·')
})
