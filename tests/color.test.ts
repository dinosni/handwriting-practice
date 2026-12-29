import { expect, test } from 'vitest'
import { hexToRgb, hsvToRgb, rgbToHex, rgbToHsv } from '../src/ink/color.ts'

test('스펙트럼의 색조·채도·밝기를 RGB로 바꾼다', () => {
  expect(hsvToRgb(0, 1, 1)).toEqual([255, 0, 0])
  expect(hsvToRgb(120, 1, 1)).toEqual([0, 255, 0])
  expect(hsvToRgb(240, 1, 0.5)).toEqual([0, 0, 128])
  expect(hsvToRgb(360, 1, 1)).toEqual([255, 0, 0])
  expect(hsvToRgb(200, 0, 1)).toEqual([255, 255, 255])
  expect(rgbToHsv(0, 0, 255)).toEqual([240, 1, 1])
  expect(rgbToHsv(0, 0, 0)).toEqual([0, 0, 0])
})

test('RGB로 바꿨다가 돌아와도 같은 색', () => {
  for (const hex of ['#222222', '#1a3fa0', '#c62828', '#2e7d32', '#6a1b9a', '#fedcba', '#000000', '#ffffff']) {
    expect(rgbToHex(...hsvToRgb(...rgbToHsv(...hexToRgb(hex))))).toBe(hex)
  }
})

test('RGB 칸에 넣은 값은 0~255로 맞춘다', () => {
  expect(rgbToHex(255, 0, 16)).toBe('#ff0010')
  expect(rgbToHex(300, -5, Number.NaN)).toBe('#ff0000')
  expect(rgbToHex(12.6, 0, 0)).toBe('#0d0000')
})
