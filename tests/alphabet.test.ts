import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { layoutLines } from '../src/page/lines.ts'
import { ALPHABET } from '../src/practice/alphabet.ts'

test('영어 알파벳 칸은 대문자 26자와 소문자 26자다', () => {
  expect(ALPHABET.map(([name]) => name)).toEqual(['대문자', '소문자'])
  const [upper, lower] = ALPHABET.map(([, letters]) => letters)
  expect(upper.join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ')
  expect(lower.join('')).toBe('abcdefghijklmnopqrstuvwxyz')
})
test('글자 하나를 고르면 줄마다 한 번씩 다섯 번 써 본다', () => {
  const [page] = layoutLines(['a'], { measure: () => 40, space: 20 }, 600, 8, 'trace')
  const written = page.filter(b => b.char === 'a')
  expect(written.length).toBe(5)
  expect(new Set(written.map(b => b.y)).size).toBe(5)
})
test('알파벳 칸은 영어를 고른 목록에 나오고, 누르면 그 글자를 연다', () => {
  const app = readFileSync(new URL('../src/ui/app.ts', import.meta.url), 'utf8')
  const block = app.slice(app.indexOf("...(lang() === 'en' ?"))
  expect(block).toContain("t('알파벳')")
  expect(block.slice(0, 600)).toContain('open(c)')
})
