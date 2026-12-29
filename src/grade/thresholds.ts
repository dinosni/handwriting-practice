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
  // 실제 기록이 없어 두 값의 가운데로 둔다
  teen: { shape: 10, size: [0.7, 1.3], center: 15, tilt: 10, part: 0.7 },
}

/**
 * 획끼리의 좌우·위아래: 본보기에서 template 넘게 떨어진 두 획이 user 넘게 뒤바뀌면 다른 글자다.
 * ㅏ와 ㅓ처럼 거리만으로는 가려지지 않는 글자가 있다. 값은 칸 = 100 기준.
 */
export const SIDES = { template: 6, user: 3 }

/**
 * 한 페이지의 고르기. size는 본보기 대비 글자 크기의 표준편차, line은 높낮이의 표준편차(칸 = 100),
 * min은 평가에 필요한 최소 글자 수.
 */
export const EVEN = { size: 0.12, line: 6, min: 4 }

/** 이보다 짧은 획은 실수로 찍은 점으로 보고 버린다 */
export const MIN_STROKE = 2
