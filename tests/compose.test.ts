import { expect, test } from 'vitest'
import { decompose, isSyllable } from '../src/data/compose.ts'
import { GLYPH_CHARS, getGlyph } from '../src/data/glyphs.ts'
import { grade } from '../src/grade/grade.ts'
import { write } from './helpers.ts'

const ALL = Array.from({ length: 11172 }, (_, i) => String.fromCharCode(0xac00 + i))

test('음절인지와 분해', () => {
  expect(isSyllable('가')).toBe(true)
  expect(isSyllable('힣')).toBe(true)
  expect(isSyllable('ㅘ')).toBe(false)
  expect(isSyllable('a')).toBe(false)
  expect(decompose('닭')).toEqual({ cho: 'ㄷ', jung: 'ㅏ', jong: 'ㄺ' })
  expect(decompose('의')).toEqual({ cho: 'ㅇ', jung: 'ㅢ', jong: '' })
})
test('획수', () => {
  for (const [c, n] of Object.entries({ 닭: 8, 꽃: 7, 훨: 10, 값: 9, 왜: 6, 빼: 11 }))
    expect([c, getGlyph(c).layouts[0].strokes.length]).toEqual([c, n])
})
test('모든 음절이 칸 안에 있고 parts가 획 전체를 덮는다', () => {
  const bad = ALL.filter(c => getGlyph(c).layouts.some(l =>
    !l.strokes.flat().every(([x, y]) => x >= 0 && x <= 100 && y >= 0 && y <= 100) || l.parts.at(-1)!.to !== l.strokes.length))
  expect(bad).toEqual([])
})
test('1단계 글자의 모양은 그대로', () => {
  const first = (c: string) => getGlyph(c).layouts[0].strokes[0][0]
  expect(first('가')[0]).toBeCloseTo(16.4); expect(first('가')[1]).toBeCloseTo(24.96)
  expect(first('몸')[0]).toBeCloseTo(33.36); expect(first('몸')[1]).toBeCloseTo(10.5)
})
test('본보기 그대로 쓰면 문제 없음 (음절 37개마다 하나)', () => {
  for (const c of ALL.filter((_, i) => i % 37 === 0))
    expect([c, grade(write(getGlyph(c).layouts[0].strokes), getGlyph(c), 'general').issues]).toEqual([c, []])
})
test('획이 가장 많은 글자도 1초 안에 채점', () => {
  const count = (c: string) => getGlyph(c).layouts[0].strokes.length
  const c = ALL.reduce((a, b) => (count(b) > count(a) ? b : a))
  expect(count(c)).toBe(20)
  const strokes = write(getGlyph(c).layouts[0].strokes)
  const start = performance.now()
  grade(strokes, getGlyph(c), 'general')
  expect(performance.now() - start).toBeLessThan(1000)
})
test('익힌 ★과 시험 기록이 쓰는 32자는 그대로', () => {
  expect(GLYPH_CHARS).toHaveLength(32)
})
