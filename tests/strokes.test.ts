import { expect, test } from 'vitest'
import { japaneseStrokes } from '../src/data/kanji.ts'
import { letterStrokes } from '../src/data/letters.ts'
import { ENGLISH, JAPANESE } from '../src/data/phrases.ts'

test('영어 알파벳과 숫자에 모두 획순이 있고 4선 안에 든다', () => {
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') {
    const strokes = letterStrokes(c)!
    expect([c, strokes?.length > 0]).toEqual([c, true])
    for (const [x, y] of strokes.flat()) expect([c, x >= 10 && x <= 90 && y >= 14 && y <= 98]).toEqual([c, true])
    for (const s of strokes) expect(s.length).toBeGreaterThan(1)
  }
  expect(letterStrokes('constructor')).toBeUndefined()
  expect(letterStrokes('!')).toBeUndefined()
})
test('영어 획수는 학교에서 가르치는 인쇄체와 같다', () => {
  const count = (s: string) => [...s].map(c => letterStrokes(c)!.length).join('')
  expect(count('ABCDEFGHIJKLMNOPQRSTUVWXYZ')).toBe('32124313312122122212111221')
  expect(count('abcdefghijklmnopqrstuvwxyz')).toBe('11111211222111111112111221')
})
test('영어 글의 모든 글자에 획순이 있다', () => {
  const letters = new Set(ENGLISH.flatMap(p => [...p.text.replace(/[^A-Za-z0-9]/g, '')]))
  expect([...letters].filter(c => !letterStrokes(c))).toEqual([])
})
test('일본어 획수가 맞다', async () => {
  const wanted = { あ: 3, き: 4, ア: 2, が: 5, ー: 1, 々: 3, 一: 1, 永: 5, 必: 5, 右: 5, 左: 5, 学: 8, 飛: 9, 書: 10, 鬱: 29 } // 鬱은 드문 한자라 따로 받는다
  const strokes = await japaneseStrokes(Object.keys(wanted))
  expect(Object.fromEntries([...strokes].map(([c, s]) => [c, s.length]))).toEqual(wanted)
})
test('일본어 글의 모든 가나와 한자에 획순이 있고 좌표가 칸 안이다', async () => {
  const chars = [...new Set(JAPANESE.flatMap(p => [...(p.text.match(/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー々]/gu) ?? [])]))]
  const strokes = await japaneseStrokes(chars)
  expect(chars.filter(c => !strokes.has(c))).toEqual([])
  for (const [c, all] of strokes) for (const s of all) expect([c, s.length > 1 && s.flat().every(v => v >= 0 && v <= 100)]).toEqual([c, true])
})
