import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { getGlyph } from '../src/data/glyphs.ts'
import { PHRASES } from '../src/data/phrases.ts'
import { phrase, syllables } from '../src/practice/input-text.ts'

/** 문구모음.md의 한글 표에서 번호와 문구를 읽는다. 일상·학교·편지·업무 표는 문구가 넷째 칸이다. */
function collection(): Map<string, string> {
  const rows = readFileSync(new URL('../문구모음.md', import.meta.url), 'utf8').split(/\r?\n/).filter(l => /^\| K\d{3} /.test(l))
  return new Map(rows.map(row => {
    const cells = row.split('|').slice(1, -1).map(c => c.trim())
    const text = Number(cells[0].slice(1)) >= 15 ? cells[3] : cells[2]
    return [cells[0], text.replaceAll(' / ', ' ').replace('(중략) ', '').replace(/ ✎$/, '')]
  }))
}

test('문구모음의 한글 26개와 글자 하나 다르지 않다', () => {
  expect(new Map(PHRASES.map(p => [p.id, p.text]))).toEqual(collection())
  expect(PHRASES).toHaveLength(26)
})
test('길이별로 낱말 7, 문장 11, 짧은 글 8', () => {
  const count = (level: string) => PHRASES.filter(p => p.level === level).length
  expect([count('word'), count('sentence'), count('passage')]).toEqual([7, 11, 8])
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
