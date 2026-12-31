import { expect, test } from 'vitest'
import { GLYPH_CHARS, getGlyph } from '../src/data/glyphs.ts'
import { grade } from '../src/grade/grade.ts'
import type { Level, XY } from '../src/types.ts'
import { rotate, scale, shift, write } from './helpers.ts'

const t = (c: string) => getGlyph(c).layouts[0].strokes
const codes = (c: string, ss: XY[][], level: Level = 'general') => grade(write(ss), getGlyph(c), level).issues.map(i => i.code)

test('본보기 그대로면 32자 모두 문제 없음', () => {
  for (const c of GLYPH_CHARS) for (const l of ['general', 'child'] as const) expect([c, codes(c, t(c), l)]).toEqual([c, []])
})
test('방향이 반대면 통과하되 안내', () => {
  const r = grade(write([[...t('ㅣ')[0]].reverse()]), getGlyph('ㅣ'), 'general')
  expect(r.passed).toBe(true)
  expect(r.issues.map(i => i.code)).toEqual(['strokeDirection'])
})
test('동그라미를 시계 방향으로 쓰면 돌리는 방향을 알려준다', () => {
  const r = grade(write([[...t('ㅇ')[0]].reverse()]), getGlyph('ㅇ'), 'general')
  expect(r.passed).toBe(true)
  expect(r.issues[0].message).toContain('왼쪽으로 돌려')
})
test('획순이 다르면 통과하되 안내', () => {
  const [a, b, c] = t('가')
  const r = grade(write([b, c, a]), getGlyph('가'), 'general')
  expect(r.passed).toBe(true)
  expect(r.issues.map(i => i.code)).toContain('strokeOrder')
})
test('크기', () => {
  expect(codes('가', scale(t('가'), 0.5))).toContain('size')
  expect(codes('가', scale(t('가'), 1.5))).toContain('size')
  expect(codes('가', scale(t('가'), 0.7))).toContain('size')
  expect(codes('가', scale(t('가'), 0.7), 'child')).toEqual([])
})
test('위치', () => {
  const r = grade(write(shift(t('가'), 20, 0)), getGlyph('가'), 'general')
  expect(r.issues.find(i => i.code === 'position')?.message).toContain('오른쪽으로')
})
test('기울기만 틀리면 모양은 지적하지 않는다', () => {
  expect(codes('가', rotate(t('가'), 15))).toContain('tilt')
  expect(codes('가', rotate(t('가'), 15))).not.toContain('shape')
})
test('작은 받침', () => {
  const s = t('한')
  const r = grade(write([...s.slice(0, 5), ...scale(s.slice(5), 0.5)]), getGlyph('한'), 'general')
  expect(r.issues.find(i => i.code === 'proportion')?.message).toBe('받침 ㄴ이 작아요.')
})
test('다른 글자는 실패하고 획순 안내를 덧붙이지 않는다', () => {
  expect(grade(write(t('ㅓ')), getGlyph('ㅏ'), 'general').passed).toBe(false)
  const c = codes('ㄱ', t('ㄴ'))
  expect(c).toContain('shape')
  expect(c).not.toContain('strokeDirection')
})
test('이어 쓰면 획수를 알려주고 획순 안내는 없다', () => {
  const [a, b] = t('ㄷ')
  const r = grade(write([[...a, ...b]]), getGlyph('ㄷ'), 'general')
  expect(r.passed).toBe(false)
  expect(r.issues.find(i => i.code === 'strokeCount')?.message).toBe('2획으로 나눠 써 보세요.')
  expect(r.issues.map(i => i.code)).not.toContain('strokeOrder')
})
test('획이 더 많으면 나눠 쓰라고 하지 않는다', () => {
  const r = grade(write([[[10, 30], [50, 30]], [[50, 30], [80, 70]]]), getGlyph('ㄱ'), 'general')
  expect(r.issues.find(i => i.code === 'strokeCount')?.message).toBe('1획으로 써 보세요.')
})
test('실수로 찍은 점은 무시', () => {
  expect(codes('ㄱ', [...t('ㄱ'), [[90, 90], [90.5, 90]]])).toEqual([])
})
test('빈 입력', () => {
  expect(codes('ㄱ', [])).toEqual(['empty'])
  expect(codes('ㄱ', [[[50, 50], [50, 50.5]]])).toEqual(['empty'])
})
test('대체 필순도 통과', () => {
  expect(codes('ㅊ', getGlyph('ㅊ').layouts[1].strokes)).toEqual([])
})
test('안내는 최대 2개, 고칠 점이 먼저', () => {
  const r = grade(write(shift(scale(t('가'), 0.5), 25, 0)), getGlyph('가'), 'general')
  expect(r.feedback).toHaveLength(2)
  expect(r.feedback.every(i => i.kind === 'fix')).toBe(true)
})

test('짧은 획이 반대쪽에 있으면 다른 글자다', () => {
  for (const [target, wrote] of [['아', '어'], ['가', '거'], ['개', '게'], ['ㅏ', 'ㅓ']]) {
    for (const level of ['general', 'child'] as const) {
      const r = grade(write(t(wrote)), getGlyph(target), level)
      expect([target, level, r.passed, r.issues.some(i => i.code === 'shape')]).toEqual([target, level, false, true])
    }
  }
})
test('짧은 획이 세로획을 조금 넘어가도 같은 글자다', () => {
  const [a, b, tick] = t('가')
  const crossing = tick.map(([x, y]) => [x - 5, y] as XY)
  expect(codes('가', [a, b, crossing], 'child')).toEqual([])
})

test('너그럽게와 보통은 이어 써도 모양이 맞으면 통과하고 획수는 안내만 한다', () => {
  const [a, b, ...rest] = t('다')
  const joined = write([[...a, ...b], ...rest])
  for (const level of ['child', 'teen'] as const) {
    const r = grade(joined, getGlyph('다'), level)
    expect([level, r.passed, r.issues.map(i => [i.code, i.kind])]).toEqual([level, true, [['strokeCount', 'advice']]])
  }
  expect(grade(joined, getGlyph('다'), 'general').passed).toBe(false)
})
test('획을 빠뜨리거나 더 그으면 너그럽게에서도 틀린다', () => {
  expect(grade(write(t('다').slice(0, -1)), getGlyph('다'), 'child').passed).toBe(false)
  expect(grade(write(t('갸')), getGlyph('가'), 'child').passed).toBe(false)
  expect(grade(write(t('각')), getGlyph('가'), 'child').passed).toBe(false)
})
test('같은 글씨도 엄격할수록 통과하기 어렵다', () => {
  const passes = (level: Level) => [0.68, 0.72, 0.78, 0.9].filter(k => grade(write(scale(t('가'), k)), getGlyph('가'), level).passed).length
  expect([passes('child'), passes('teen'), passes('general')]).toEqual([4, 3, 2])
})
