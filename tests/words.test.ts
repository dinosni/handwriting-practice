import { expect, test } from 'vitest'
import { getGlyph } from '../src/data/glyphs.ts'
import { WORDS } from '../src/data/words.ts'
import { phrase, syllables } from '../src/practice/input-text.ts'

test('한글 음절만 남긴다', () => {
  expect(syllables('티끌 모아, abc 12!')).toEqual(['티', '끌', '모', '아'])
  expect(syllables('ㅋㅋ ㅘ')).toEqual([])
  expect(syllables('')).toEqual([])
})
test('화면에 보일 말은 음절 사이의 다른 글자를 빈칸 하나로 바꾼다', () => {
  expect(phrase('  티끌,모아  abc 태산! ')).toBe('티끌 모아 태산')
})
test('풀어 쓴 한글(NFD)도 읽는다', () => {
  expect(syllables('가나'.normalize('NFD'))).toEqual(['가', '나'])
})
test('앞 20글자까지', () => {
  expect(syllables('가'.repeat(30))).toHaveLength(20)
  expect(syllables('가 '.repeat(30))).toHaveLength(20)
  expect(phrase('가 '.repeat(30))).toBe('가 '.repeat(20).trim())
})
test('낱말 7개는 모두 연습할 수 있다', () => {
  expect(WORDS.map(w => w.id)).toEqual(['K001', 'K005', 'K012', 'K015', 'K018', 'K021', 'K024'])
  for (const w of WORDS) {
    expect(phrase(w.text)).toBe(w.text)
    for (const c of syllables(w.text)) expect(() => getGlyph(c)).not.toThrow()
  }
})
