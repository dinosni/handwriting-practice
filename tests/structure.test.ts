import { expect, test } from 'vitest'
import { ENGLISH, JAPANESE, PHRASES, type Phrase } from '../src/data/phrases.ts'
import { parseStructure } from '../src/practice/structure.ts'

test('성분[조각]을 문장별로 읽고, 괄호 밖의 말은 덧붙임으로 둔다', () => {
  expect(parseStructure('S[I] V[see] O[a cat] (3형식) // M(시간 부사절)[when it rains]')).toEqual([
    { chunks: [['S', 'I'], ['V', 'see'], ['O', 'a cat']], note: '(3형식)' },
    { chunks: [['M(시간 부사절)', 'when it rains']], note: '' },
  ])
})

const letters = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, '')
const LANGUAGES: [string, Phrase[], RegExp][] = [
  ['한글', PHRASES, /^(주어|서술어|목적어|보어|관형어|부사어|독립어)(\(.+\))?$/],
  ['영어', ENGLISH, /^((S|V|O|IO|DO|C|OC|M)'?|접|호|감)(\(.+\))?$/],
  ['일본어', JAPANESE, /^(주어|서술어|목적어|보어|수식어|접속어|독립어)(\(.+\))?$/],
]

for (const [language, list, roles] of LANGUAGES) {
  test(`${language} 문장과 짧은 글에는 구문 분석이 있다`, () => {
    expect(list.filter(p => p.level !== 'word' && !p.structure).map(p => p.id)).toEqual([])
  })
  test(`${language} 구문 분석의 조각을 이으면 원문이 되고, 성분 이름이 바르다`, () => {
    const wrong = list.filter(p => p.structure).flatMap(p => {
      const chunks = parseStructure(p.structure!).flatMap(s => s.chunks)
      const joined = letters(chunks.map(([, text]) => text).join(''))
      const bad = chunks.map(([role]) => role).filter(role => !roles.test(role))
      return joined === letters(p.text) && !bad.length ? [] : [`${p.id} ${bad.join(' ')} ${joined}`]
    })
    expect(wrong).toEqual([])
  })
}
