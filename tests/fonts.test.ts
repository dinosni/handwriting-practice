import { expect, test } from 'vitest'
import { fitGlyph, FONTS, fontOf } from '../src/fonts.ts'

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
