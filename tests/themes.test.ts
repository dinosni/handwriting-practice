import { expect, test } from 'vitest'
import { AUDIENCES } from '../src/audience.ts'
import { ENGLISH, JAPANESE, PHRASES } from '../src/data/phrases.ts'
import { CATEGORIES, categoryOf, inCategories } from '../src/practice/themes.ts'

test('모든 글의 테마는 한 묶음에 들어간다', () => {
  for (const p of [...PHRASES, ...ENGLISH, ...JAPANESE]) expect(() => categoryOf(p.theme)).not.toThrow()
  const themes = CATEGORIES.flatMap(c => c.themes as readonly string[])
  expect(new Set(themes).size).toBe(themes.length)
})
test('고른 묶음의 글만 남기고, 고르지 않으면 모두 나온다', () => {
  const list = [{ theme: '일상' }, { theme: '동물' }, { theme: '명언' }]
  expect(inCategories(list, [])).toEqual(list)
  expect(inCategories(list, ['nature', 'sayings'])).toEqual([{ theme: '동물' }, { theme: '명언' }])
})
test('단계는 난이도일 뿐이라, 어느 단계에서 어느 묶음을 골라도 글이 있다', () => {
  for (const [language, list] of Object.entries({ ko: PHRASES, en: ENGLISH, ja: JAPANESE }))
    for (const { id: audience } of AUDIENCES)
      for (const { id } of CATEGORIES)
        expect([language, audience, id, inCategories(list.filter(p => p.audience === audience), [id]).length >= 8]).toEqual([language, audience, id, true])
})
