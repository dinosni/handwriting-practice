import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { getGlyph } from '../src/data/glyphs.ts'
import { PHRASES } from '../src/data/phrases.ts'
import { phrase, syllables } from '../src/practice/input-text.ts'

/** 문구모음.md의 한글 표. 테마는 바로 위의 ### 제목, 칸은 번호·단계·문구·출처·쓰기 포인트 */
function collection() {
  const levels = { 1: 'word', 2: 'sentence', 3: 'passage' } as Record<string, string>
  let theme = ''
  return readFileSync(new URL('../문구모음.md', import.meta.url), 'utf8').split(/\r?\n/).flatMap(line => {
    if (line.startsWith('### ')) theme = line.slice(4).trim()
    if (!/^\| K\d{3} /.test(line)) return []
    const [id, level, text] = line.split('|').slice(1, -1).map(c => c.trim())
    return [{ id, level: levels[level], theme, text: text.replaceAll(' / ', ' ').replaceAll('(중략) ', '') }]
  })
}
const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id)

test('문구모음의 한글 문구와 글자 하나 다르지 않다', () => {
  expect([...PHRASES].sort(byId)).toEqual(collection().sort(byId))
})
test('길이별로 낱말 100, 문장 100, 짧은 글 40', () => {
  const count = (level: string) => PHRASES.filter(p => p.level === level).length
  expect([count('word'), count('sentence'), count('passage')]).toEqual([100, 100, 40])
})
test('번호와 글은 겹치지 않는다', () => {
  expect(new Set(PHRASES.map(p => p.id)).size).toBe(PHRASES.length)
  expect(new Set(PHRASES.map(p => p.text)).size).toBe(PHRASES.length)
})
test('완료 표시는 번호로 남으므로 처음 문구의 번호를 바꾸지 않는다', () => {
  const text = (id: string) => PHRASES.find(p => p.id === id)!.text
  expect(text('K001')).toBe('티끌 모아 태산')
  expect(text('K011').startsWith('산허리는 온통')).toBe(true)
  expect(text('K026').startsWith('회의 결과를')).toBe(true)
})
test('낱말은 짧고 짧은 글은 문장보다 길다', () => {
  for (const p of PHRASES) {
    const length = syllables(p.text).length
    if (p.level === 'word') expect(length, p.text).toBeLessThanOrEqual(10)
    if (p.level === 'passage') expect(length, p.text).toBeGreaterThanOrEqual(30)
  }
})
test('모든 문구는 그대로 연습할 수 있고 음절은 채점할 수 있다', () => {
  for (const p of PHRASES) {
    expect(phrase(p.text)).toBe(p.text)
    for (const c of syllables(p.text)) expect(() => getGlyph(c)).not.toThrow()
  }
})

test('문장 부호·숫자·영어는 남기고 빈칸만 정리한다', () => {
  expect(phrase('  티끌,  모아\n태산! abc 12 ')).toBe('티끌, 모아 태산! abc 12')
})
test('풀어 쓴 한글(NFD)도 읽는다', () => {
  expect(syllables('가나'.normalize('NFD'))).toEqual(['가', '나'])
})
test('200자까지', () => {
  expect([...phrase('가'.repeat(300))]).toHaveLength(200)
  expect(phrase('가 '.repeat(300)).endsWith('가')).toBe(true)
})
test('연습할 한글이 없으면 음절이 없다', () => {
  expect(syllables('ㅋㅋ abc')).toEqual([])
  expect(syllables('')).toEqual([])
})
