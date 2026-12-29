import { expect, test } from 'vitest'
import { createInk } from '../src/page/ink.ts'
import type { Cell } from '../src/page/layout.ts'
import { tracePage, traceMatch } from '../src/page/trace.ts'
import type { Stroke } from '../src/types.ts'

/** x 46~54, y 10~90의 세로 막대 */
const bar = new Uint8Array(100 * 100)
for (let y = 10; y < 90; y++) for (let x = 46; x < 54; x++) bar[y * 100 + x] = 1

const line = (x1: number, y1: number, x2: number, y2: number): Stroke => [{ x: x1, y: y1, p: 0.5, tilt: 0, t: 0 }, { x: x2, y: y2, p: 0.5, tilt: 0, t: 100 }]

test('막대를 따라 그으면 다 덮고 벗어나지 않아 통과', () => {
  const r = traceMatch(bar, [line(50, 10, 50, 90)], 'general')!
  expect(r.cover).toBeGreaterThan(0.98)
  expect(r.off).toBe(0)
  expect(r.passed).toBe(true)
  expect(r.feedback.map(f => f.message)).toEqual(['겹침 100% · 벗어남 0%'])
})
test('멀리 떨어진 곳에 그으면 모두 벗어남', () => {
  const r = traceMatch(bar, [line(85, 10, 85, 90)], 'general')!
  expect(r.off).toBe(1)
  expect(r.cover).toBe(0)
  expect(r.passed).toBe(false)
  expect(r.feedback.map(f => f.message)).toEqual([
    '겹침 0% · 벗어남 100%',
    // 세로 화면의 안내 칸에 들어가게 한 줄로 합친다
    '흐린 글자를 벗어났고 다 덮지 못했어요. 선을 따라 천천히 써 보세요.',
  ])
})
test('절반만 그으면 덮지 못했다고 알려준다', () => {
  const r = traceMatch(bar, [line(50, 10, 50, 45)], 'general')!
  expect(r.off).toBe(0)
  expect(r.passed).toBe(false)
  expect(r.feedback).toHaveLength(2)
  expect(r.feedback[1].message).toMatch('덮지 못했어요')
})
test('글자를 다 덮어도 밖에 더 그으면 벗어났다고 알려준다', () => {
  const r = traceMatch(bar, [line(50, 10, 50, 90), line(80, 10, 80, 90)], 'general')!
  expect(r.cover).toBeGreaterThan(0.98)
  expect(r.off).toBeCloseTo(0.5, 1)
  expect(r.feedback.map(f => f.message).join()).toMatch('벗어난 부분')
})
test('조금 비켜 그은 것은 아동에게만 통과', () => {
  const near = [line(56, 10, 56, 90)]
  expect(traceMatch(bar, near, 'child')!.passed).toBe(true)
  expect(traceMatch(bar, near, 'general')!.passed).toBe(false)
})
test('칸 밖으로 나간 획은 벗어난 것으로 센다', () => {
  expect(traceMatch(bar, [line(130, 50, 160, 50)], 'child')!.off).toBe(1)
})
test('점만 찍었거나 글자 모양이 비어 있으면 채점하지 않는다', () => {
  expect(traceMatch(bar, [line(50, 50, 50.5, 50)], 'general')).toBeNull()
  expect(traceMatch(new Uint8Array(100 * 100), [line(50, 10, 50, 90)], 'general')).toBeNull()
})
test('한 쪽에서는 쓴 한글 칸만 채점한다', () => {
  const cell = (key: number, char: string, kind: Cell['kind']): Cell => ({ row: 0, col: key, kind, char, key })
  const ink = createInk()
  for (const key of [0, 1, 2]) ink.add(key, line(50, 10, 50, 90))
  const cells = [cell(0, '이', 'write'), cell(1, '.', 'write'), cell(2, '이', 'model'), cell(3, '이', 'write')]
  expect([...tracePage(cells, ink, 'general', () => bar).keys()]).toEqual([0])
})

test('넓은 낱말 모양도 견주고, 그때는 i의 점 같은 짧은 획도 센다', () => {
  // 너비 200, 높이 120: 긴 가로 막대와 그 위의 점
  const mask = new Uint8Array(200 * 120)
  for (let x = 20; x < 180; x++) for (let y = 70; y < 76; y++) mask[y * 200 + x] = 1
  for (let x = 160; x < 168; x++) for (let y = 30; y < 38; y++) mask[y * 200 + x] = 1
  const body = line(20, 73, 180, 73)
  const dot = line(163.5, 34, 164.5, 34)
  const size = { width: 200, height: 120, keepDots: true }
  const without = traceMatch(mask, [body], 'general', size)!
  const with_ = traceMatch(mask, [body, dot], 'general', size)!
  expect(without.off).toBe(0)
  expect(with_.cover).toBeGreaterThan(without.cover)
  expect(with_.passed).toBe(true)
  // 점만 찍은 것은 여전히 채점하지 않는다
  expect(traceMatch(mask, [dot], 'general', size)).toBeNull()
})

test('가나와 한자 칸도 견주고, 문장 부호는 견주지 않는다', () => {
  const ink = createInk()
  const cells = [...'あア花ー。「'].map((char, key) => ({ kind: 'write' as const, char, key }))
  for (const cell of cells) ink.add(cell.key, line(50, 10, 50, 90))
  expect([...tracePage(cells, ink, 'general', () => bar).keys()]).toEqual([0, 1, 2, 3])
})
