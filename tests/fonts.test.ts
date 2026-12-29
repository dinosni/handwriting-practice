import { expect, test } from 'vitest'
import { EN_FONTS, enFontOf, fitGlyph, fitLines, FONTS, fontOf, JA_FONTS, jaFontOf } from '../src/fonts.ts'

test('정자가 첫 번째이고 따라 쓰기 글꼴이 여섯 개', () => {
  expect(FONTS.map(f => f.id)).toEqual(['basic', 'myeongjo', 'pen', 'brush', 'gaegu', 'melody', 'poor'])
  expect(FONTS[0].family).toBeNull()
  expect(FONTS.slice(1).every(f => f.family)).toBe(true)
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

test('영어는 인쇄체, 필기체, 장식체 둘', () => {
  expect(EN_FONTS.map(f => f.family)).toEqual(['Andika', 'Playwrite US Trad', 'Dancing Script', 'Great Vibes'])
  expect(enFontOf('playwrite').family).toBe('Playwrite US Trad')
  expect(enFontOf('pen').id).toBe('andika')
})
test('영어 글꼴은 올림획이 60, 내림획이 30 안에 들게 크기를 정하고 4선을 그 글꼴에 맞춘다', () => {
  // 100px로 잰 값: x 높이 50, 올림획 75, 내림획 25. 올림획이 먼저 찬다
  expect(fitLines({ xHeight: 50, ascent: 75, descent: 25 })).toEqual({ size: 80, top: 16, mid: 36, bottom: 96 })
  // 내림획이 긴 글꼴은 내림획이 크기를 정한다
  expect(fitLines({ xHeight: 40, ascent: 80, descent: 60 }).size).toBe(50)
  expect(fitLines({ xHeight: 0, ascent: 0, descent: 0 })).toEqual({ size: 75, top: 16, mid: 46, bottom: 98 })
})

test('일본어 글씨체는 모두 글꼴이 있고, 모르는 값은 교과서체', () => {
  expect(JA_FONTS.every(f => f.family)).toBe(true)
  expect(jaFontOf('syuku').family).toBe('Yuji Syuku')
  expect(jaFontOf('brush').id).toBe('klee')
})
