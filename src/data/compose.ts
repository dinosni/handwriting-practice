import type { Part } from './glyphs.ts'
import type { Variant } from './jamo.ts'

export type Box = [x: number, y: number, w: number, h: number]
export type Piece = { label: Part['label']; jamo: string; variant?: Variant; box: Box }

const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ']
const JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ']
const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']

const HORIZONTAL = 'ㅗㅛㅜㅠㅡ'
/** 겹모음: 가로 부분을 먼저, 세로 부분을 나중에 쓴다 */
const MIXED: Record<string, string> = { 'ㅘ': 'ㅗㅏ', 'ㅙ': 'ㅗㅐ', 'ㅚ': 'ㅗㅣ', 'ㅝ': 'ㅜㅓ', 'ㅞ': 'ㅜㅔ', 'ㅟ': 'ㅜㅣ', 'ㅢ': 'ㅡㅣ' }

type Shape = 'vertical' | 'horizontal' | 'mixed'

const BOXES: Record<`${Shape}-${'open' | 'closed'}`, { cho: Box; jung: Box; jungV?: Box; jong?: Box }> = {
  'vertical-open': { cho: [12, 18, 44, 58], jung: [46, 10, 48, 80] },
  'horizontal-open': { cho: [20, 10, 60, 44], jung: [10, 40, 80, 56] },
  'mixed-open': { cho: [10, 14, 46, 40], jung: [6, 44, 60, 40], jungV: [48, 10, 46, 80] },
  'vertical-closed': { cho: [10, 8, 46, 48], jung: [46, 6, 48, 54], jong: [18, 62, 68, 30] },
  'horizontal-closed': { cho: [22, 6, 56, 32], jung: [8, 30, 84, 34], jong: [20, 64, 60, 30] },
  'mixed-closed': { cho: [10, 6, 44, 34], jung: [6, 32, 60, 32], jungV: [48, 4, 46, 58], jong: [18, 66, 66, 28] },
}

export function isSyllable(char: string): boolean {
  return char.length === 1 && char >= '가' && char <= '힣'
}

export function decompose(char: string): { cho: string; jung: string; jong: string } {
  const code = char.charCodeAt(0) - 0xac00
  return { cho: CHO[Math.floor(code / 588)], jung: JUNG[Math.floor((code % 588) / 28)], jong: JONG[code % 28] }
}

/** 음절을 쓰는 순서대로 자모와 상자로 나눈다 */
export function pieces(char: string): Piece[] {
  const { cho, jung, jong } = decompose(char)
  const shape: Shape = MIXED[jung] ? 'mixed' : HORIZONTAL.includes(jung) ? 'horizontal' : 'vertical'
  const box = BOXES[`${shape}-${jong ? 'closed' : 'open'}`]
  const out: Piece[] = [{ label: '첫소리', jamo: cho, variant: shape === 'vertical' ? 'side' : 'top', box: box.cho }]
  if (MIXED[jung]) {
    const [across, down] = [...MIXED[jung]]
    out.push(
      { label: '가운뎃소리', jamo: across, box: box.jung },
      { label: '가운뎃소리', jamo: down, variant: 'mixed', box: box.jungV! },
    )
  } else {
    out.push({ label: '가운뎃소리', jamo: jung, box: box.jung })
  }
  if (jong) out.push({ label: '받침', jamo: jong, variant: 'top', box: box.jong! })
  return out
}
