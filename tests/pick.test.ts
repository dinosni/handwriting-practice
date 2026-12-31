import { expect, test } from 'vitest'
import { pickNext, sample } from '../src/practice/pick.ts'

const pool = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
const pick = (done: string[], includeDone = false, recent: string[] = [], random = () => 0) =>
  pickNext(pool, new Set(done), includeDone, recent, random)?.id ?? null

test('완료하지 않은 글 중에서 무작위로 고른다', () => {
  expect(pick([])).toBe('a')
  expect(pick([], false, [], () => 0.99)).toBe('c')
  expect(pick(['a', 'b'])).toBe('c')
})
test('모두 완료하면 고를 것이 없고, 다시 나오기를 켜면 다시 고른다', () => {
  expect(pick(['a', 'b', 'c'])).toBeNull()
  expect(pick(['a', 'b', 'c'], true)).toBe('a')
})
test('방금 본 글은 다른 것이 있으면 다시 나오지 않는다', () => {
  expect(pick([], false, ['a'])).toBe('b')
  expect(pick(['b', 'c'], false, ['a'])).toBe('a')
})
test('요즘 본 글은 절반까지 빼서 같은 글이 금방 되풀이되지 않는다', () => {
  const many = Array.from({ length: 10 }, (_, i) => ({ id: String(i) }))
  const recent: string[] = []
  for (let i = 0; i < 40; i++) {
    const next = pickNext(many, new Set(), false, recent)!.id
    expect(recent.slice(-5)).not.toContain(next)
    recent.push(next)
  }
})
test('무작위로 여러 개를 겹치지 않게 뽑는다', () => {
  expect(new Set(sample([1, 2, 3, 4, 5], 3)).size).toBe(3)
  expect(sample([1, 2], 6).sort()).toEqual([1, 2])
})
