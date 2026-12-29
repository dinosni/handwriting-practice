import { expect, test } from 'vitest'
import { JAMO, jamoStrokes } from '../src/data/jamo.ts'

const count = (j: string) => jamoStrokes(j).length

test('겹자모와 겹모음의 획수', () => {
  const COUNTS = { ㄲ: 2, ㄸ: 4, ㅃ: 8, ㅆ: 4, ㅉ: 4, ㄳ: 3, ㄵ: 3, ㄶ: 4, ㄺ: 4, ㄻ: 6, ㄼ: 7, ㄽ: 5, ㄾ: 6, ㄿ: 7, ㅀ: 6, ㅄ: 6, ㅐ: 3, ㅒ: 4, ㅔ: 3, ㅖ: 4 }
  for (const [j, n] of Object.entries(COUNTS)) expect([j, count(j)]).toEqual([j, n])
})
test('쌍 자모는 왼쪽을 다 쓰고 오른쪽을 쓴다', () => {
  const s = jamoStrokes('ㄺ')
  expect(Math.max(...s.slice(0, 3).flat().map(p => p[0]))).toBeLessThanOrEqual(48)
  expect(Math.min(...s[3].map(p => p[0]))).toBeGreaterThanOrEqual(52)
})
test('위치에 맞는 모양', () => {
  expect(jamoStrokes('ㄱ', 'side')).toEqual(JAMO['ㄱ.side'])
  expect(jamoStrokes('ㄴ', 'side')).toEqual(JAMO['ㄴ'])
  expect(jamoStrokes('ㄲ', 'top')[0][2]).not.toEqual(jamoStrokes('ㄲ', 'side')[0][2])
  expect(jamoStrokes('ㅓ', 'mixed')[0][0][1]).toBe(82)
})
test('대체 필순은 쌍 자모에도 적용', () => {
  expect(jamoStrokes('ㅉ', undefined, true)).toHaveLength(6)
})
test('없는 자모는 오류', () => {
  expect(() => jamoStrokes('A')).toThrow()
})
