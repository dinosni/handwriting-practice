import { expect, test } from 'vitest'
import { advance } from '../src/practice/stages.ts'
import { createStore } from '../src/store.ts'

const memory = () => {
  const data = new Map<string, string>()
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) } as unknown as Storage
}

test('통과하면 다음 단계, 실패하면 그대로', () => {
  expect(advance('watch', false)).toBe('trace')
  expect(advance('trace', true)).toBe('copy')
  expect(advance('copy', false)).toBe('copy')
  expect(advance('copy', true)).toBe('blank')
  expect(advance('blank', true)).toBe('done')
  expect(advance('done', true)).toBe('done')
})
test('기본 설정', () => {
  expect(createStore(null).settings()).toEqual({ level: 'general', leftHanded: false, pen: 'pencil' })
})
test('설정과 익힌 글자는 다시 열어도 남는다', () => {
  const storage = memory()
  const first = createStore(storage)
  first.saveSettings({ level: 'child', leftHanded: true, pen: 'ballpoint' })
  first.markMastered('가'); first.markMastered('가')
  const second = createStore(storage)
  expect(second.settings()).toEqual({ level: 'child', leftHanded: true, pen: 'ballpoint' })
  expect(second.mastered()).toEqual(['가'])
})
test('깨진 저장값이나 저장 실패에도 동작', () => {
  const bad = { getItem: () => '{', setItem: () => { throw new Error('quota') } } as unknown as Storage
  const s = createStore(bad)
  expect(s.mastered()).toEqual([])
  expect(() => s.markMastered('가')).not.toThrow()
  expect(s.mastered()).toEqual(['가'])
})
test('모양이 다른 저장값은 버린다', () => {
  const odd = { getItem: () => '{"level":"x"}', setItem: () => {} } as unknown as Storage
  const s = createStore(odd)
  expect(s.settings().level).toBe('general')
  expect(s.mastered()).toEqual([])
})
