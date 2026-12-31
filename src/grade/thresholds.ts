import type { Level } from '../types.ts'

/** 태블릿 시험 결과를 보고 조정하는 값은 여기에만 둔다. 거리는 칸 = 100 기준. */
export const THRESHOLDS: Record<Level, {
  shape: number
  size: [min: number, max: number]
  center: number
  tilt: number
  part: number
  /** 획을 잇거나 나눠 써서 획수가 이만큼 달라도 모양이 맞으면 통과 */
  strokes: number
  /** 획수가 다를 때, 본보기와 쓴 글씨가 서로 이보다 멀리 떨어진 곳이 없어야 한다 */
  gap: number
}> = {
  general: { shape: 8, size: [0.75, 1.25], center: 12, tilt: 8, part: 0.75, strokes: 0, gap: 0 },
  child: { shape: 12, size: [0.65, 1.35], center: 18, tilt: 12, part: 0.65, strokes: 9, gap: 8 },
  // 실제 기록이 없어 두 값의 가운데로 둔다
  teen: { shape: 10, size: [0.7, 1.3], center: 15, tilt: 10, part: 0.7, strokes: 1, gap: 7 },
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

/**
 * 글꼴 따라 쓰기(획순 없음). near: 획의 점이 글자에서 이 거리 안이면 벗어나지 않은 것,
 * reach: 글자의 점이 획에서 이 거리 안이면 덮은 것, cover·off: 통과에 필요한 덮은 비율과 벗어난 비율의 한도.
 * 태블릿에서 써 보고 맞춰야 하는 값이다.
 */
export const TRACE: Record<Level, { near: number; reach: number; cover: number; off: number }> = {
  general: { near: 5, reach: 7, cover: 0.8, off: 0.15 },
  child: { near: 7.5, reach: 9, cover: 0.72, off: 0.22 },
  teen: { near: 6, reach: 8, cover: 0.75, off: 0.2 },
}
