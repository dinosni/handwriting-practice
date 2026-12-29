import { expect, test } from 'vitest'
import { bbox, meanDistance, pathLength, resample } from '../src/grade/geometry.ts'

test('resample은 등간격 n개 점을 만든다', () => {
  expect(resample([[0, 0], [10, 0]], 3)).toEqual([[0, 0], [5, 0], [10, 0]])
})
test('길이 0인 획도 n개 점이 된다', () => {
  expect(resample([[4, 4]], 3)).toEqual([[4, 4], [4, 4], [4, 4]])
})
test('bbox는 중심을 준다', () => {
  expect(bbox([[[0, 0]], [[10, 20]]])).toMatchObject({ w: 10, h: 20, cx: 5, cy: 10 })
})
test('길이와 평균 거리', () => {
  expect(pathLength([[0, 0], [3, 4], [3, 10]])).toBe(11)
  expect(meanDistance([[0, 0], [1, 1]], [[0, 2], [1, 5]])).toBe(3)
})
