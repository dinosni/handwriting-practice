import type { XY } from '../types.ts'

const distance = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1])

export function pathLength(s: XY[]): number {
  let total = 0
  for (let i = 1; i < s.length; i++) total += distance(s[i - 1], s[i])
  return total
}

/** 획을 따라 등간격인 n개(n ≥ 2) 점으로 다시 나눈다 */
export function resample(s: XY[], n: number): XY[] {
  const total = pathLength(s)
  if (total === 0) return Array.from({ length: n }, () => [s[0][0], s[0][1]])
  const out: XY[] = []
  let segment = 1
  let before = 0
  for (let i = 0; i < n; i++) {
    const target = (total * i) / (n - 1)
    while (segment < s.length - 1 && before + distance(s[segment - 1], s[segment]) < target) {
      before += distance(s[segment - 1], s[segment])
      segment++
    }
    const a = s[segment - 1]
    const b = s[segment]
    const length = distance(a, b)
    const k = length === 0 ? 0 : Math.min(1, (target - before) / length)
    out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k])
  }
  return out
}

export function bbox(ss: XY[][]) {
  const points = ss.flat()
  const xs = points.map(p => p[0])
  const ys = points.map(p => p[1])
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  const w = Math.max(...xs) - x
  const h = Math.max(...ys) - y
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 }
}

/** 길이가 같은 두 점 배열에서 같은 순번끼리의 거리 평균 */
export function meanDistance(a: XY[], b: XY[]): number {
  return a.reduce((sum, p, i) => sum + distance(p, b[i]), 0) / a.length
}
