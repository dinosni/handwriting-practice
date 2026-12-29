import type { XY } from '../types.ts'
import { decompose, isSyllable, pieces as composed, type Box, type Piece } from './compose.ts'
import { jamoStrokes } from './jamo.ts'

export type Part = { label: '첫소리' | '가운뎃소리' | '받침' | '자모'; jamo: string; from: number; to: number }
export type Layout = { strokes: XY[][]; parts: Part[] }
export type Glyph = { char: string; layouts: Layout[] }

const SINGLE: Box = [20, 20, 60, 60]
const SINGLES = [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ']

const cho = (jamo: string, box: Box, variant?: Piece['variant']): Piece => ({ label: '첫소리', jamo, variant, box })
const jung = (jamo: string, box: Box): Piece => ({ label: '가운뎃소리', jamo, box })
const jong = (jamo: string, box: Box): Piece => ({ label: '받침', jamo, box })

/** 1단계에서 손으로 맞춘 8음절. 모은 시험 기록을 다시 채점하므로 바꾸지 않는다. */
const TUNED: Record<string, Piece[]> = {
  '가': [cho('ㄱ', [12, 18, 44, 58], 'side'), jung('ㅏ', [46, 10, 48, 80])],
  '나': [cho('ㄴ', [12, 22, 42, 52]), jung('ㅏ', [46, 10, 48, 80])],
  '다': [cho('ㄷ', [12, 22, 42, 52]), jung('ㅏ', [46, 10, 48, 80])],
  '소': [cho('ㅅ', [22, 10, 56, 44]), jung('ㅗ', [10, 40, 80, 60])],
  '우': [cho('ㅇ', [24, 8, 52, 46]), jung('ㅜ', [10, 38, 80, 56])],
  '한': [cho('ㅎ', [10, 8, 46, 52]), jung('ㅏ', [46, 6, 48, 58]), jong('ㄴ', [18, 62, 68, 30])],
  '글': [cho('ㄱ', [18, 8, 64, 34], 'top'), jung('ㅡ', [8, 36, 84, 20]), jong('ㄹ', [18, 58, 64, 36])],
  '몸': [cho('ㅁ', [24, 6, 52, 30]), jung('ㅗ', [8, 30, 84, 34]), jong('ㅁ', [24, 62, 52, 32])],
}

export const GLYPH_CHARS: string[] = [...SINGLES, ...Object.keys(TUNED)]

const place = (strokes: XY[][], [x, y, w, h]: Box): XY[][] =>
  strokes.map(stroke => stroke.map(([u, v]) => [x + (u * w) / 100, y + (v * h) / 100]))

function build(char: string, list: Piece[], alternate: boolean): Layout {
  const strokes: XY[][] = []
  const parts: Part[] = []
  for (const piece of list) {
    const from = strokes.length
    strokes.push(...place(jamoStrokes(piece.jamo, piece.variant, alternate), piece.box))
    // 겹모음은 두 조각이지만 하나의 가운뎃소리다
    const last = parts[parts.length - 1]
    if (last && last.label === piece.label) {
      last.to = strokes.length
      last.jamo = decompose(char).jung
    } else {
      parts.push({ label: piece.label, jamo: piece.jamo, from, to: strokes.length })
    }
  }
  return { strokes, parts }
}

/** 획 데이터가 있어 채점할 수 있는 글자 */
export function hasGlyph(char: string): boolean {
  return isSyllable(char) || SINGLES.includes(char)
}

export function getGlyph(char: string): Glyph {
  const list: Piece[] | undefined =
    TUNED[char] ??
    (isSyllable(char) ? composed(char) : SINGLES.includes(char) ? [{ label: '자모', jamo: char, box: SINGLE }] : undefined)
  if (!list) throw new Error(`획 데이터가 없는 글자: ${char}`)
  const layouts = [build(char, list, false)]
  const alternate = list.some(piece => jamoStrokes(piece.jamo).length !== jamoStrokes(piece.jamo, undefined, true).length)
  if (alternate) layouts.push(build(char, list, true))
  return { char, layouts }
}
