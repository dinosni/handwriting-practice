import { expect, test } from 'vitest'
import { EN_FONTS, EN_GROUPS, enFontOf, fitGlyph, fitLines, FONTS, fontOf, JA_FONTS, JA_GROUPS, jaFontOf, KO_GROUPS } from '../src/fonts.ts'

test('한글은 정자가 첫 번째이고, 따라 쓰기 글꼴은 인쇄·손글씨·붓글씨 묶음이다', () => {
  expect(FONTS[0]).toMatchObject({ id: 'basic', family: null, group: 'stroke' })
  expect(FONTS.slice(1).every(f => f.family)).toBe(true)
  expect(KO_GROUPS.map(g => [g.id, FONTS.filter(f => f.group === g.id).length])).toEqual([['stroke', 1], ['print', 7], ['hand', 8], ['brush', 5]])
  // 묶음 순서대로 늘어놓고, 예전에 저장한 값도 읽는다
  expect(FONTS.map(f => f.group)).toEqual(KO_GROUPS.flatMap(g => FONTS.filter(f => f.group === g.id).map(f => f.group)))
  expect(['myeongjo', 'pen', 'brush', 'gaegu', 'melody', 'poor'].every(id => fontOf(id).id === id)).toBe(true)
  expect(new Set(FONTS.map(f => f.id)).size).toBe(FONTS.length)
})
test('모르는 글꼴 이름은 정자', () => {
  expect(fontOf('pen').family).toBe('Nanum Pen Script')
  expect(fontOf('comic').id).toBe('basic')
})
test('기준 글자가 칸의 72%가 되고 가운데에 오도록 크기와 밑줄을 정한다', () => {
  // 100px로 잰 값: 높이 50(위 40, 아래 10), 너비 60
  expect(fitGlyph({ ascent: 40, descent: 10, width: 60 })).toEqual({ size: 120, baseline: 68 })
  // 잴 수 없으면(글꼴이 비어 있으면) 기본값
  expect(fitGlyph({ ascent: 0, descent: 0, width: 0 })).toEqual({ size: 72, baseline: 75 })
})

test('영어 글꼴은 따라 하기 쉬운 것부터 네 묶음이고, 예전에 저장한 값도 읽는다', () => {
  expect(EN_GROUPS.map(g => g.id)).toEqual(['print', 'hand', 'school', 'fancy'])
  // 묶음마다 여럿: 필기체는 학교에서 배우는 쉬운 것이 멋 필기체보다 많다
  const count = (group: string) => EN_FONTS.filter(f => f.group === group).length
  expect(EN_GROUPS.map(g => count(g.id))).toEqual([4, 9, 12, 8])
  expect(new Set(EN_FONTS.map(f => f.id)).size).toBe(EN_FONTS.length)
  // 묶음 순서대로 늘어놓는다
  expect(EN_FONTS.map(f => f.group)).toEqual(EN_GROUPS.flatMap(g => Array(count(g.id)).fill(g.id)))
  expect(['andika', 'playwrite', 'dancing', 'vibes'].map(id => enFontOf(id).family)).toEqual(['Andika', 'Playwrite US Trad', 'Dancing Script', 'Great Vibes'])
  expect(enFontOf('pen').id).toBe('andika')
})
test('영어 글꼴은 올림획이 60, 내림획이 30 안에 들게 크기를 정하고 4선을 그 글꼴에 맞춘다', () => {
  // 100px로 잰 값: x 높이 50, 올림획 75, 내림획 25. 올림획이 먼저 찬다
  expect(fitLines({ xHeight: 50, ascent: 75, descent: 25 })).toEqual({ size: 80, top: 16, mid: 36, bottom: 96 })
  // 내림획이 긴 글꼴은 내림획이 크기를 정한다
  expect(fitLines({ xHeight: 40, ascent: 80, descent: 60 }).size).toBe(50)
  expect(fitLines({ xHeight: 0, ascent: 0, descent: 0 })).toEqual({ size: 75, top: 16, mid: 46, bottom: 98 })
})

test('일본어 글씨체는 묶음마다 여럿이고, 모르는 값은 교과서체', () => {
  expect(JA_GROUPS.map(g => [g.id, JA_FONTS.filter(f => f.group === g.id).length])).toEqual([['print', 4], ['round', 2], ['hand', 4], ['brush', 4]])
  expect(['klee', 'kurenaido', 'yomogi', 'syuku'].every(id => jaFontOf(id).id === id)).toBe(true)
  expect(JA_FONTS.every(f => f.family)).toBe(true)
  expect(jaFontOf('syuku').family).toBe('Yuji Syuku')
  expect(jaFontOf('brush').id).toBe('klee')
})
