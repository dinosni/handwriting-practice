import { expect, test } from 'vitest'
import { GLYPH_CHARS, getGlyph } from '../src/data/glyphs.ts'

const COUNTS = { ㄱ: 1, ㄴ: 1, ㄷ: 2, ㄹ: 3, ㅁ: 3, ㅂ: 4, ㅅ: 2, ㅇ: 1, ㅈ: 2, ㅊ: 3, ㅋ: 2, ㅌ: 3, ㅍ: 4, ㅎ: 3,
  ㅏ: 2, ㅑ: 3, ㅓ: 2, ㅕ: 3, ㅗ: 2, ㅛ: 3, ㅜ: 2, ㅠ: 3, ㅡ: 1, ㅣ: 1, 가: 3, 나: 3, 다: 4, 소: 4, 우: 3, 한: 6, 글: 5, 몸: 8 }

test('32자의 권장 획수', () => {
  expect(GLYPH_CHARS).toHaveLength(32)
  for (const [c, n] of Object.entries(COUNTS)) expect([c, getGlyph(c).layouts[0].strokes.length]).toEqual([c, n])
})
test('모든 점이 칸 안에 있고 parts가 획 전체를 덮는다', () => {
  for (const c of GLYPH_CHARS) for (const l of getGlyph(c).layouts) {
    for (const [x, y] of l.strokes.flat()) {
      expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(100)
      expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(100)
    }
    expect(l.parts.flatMap(p => Array.from({ length: p.to - p.from }, (_, i) => p.from + i))).toEqual(l.strokes.map((_, i) => i))
  }
})
test('ㅇ은 위에서 왼쪽으로 돈다', () => {
  const s = getGlyph('ㅇ').layouts[0].strokes[0]
  expect(s[8][0]).toBeLessThan(s[0][0])
})
test('ㅈ·ㅊ은 대체 필순이 있다', () => {
  expect(getGlyph('ㅈ').layouts[1].strokes).toHaveLength(3)
  expect(getGlyph('ㅊ').layouts[1].strokes).toHaveLength(4)
})
test('없는 글자는 오류', () => {
  expect(() => getGlyph('뷁')).toThrow()
})
