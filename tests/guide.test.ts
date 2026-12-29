import { expect, test } from 'vitest'
import { GLYPH_CHARS, getGlyph } from '../src/data/glyphs.ts'
import { markers, numbered, partial } from '../src/ui/guide.ts'
import type { XY } from '../src/types.ts'

const S: XY[][] = [[[0, 0], [10, 0]], [[0, 5], [0, 15]]]

test('획순 애니메이션은 앞 획부터 길이만큼 보여준다', () => {
  expect(partial(S, 0)).toEqual([])
  expect(partial(S, 4)).toEqual([[[0, 0], [4, 0]]])
  expect(partial(S, 13)).toEqual([S[0], [[0, 5], [0, 8]]])
  expect(partial(S, 99)).toEqual(S)
})

test('획 번호는 서로 가리지 않는다', () => {
  for (const c of GLYPH_CHARS) {
    const at = markers(getGlyph(c).layouts[0].strokes)
    at.forEach(([x, y], i) => at.slice(i + 1).forEach(([u, v]) => expect([c, Math.hypot(x - u, y - v) >= 6]).toEqual([c, true])))
  }
})
test('겹치지 않으면 번호는 시작점에 있다', () => {
  // 두 번째 시작점(0,5)은 첫 번호와 6보다 가까워 획을 따라 한 칸 내려간다
  expect(markers(S)).toEqual([[0, 0], [0, 6]])
  expect(markers([S[0], [[20, 20], [30, 20]]])).toEqual([[0, 0], [20, 20]])
})
test('획이 8개를 넘으면 지금 쓰는 획의 번호만 보인다', () => {
  expect(numbered(8, 3)).toEqual([0, 1, 2])
  expect(numbered(9, 3)).toEqual([2])
  expect(numbered(9, 0)).toEqual([])
})
