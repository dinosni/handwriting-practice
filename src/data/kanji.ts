import type { XY } from '../types.ts'

/**
 * 일본어 획순 자료(KanjiVG, CC BY-SA 3.0)의 압축을 푼다. 획은 빈칸으로 나뉘고, 점은 36진수 두 자리씩 x·y이며
 * 값은 109칸 좌표의 두 배다. 자료는 scripts/kanji.ts로 만든다.
 */
export const readStrokes = (packed: string): XY[][] => packed.split(' ').map(stroke =>
  (stroke.match(/..../g) ?? []).map(point => [point.slice(0, 2), point.slice(2)].map(v => (Number.parseInt(v, 36) * 100) / 218) as XY))

/** 문구에 쓰는 글자가 먼저고, 드문 한자는 뒤로 갈수록 있을 때만 받는다 */
const FILES = [() => import('./strokes-ja.ts'), () => import('./strokes-ja-more.ts'), () => import('./strokes-ja-rare.ts')]

/** 글에 나온 글자의 획. 자료에 없는 글자는 빠진다 */
export async function japaneseStrokes(chars: string[]): Promise<Map<string, XY[][]>> {
  const found = new Map<string, XY[][]>()
  const letters = chars.filter(c => /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー々]/u.test(c))
  for (const load of FILES) {
    const left = letters.filter(c => !found.has(c))
    if (!left.length) break
    const { STROKES } = await load()
    for (const c of left) if (Object.hasOwn(STROKES, c)) found.set(c, readStrokes(STROKES[c]))
  }
  // 글에 나온 차례대로
  return new Map(letters.flatMap(c => (found.has(c) ? [[c, found.get(c)!] as const] : [])))
}
