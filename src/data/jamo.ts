import type { XY } from '../types.ts'

/** 맨 위에서 시작해 화면상 반시계 방향으로 도는 닫힌 원 */
function circle(cx: number, cy: number, r: number): XY[] {
  return Array.from({ length: 33 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 32
    return [cx - r * Math.sin(a), cy - r * Math.cos(a)]
  })
}

/** "10,15 85,15" → 점 목록 */
const s = (points: string): XY[] => points.split(' ').map(p => p.split(',').map(Number) as XY)

const stem = s('40,0 40,100')
const post = s('60,0 60,100')
const floor = s('0,60 100,60')
const roof = s('0,40 100,40')

/** 자모 상자 안 0~100 좌표. 배열 순서가 획순, 점 순서가 방향이다. */
export const JAMO = {
  'ㄱ': [s('10,15 85,15 80,85')],
  'ㄱ.side': [s('10,12 90,12 85,45 60,75 25,100')],
  'ㄱ.top': [s('10,15 85,15 85,90')],
  'ㄴ': [s('15,10 15,85 90,85')],
  'ㄷ': [s('18,15 85,15'), s('18,15 18,85 90,85')],
  'ㄹ': [s('15,10 85,10 85,50'), s('15,50 85,50'), s('15,50 15,90 90,90')],
  'ㅁ': [s('18,15 18,85'), s('18,15 82,15 82,85'), s('18,85 82,85')],
  'ㅂ': [s('20,10 20,90'), s('80,10 80,90'), s('20,50 80,50'), s('20,90 80,90')],
  'ㅅ': [s('50,10 38,50 10,90'), s('43,40 65,68 90,90')],
  'ㅇ': [circle(50, 50, 40)],
  'ㅈ': [s('15,15 85,15 55,50 10,90'), s('52,53 90,90')],
  'ㅊ': [s('38,2 62,2'), s('15,22 85,22 55,55 10,92'), s('52,58 90,92')],
  'ㅋ': [s('12,15 85,15 75,90'), s('14,50 80,50')],
  'ㅋ.side': [s('10,12 90,12 85,45 60,75 25,100'), s('14,48 84,48')],
  'ㅋ.top': [s('12,15 85,15 85,90'), s('14,50 85,50')],
  'ㅌ': [s('18,12 85,12'), s('18,48 80,48'), s('18,12 18,88 90,88')],
  'ㅍ': [s('12,15 88,15'), s('35,15 35,85'), s('65,15 65,85'), s('8,85 92,85')],
  'ㅎ': [s('40,5 60,5'), s('15,27 85,27'), circle(50, 69, 25)],
  'ㅏ': [stem, s('40,50 75,50')],
  'ㅑ': [stem, s('40,35 75,35'), s('40,65 75,65')],
  'ㅓ': [s('25,50 60,50'), post],
  'ㅕ': [s('25,35 60,35'), s('25,65 60,65'), post],
  'ㅗ': [s('50,25 50,60'), floor],
  'ㅛ': [s('35,25 35,60'), s('65,25 65,60'), floor],
  'ㅜ': [roof, s('50,40 50,90')],
  'ㅠ': [roof, s('35,40 35,90'), s('65,40 65,90')],
  'ㅡ': [s('0,50 100,50')],
  'ㅣ': [s('50,0 50,100')],
  'ㅐ': [s('30,5 30,95'), s('30,50 70,50'), s('70,0 70,100')],
  'ㅒ': [s('30,5 30,95'), s('30,35 70,35'), s('30,65 70,65'), s('70,0 70,100')],
  'ㅔ': [s('10,50 40,50'), s('40,5 40,95'), s('70,0 70,100')],
  'ㅖ': [s('10,35 40,35'), s('10,65 40,65'), s('40,5 40,95'), s('70,0 70,100')],
  // 겹모음의 세로 부분. ㅓ·ㅔ의 짧은 획은 ㅜ 아래에 온다.
  'ㅐ.mixed': [s('40,5 40,95'), s('40,50 70,50'), s('70,0 70,100')],
  'ㅓ.mixed': [s('25,82 60,82'), post],
  'ㅔ.mixed': [s('5,82 40,82'), s('40,5 40,95'), s('70,0 70,100')],
} satisfies Record<string, XY[][]>

export type JamoKey = keyof typeof JAMO

/** 함께 인정하는 필순 */
export const ALTERNATES: Partial<Record<JamoKey, XY[][]>> = {
  'ㅈ': [s('15,15 85,15'), s('50,15 40,55 10,90'), s('48,45 90,90')],
  'ㅊ': [s('38,2 62,2'), s('15,22 85,22'), s('50,22 40,60 10,92'), s('48,52 90,92')],
}

/** 자모 두 개를 좌우로 붙여 만드는 쌍자음·겹받침 */
const PAIRS: Record<string, string> = {
  'ㄲ': 'ㄱㄱ', 'ㄸ': 'ㄷㄷ', 'ㅃ': 'ㅂㅂ', 'ㅆ': 'ㅅㅅ', 'ㅉ': 'ㅈㅈ',
  'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ',
  'ㄽ': 'ㄹㅅ', 'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ',
}

/** 왼쪽 자모를 다 쓰고 오른쪽을 쓴다 */
export function pair(left: XY[][], right: XY[][]): XY[][] {
  const half = (strokes: XY[][], from: number): XY[][] => strokes.map(stroke => stroke.map(([x, y]) => [from + x * 0.48, y]))
  return [...half(left, 0), ...half(right, 52)]
}

/** 위치: 세로모음 옆(side), 가로모음 위·받침(top), 겹모음의 세로 부분(mixed) */
export type Variant = 'side' | 'top' | 'mixed'

export function jamoStrokes(jamo: string, variant?: Variant, alternate = false): XY[][] {
  if (PAIRS[jamo]) {
    const [left, right] = [...PAIRS[jamo]].map(part => jamoStrokes(part, variant, alternate))
    return pair(left, right)
  }
  const shapes: Record<string, XY[][] | undefined> = JAMO
  const strokes = (alternate ? ALTERNATES[jamo as JamoKey] : undefined) ?? shapes[`${jamo}.${variant}`] ?? shapes[jamo]
  if (!strokes) throw new Error(`획 데이터가 없는 자모: ${jamo}`)
  return strokes
}
