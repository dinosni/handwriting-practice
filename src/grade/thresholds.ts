import type { Level } from '../types.ts'

/** 태블릿 시험 결과를 보고 조정하는 값은 여기에만 둔다. 거리는 칸 = 100 기준. */
export const THRESHOLDS: Record<Level, {
  shape: number
  size: [min: number, max: number]
  center: number
  tilt: number
  part: number
}> = {
  general: { shape: 8, size: [0.75, 1.25], center: 12, tilt: 8, part: 0.75 },
  child: { shape: 12, size: [0.65, 1.35], center: 18, tilt: 12, part: 0.65 },
}

/** 이보다 짧은 획은 실수로 찍은 점으로 보고 버린다 */
export const MIN_STROKE = 2
