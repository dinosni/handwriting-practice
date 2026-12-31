import { expect, test } from 'vitest'
import { THRESHOLDS } from '../src/grade/thresholds.ts'
import { INK_COLORS } from '../src/ink/pens.ts'
import { CELL_SIZES, cellSize, stepCell } from '../src/page/size.ts'

test('수준마다 기본 칸 크기가 다르고, 고른 크기가 우선한다', () => {
  expect(cellSize({ audience: 'child', cell: null })).toBe(80)
  expect(cellSize({ audience: 'elementary', cell: null })).toBe(65)
  expect(cellSize({ audience: 'secondary', cell: null })).toBe(55)
  expect(cellSize({ audience: 'adult', cell: null })).toBe(55)
  expect(cellSize({ audience: 'child', cell: 45 })).toBe(45)
})
test('칸 크기는 한 단계씩 바뀌고 끝에서 멈춘다', () => {
  expect(CELL_SIZES).toEqual([45, 55, 65, 80, 100])
  expect(stepCell(55, 1)).toBe(65)
  expect(stepCell(55, -1)).toBe(45)
  expect(stepCell(45, -1)).toBe(45)
  expect(stepCell(100, 1)).toBe(100)
})
test('청소년 기준은 아동과 성인 사이', () => {
  expect(THRESHOLDS.teen).toEqual({ shape: 10, size: [0.7, 1.3], center: 15, tilt: 10, part: 0.7, strokes: 1, gap: 7 })
  expect(THRESHOLDS.child.shape).toBe(12)
  expect(THRESHOLDS.general.shape).toBe(8)
})
test('글씨 색은 검정이 먼저이고 다섯 가지', () => {
  expect(INK_COLORS.map(c => c.name)).toEqual(['검정', '파랑', '빨강', '초록', '보라'])
  expect(INK_COLORS[0].value).toBe('#222222')
})
