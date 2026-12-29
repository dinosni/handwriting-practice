import { expect, test } from 'vitest'
import { pickNext } from '../src/practice/pick.ts'

const pool = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
const pick = (done: string[], includeDone = false, current?: string, random = () => 0) =>
  pickNext(pool, new Set(done), includeDone, current, random)?.id ?? null

test('완료하지 않은 글 중에서 무작위로 고른다', () => {
  expect(pick([])).toBe('a')
  expect(pick([], false, undefined, () => 0.99)).toBe('c')
  expect(pick(['a', 'b'])).toBe('c')
})
test('모두 완료하면 고를 것이 없고, 다시 나오기를 켜면 다시 고른다', () => {
  expect(pick(['a', 'b', 'c'])).toBeNull()
  expect(pick(['a', 'b', 'c'], true)).toBe('a')
})
test('방금 본 글은 다른 것이 있으면 다시 나오지 않는다', () => {
  expect(pick([], false, 'a')).toBe('b')
  expect(pick(['b', 'c'], false, 'a')).toBe('a')
})
