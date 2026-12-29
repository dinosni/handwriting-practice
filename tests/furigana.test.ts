import { expect, test } from 'vitest'
import { JAPANESE } from '../src/data/phrases.ts'
import { charKey, furiganaBoxes, parseRuby, RUBY, RUBY_KEY } from '../src/page/furigana.ts'
import { createInk } from '../src/page/ink.ts'
import { layoutPages, unjudged } from '../src/page/layout.ts'
import { tracePage } from '../src/page/trace.ts'

test('한자[읽기]에서 원문과 한자 묶음의 자리를 읽는다', () => {
  expect(parseRuby('今日[きょう]は花[はな]')).toEqual({
    text: '今日は花',
    groups: [{ start: 0, length: 2, reading: 'きょう' }, { start: 3, length: 1, reading: 'はな' }],
  })
  expect(parseRuby('ねこ')).toEqual({ text: 'ねこ', groups: [] })
})

const boxes = (value: string, cols: number, rows: number, mode: 'trace' | 'copy' = 'trace') =>
  furiganaBoxes(layoutPages(parseRuby(value).text, cols, rows, mode)[0], parseRuby(value))
/** [x, y, 읽기, 걸친 칸 수] */
const readings = (list: ReturnType<typeof boxes>) => list.filter(b => b.furigana && b.char).map(b => [b.x, b.y, b.char, b.furigana])

test('줄마다 위에 후리가나 띠가 있고, 글자 칸은 그만큼 내려간다', () => {
  const list = boxes('花[はな]が', 2, 2)
  const pitch = 100 + RUBY
  const chars = list.filter(b => !b.furigana)
  expect(chars.map(b => [b.x, b.y, b.h, b.char])).toEqual([
    [0, RUBY, 100, '花'], [100, RUBY, 100, 'が'], [0, pitch + RUBY, 100, '花'], [100, pitch + RUBY, 100, 'が'],
  ])
  // 띠는 칸마다 하나라서, 어디에 써도 그 칸의 글자를 따라다닌다
  const bands = list.filter(b => b.furigana)
  expect(bands.map(b => [b.x, b.y, b.h, b.kind])).toEqual([[0, 0, RUBY, 'ruby'], [100, 0, RUBY, 'ruby'], [0, pitch, RUBY, 'ruby'], [100, pitch, RUBY, 'ruby']])
  expect(bands.map(b => b.key)).toEqual(chars.map(b => RUBY_KEY + b.key))
  expect(bands.map(b => charKey(b.key))).toEqual(chars.map(b => b.key))
  expect(readings(list)).toEqual([[0, 0, 'はな', 1], [0, pitch, 'はな', 1]])
})
test('여러 글자에 걸친 읽기는 묶음 위에 한 번, 줄이 바뀌면 나눠 적는다', () => {
  expect(readings(boxes('今日[きょう]は', 4, 1))).toEqual([[0, 0, 'きょう', 2]])
  expect(readings(boxes('は図書館[としょかん]', 3, 2))).toEqual([[100, 0, 'としょ', 2], [0, 100 + RUBY, 'かん', 1]])
})
test('보고 쓰기의 본보기 줄 후리가나는 본보기라 쓰지 않는다', () => {
  const list = boxes('花[はな]', 2, 4, 'copy').filter(b => b.furigana && b.y === 0)
  expect(list.map(b => b.kind)).toEqual(['model', 'model'])
})
test('후리가나에 쓴 획은 채점과 완료 판정에 넣지 않는다', () => {
  const list = boxes('花[はな]', 1, 1)
  const ink = createInk()
  for (const b of list) ink.add(b.key, [{ x: 10, y: 10, p: 0.5, tilt: 0, t: 0 }, { x: 80, y: 30, p: 0.5, tilt: 0, t: 8 }])
  const results = tracePage(list, ink, 'general', () => new Uint8Array(10_000).fill(1))
  expect([...results.keys()]).toEqual(list.filter(b => b.kind === 'write').map(b => b.key))
  expect(unjudged('花', [RUBY_KEY])).toBe(1)
})

const bare = (value: string) => value
  .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))
  .replace(/[^\p{L}\p{N}ー]/gu, '')
/** 옛 맞춤법이라 원문의 가나와 읽기가 다른 글 */
const OLD_KANA = ['J008', 'J187', 'J210']

test('한자가 있는 일본어 글에는 후리가나가 있고, 원문·읽기와 맞는다', () => {
  const wrong = JAPANESE.filter(p => /\p{Script=Han}/u.test(p.text)).flatMap(p => {
    if (!p.ruby) return [`${p.id} 없음`]
    const { text, groups } = parseRuby(p.ruby)
    if (text !== p.text) return [`${p.id} 원문과 다름: ${text}`]
    const chars = [...text]
    const covered = new Set(groups.flatMap(g => Array.from({ length: g.length }, (_, i) => g.start + i)))
    if (chars.some((c, i) => /\p{Script=Han}/u.test(c) && !covered.has(i))) return [`${p.id} 읽기 없는 한자`]
    if (OLD_KANA.includes(p.id)) return []
    for (const g of [...groups].reverse()) chars.splice(g.start, g.length, g.reading)
    const spoken = bare(chars.join(''))
    const written = bare(p.reading!.replace(/\[[^\]]*\]/g, ''))
    return spoken === written ? [] : [`${p.id} 읽기와 다름: ${spoken} / ${written}`]
  })
  expect(wrong).toEqual([])
})
