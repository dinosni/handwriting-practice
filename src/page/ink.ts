import type { Stroke, XY } from '../types.ts'
import { bbox } from '../grade/geometry.ts'

/** 페이지 좌표(칸 = 100)의 획을, 가운데가 있는 칸과 그 칸 안 좌표로 바꾼다 */
export function placeStroke(s: Stroke, cols: number, rows: number): { row: number; col: number; stroke: Stroke } {
  const { cx, cy } = bbox([s.map(p => [p.x, p.y] as XY)])
  const clamp = (v: number, max: number) => Math.min(max - 1, Math.max(0, Math.floor(v / 100)))
  const col = clamp(cx, cols)
  const row = clamp(cy, rows)
  return { row, col, stroke: s.map(p => ({ ...p, x: p.x - col * 100, y: p.y - row * 100 })) }
}

function toSegment([x, y]: XY, a: XY, b: XY): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const k = dx || dy ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))) : 0
  return Math.hypot(x - a[0] - k * dx, y - a[1] - k * dy)
}

const side = (a: XY, b: XY, c: XY) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
const crosses = (a: XY, b: XY, c: XY, d: XY) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0

/** 지우개가 지나간 길이 획에 radius 안으로 닿았는가 */
export function touches(s: Stroke, path: XY[], radius: number): boolean {
  const line = s.map(p => [p.x, p.y] as XY)
  const segments = (ss: XY[]) => ss.map((p, i) => [p, ss[Math.min(i + 1, ss.length - 1)]] as const)
  return segments(path).some(([a, b]) => segments(line).some(([c, d]) =>
    crosses(a, b, c, d) || toSegment(a, c, d) <= radius || toSegment(b, c, d) <= radius ||
    toSegment(c, a, b) <= radius || toSegment(d, a, b) <= radius))
}

type Item = { key: number; stroke: Stroke }
type Step = { gesture?: number; apply: () => void }

/** 자리(key)별 획과 되돌리기 */
export function createInk() {
  const cells = new Map<number, Stroke[]>()
  const history: Step[] = []
  const of = (key: number): Stroke[] => cells.get(key) ?? []

  /** 지금의 획들을 기억해 두었다가 되돌린다 */
  const remember = (keys: number[]) => {
    const before = keys.map(key => [key, of(key)] as const)
    return () => before.forEach(([key, strokes]) => cells.set(key, strokes))
  }

  return {
    of,
    /** 획이 있는 자리들 */
    written: (): number[] => [...cells.keys()].filter(key => of(key).length),
    add(key: number, stroke: Stroke) {
      history.push({ apply: remember([key]) })
      cells.set(key, [...of(key), stroke])
    },
    /** 같은 gesture에서 지운 것은 한 번에 되돌아온다 */
    erase(items: Item[], gesture: number) {
      if (!items.length) return
      const restore = remember([...new Set(items.map(i => i.key))])
      for (const { key, stroke } of items) cells.set(key, of(key).filter(s => s !== stroke))
      const last = history[history.length - 1]
      if (last?.gesture === gesture) {
        const earlier = last.apply
        last.apply = () => (restore(), earlier())
      } else {
        history.push({ gesture, apply: restore })
      }
    },
    clear(keys: number[]) {
      const written = keys.filter(key => of(key).length)
      if (!written.length) return
      history.push({ apply: remember(written) })
      for (const key of written) cells.set(key, [])
    },
    undo() {
      history.pop()?.apply()
    },
  }
}

export type Ink = ReturnType<typeof createInk>
