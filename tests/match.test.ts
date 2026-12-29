import { expect, test } from 'vitest'
import { getGlyph } from '../src/data/glyphs.ts'
import { matchStrokes } from '../src/grade/match.ts'
import type { XY } from '../src/types.ts'

const T: XY[][] = [[[0, 0], [0, 50]], [[0, 25], [30, 25]]]

test('같으면 그대로', () => {
  expect(matchStrokes(T, T)).toMatchObject({ order: [0, 1], reversed: [false, false], dist: [0, 0] })
})
test('순서를 바꿔 써도 짝을 찾는다', () => {
  expect(matchStrokes([T[1], T[0]], T).order).toEqual([1, 0])
})
test('거꾸로 쓴 획을 표시한다', () => {
  expect(matchStrokes([[[0, 50], [0, 0]], T[1]], T).reversed).toEqual([true, false])
})
test('원은 다른 점에서 시작해도 같은 방향이면 reversed가 아니다', () => {
  const c = getGlyph('ㅇ').layouts[0].strokes[0]
  const shifted = [...c.slice(8, -1), ...c.slice(0, 9)]
  const r = matchStrokes([shifted], [c])
  expect(r.reversed).toEqual([false])
  expect(r.dist[0]).toBeLessThan(2)
})
test('시계 방향 원은 reversed', () => {
  const c = getGlyph('ㅇ').layouts[0].strokes[0]
  expect(matchStrokes([[...c].reverse()], [c]).reversed).toEqual([true])
})
