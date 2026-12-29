import { hasGlyph } from '../data/glyphs.ts'
import { pathLength, resample } from '../grade/geometry.ts'
import { MIN_STROKE, TRACE } from '../grade/thresholds.ts'
import { t } from '../i18n.ts'
import { isJapanese } from './chars.ts'
import type { Level, Stroke, XY } from '../types.ts'
import type { Ink } from './ink.ts'
import type { Cell } from './layout.ts'

/** 글꼴 글자 모양의 한 변 픽셀 수. 1픽셀 = 칸 좌표 1 */
export const MASK = 100

export type TraceResult = { cover: number; off: number; passed: boolean; feedback: { message: string }[] }

/** 켜진 픽셀까지의 거리(두 번 훑는 chamfer 근사) */
function distances(mask: Uint8Array, width: number, height: number): Float32Array {
  const out = Float32Array.from(mask, v => (v ? 0 : 1e6))
  const relax = (x: number, y: number, dx: number, dy: number, cost: number) => {
    const u = x + dx
    const v = y + dy
    if (u < 0 || u >= width || v < 0 || v >= height) return
    const d = out[v * width + u] + cost
    if (d < out[y * width + x]) out[y * width + x] = d
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      relax(x, y, -1, 0, 1); relax(x, y, 0, -1, 1); relax(x, y, -1, -1, Math.SQRT2); relax(x, y, 1, -1, Math.SQRT2)
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      relax(x, y, 1, 0, 1); relax(x, y, 0, 1, 1); relax(x, y, 1, 1, Math.SQRT2); relax(x, y, -1, 1, Math.SQRT2)
    }
  }
  return out
}

const pixel = (v: number, size: number) => Math.min(size - 1, Math.max(0, Math.floor(v)))

/**
 * 흐린 글자(mask)와 쓴 획을 견준다. cover는 글자 중 획이 지나간 비율, off는 획 중 글자를 벗어난 비율.
 * 획순은 보지 않는다. 점만 찍었거나 글자 모양이 없으면 null.
 * mask의 크기는 기본이 한 칸이다. keepDots면 다른 획이 있을 때 i의 점 같은 짧은 획도 센다.
 */
export function traceMatch(
  mask: Uint8Array, strokes: Stroke[], level: Level,
  { width = MASK, height = MASK, keepDots = false } = {},
): TraceResult | null {
  const lines = strokes.map(s => s.map(p => [p.x, p.y] as XY))
  const long = lines.filter(line => pathLength(line) >= MIN_STROKE)
  if (!long.length) return null
  // 1칸 좌표마다 한 점: 긴 획이 그만큼 크게 셈해진다
  const points: XY[] = [
    ...long.flatMap(line => resample(line, Math.ceil(pathLength(line)) + 1)),
    ...(keepDots ? lines.filter(line => pathLength(line) < MIN_STROKE).map(line => line[0]) : []),
  ]
  const glyph = [...mask.keys()].filter(i => mask[i])
  if (!glyph.length) return null

  const limit = TRACE[level]
  const toGlyph = distances(mask, width, height)
  const written = new Uint8Array(width * height)
  let outside = 0
  for (const [x, y] of points) {
    const [u, v] = [pixel(x, width), pixel(y, height)]
    // 칸 밖의 점은 가장자리까지의 거리를 더한다
    if (toGlyph[v * width + u] + Math.hypot(x - u - 0.5, y - v - 0.5) > limit.near + 0.71) outside++
    if (x >= 0 && x < width && y >= 0 && y < height) written[v * width + u] = 1
  }
  const toInk = distances(written, width, height)
  const cover = glyph.filter(i => toInk[i] <= limit.reach).length / glyph.length
  const off = outside / points.length

  const feedback = [{ message: t('겹침 {cover}% · 벗어남 {off}%', { cover: Math.round(cover * 100), off: Math.round(off * 100) }) }]
  const short = cover < limit.cover
  const stray = off > limit.off
  if (short || stray) {
    feedback.push({
      message: short && stray ? t('흐린 글자를 벗어났고 다 덮지 못했어요. 선을 따라 천천히 써 보세요.')
        : short ? t('흐린 글자를 다 덮지 못했어요. 빠진 부분이 없는지 보세요.')
        : t('흐린 글자에서 벗어난 부분이 있어요. 선을 따라 천천히 써 보세요.'),
    })
  }
  return { cover, off, passed: !short && !stray, feedback }
}

/** 한글·가나·한자가 있고 무언가 쓴 칸만 견준다 */
export function tracePage(cells: Pick<Cell, 'kind' | 'char' | 'key'>[], ink: Ink, level: Level, maskOf: (char: string) => Uint8Array): Map<number, TraceResult> {
  const results = new Map<number, TraceResult>()
  for (const cell of cells) {
    if (cell.kind !== 'write' || !(hasGlyph(cell.char) || isJapanese(cell.char)) || !ink.of(cell.key).length) continue
    const result = traceMatch(maskOf(cell.char), ink.of(cell.key), level)
    if (result) results.set(cell.key, result)
  }
  return results
}
