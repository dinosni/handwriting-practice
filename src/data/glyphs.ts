import type { XY } from '../types.ts'
import { ALTERNATES, JAMO, type JamoKey } from './jamo.ts'

export type Part = { label: '첫소리' | '가운뎃소리' | '받침' | '자모'; jamo: string; from: number; to: number }
export type Layout = { strokes: XY[][]; parts: Part[] }
export type Glyph = { char: string; layouts: Layout[] }

type Box = [x: number, y: number, w: number, h: number]
type Piece = [label: Part['label'], key: JamoKey, box: Box]

const SINGLE: Box = [20, 20, 60, 60]
const SINGLES = [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'] as JamoKey[]

const SYLLABLES: Record<string, Piece[]> = {
  '가': [['첫소리', 'ㄱ.side', [12, 18, 44, 58]], ['가운뎃소리', 'ㅏ', [46, 10, 48, 80]]],
  '나': [['첫소리', 'ㄴ', [12, 22, 42, 52]], ['가운뎃소리', 'ㅏ', [46, 10, 48, 80]]],
  '다': [['첫소리', 'ㄷ', [12, 22, 42, 52]], ['가운뎃소리', 'ㅏ', [46, 10, 48, 80]]],
  '소': [['첫소리', 'ㅅ', [22, 10, 56, 44]], ['가운뎃소리', 'ㅗ', [10, 40, 80, 60]]],
  '우': [['첫소리', 'ㅇ', [24, 8, 52, 46]], ['가운뎃소리', 'ㅜ', [10, 38, 80, 56]]],
  '한': [['첫소리', 'ㅎ', [10, 8, 46, 52]], ['가운뎃소리', 'ㅏ', [46, 6, 48, 58]], ['받침', 'ㄴ', [18, 62, 68, 30]]],
  '글': [['첫소리', 'ㄱ.top', [18, 8, 64, 34]], ['가운뎃소리', 'ㅡ', [8, 36, 84, 20]], ['받침', 'ㄹ', [18, 58, 64, 36]]],
  '몸': [['첫소리', 'ㅁ', [24, 6, 52, 30]], ['가운뎃소리', 'ㅗ', [8, 30, 84, 34]], ['받침', 'ㅁ', [24, 62, 52, 32]]],
}

export const GLYPH_CHARS: string[] = [...SINGLES, ...Object.keys(SYLLABLES)]

const place = (strokes: XY[][], [x, y, w, h]: Box): XY[][] =>
  strokes.map(stroke => stroke.map(([u, v]) => [x + (u * w) / 100, y + (v * h) / 100]))

function compose(pieces: Piece[], pick: (key: JamoKey) => XY[][]): Layout {
  const strokes: XY[][] = []
  const parts = pieces.map(([label, key, box]) => {
    const from = strokes.length
    strokes.push(...place(pick(key), box))
    return { label, jamo: key.split('.')[0], from, to: strokes.length }
  })
  return { strokes, parts }
}

export function getGlyph(char: string): Glyph {
  const pieces: Piece[] | undefined =
    SYLLABLES[char] ?? (SINGLES.includes(char as JamoKey) ? [['자모', char as JamoKey, SINGLE]] : undefined)
  if (!pieces) throw new Error(`획 데이터가 없는 글자: ${char}`)
  const layouts = [compose(pieces, key => JAMO[key])]
  if (pieces.some(([, key]) => ALTERNATES[key])) layouts.push(compose(pieces, key => ALTERNATES[key] ?? JAMO[key]))
  return { char, layouts }
}
