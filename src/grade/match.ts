import type { XY } from '../types.ts'
import { meanDistance, resample } from './geometry.ts'

const N = 32

export type Match = { order: number[]; reversed: boolean[]; dist: number[] }

const isClosed = (s: XY[]) => Math.hypot(s[0][0] - s[s.length - 1][0], s[0][1] - s[s.length - 1][1]) < 1

/** 닫힌 획은 어디서 시작했든 같은 모양이므로 시작점을 돌려 가며 가장 가까운 거리를 쓴다 */
function closest(user: XY[], template: XY[], closed: boolean): number {
  if (!closed) return meanDistance(user, template)
  let best = Infinity
  for (let k = 0; k < user.length; k++) {
    best = Math.min(best, meanDistance([...user.slice(k), ...user.slice(0, k)], template))
  }
  return best
}

function compare(user: XY[], template: XY[]) {
  const closed = isClosed(template)
  const u = resample(user, N)
  const t = resample(template, N)
  const forward = closest(u, t, closed)
  const backward = closest([...u].reverse(), t, closed)
  return { dist: Math.min(forward, backward), reversed: backward < forward * 0.7 }
}

/** user와 template의 획 수는 같아야 한다. order[i]는 본보기 i번 획에 짝지은 사용자 획 번호. */
export function matchStrokes(user: XY[][], template: XY[][]): Match {
  const n = template.length
  const pairs = template.map(t => user.map(u => compare(u, t)))
  // best[mask]: mask에 든 사용자 획들을 본보기 앞쪽 획들에 배정한 최소 비용
  const best = new Array<number>(1 << n).fill(Infinity)
  const choice = new Array<number>(1 << n).fill(-1)
  best[0] = 0
  for (let mask = 0; mask < 1 << n; mask++) {
    let i = 0
    for (let m = mask; m; m &= m - 1) i++
    if (i === n) continue
    for (let j = 0; j < n; j++) {
      if (mask & (1 << j)) continue
      const next = mask | (1 << j)
      const cost = best[mask] + pairs[i][j].dist
      if (cost < best[next]) {
        best[next] = cost
        choice[next] = j
      }
    }
  }
  const order = new Array<number>(n)
  for (let mask = (1 << n) - 1, i = n - 1; i >= 0; mask ^= 1 << order[i], i--) order[i] = choice[mask]
  return { order, reversed: order.map((j, i) => pairs[i][j].reversed), dist: order.map((j, i) => pairs[i][j].dist) }
}
