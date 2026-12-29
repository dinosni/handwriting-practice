import { expect, test } from 'vitest'
import { getGlyph } from '../src/data/glyphs.ts'
import { createRecorder, evaluate, type Attempt, type Label } from '../src/testmode/records.ts'
import type { XY } from '../src/types.ts'
import { scale, write } from './helpers.ts'

const at = (tester: string, label: Label, strokes: XY[][]): Attempt =>
  ({ char: '가', level: 'general', tester, label, strokes: write(strokes), at: '' })
const [a, b, c] = getGlyph('가').layouts[0].strokes
const all = ['A', 'B', 'C'].flatMap(n => [
  at(n, 'good', [a, b, c]), at(n, 'order', [b, c, a]),
  at(n, 'direction', [a, [...b].reverse(), c]), at(n, 'size', scale([a, b, c], 0.5)),
])

test('통과 기준', () => {
  expect(evaluate(all)).toMatchObject({ testers: 3, passed: true })
  expect(evaluate(all.filter(x => x.tester !== 'C')).passed).toBe(false)
  expect(evaluate([...all, at('A', 'good', scale([a, b, c], 0.5))]).rows.good).toMatchObject({ total: 4, hit: 3 })
})
test('한 항목이라도 기록이 없으면 통과가 아니다', () => {
  const s = evaluate(all.filter(x => x.label !== 'size'))
  expect(s.passed).toBe(false)
  expect(s.rows.size).toEqual({ total: 0, hit: 0, rate: 0 })
})
test('기록은 다시 열어도 남고, 좌표는 줄여서 저장한다', () => {
  const data = new Map<string, string>()
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) } as unknown as Storage
  const attempt = at('A', 'good', [[[10.123456, 10], [20, 20]]])
  expect(createRecorder(storage).add(attempt)).toBe(true)
  const again = createRecorder(storage)
  expect(again.all()).toHaveLength(1)
  expect(again.all()[0].strokes[0][0].x).toBe(10.12)
  again.clear()
  expect(createRecorder(storage).all()).toEqual([])
})
test('저장 공간이 없으면 알려주고 이번 화면에는 남긴다', () => {
  const full = { getItem: () => null, setItem: () => { throw new Error('quota') } } as unknown as Storage
  const r = createRecorder(full)
  expect(r.add(all[0])).toBe(false)
  expect(r.all()).toHaveLength(1)
})
