import { bbox, resample } from '../src/grade/geometry.ts'
import type { Stroke, XY } from '../src/types.ts'

/** 본보기 점을 사람이 쓴 것처럼 촘촘한 획으로 만든다 */
export function write(strokes: XY[][]): Stroke[] {
  let t = 0
  return strokes.map(s => resample(s, 40).map(([x, y]) => ({ x, y, p: 0.5, tilt: 0, t: (t += 8) })))
}

function transform(ss: XY[][], move: (dx: number, dy: number) => XY): XY[][] {
  const { cx, cy } = bbox(ss)
  return ss.map(s => s.map(([x, y]) => {
    const [dx, dy] = move(x - cx, y - cy)
    return [cx + dx, cy + dy]
  }))
}

export const scale = (ss: XY[][], k: number) => transform(ss, (x, y) => [x * k, y * k])
export const shift = (ss: XY[][], dx: number, dy: number) => transform(ss, (x, y) => [x + dx, y + dy])
export const rotate = (ss: XY[][], deg: number) => {
  const a = (deg * Math.PI) / 180
  return transform(ss, (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)])
}
