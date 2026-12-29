import { bbox } from '../grade/geometry.ts'
import { EVEN } from '../grade/thresholds.ts'
import { t } from '../i18n.ts'
import type { XY } from '../types.ts'

const spread = (values: number[]) => {
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  return Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length)
}

/** 페이지 전체의 고르기: 글자마다 본보기와 견준 크기와 높낮이가 얼마나 들쭉날쭉한가 */
export function pageSummary(items: { user: XY[][]; template: XY[][] }[]): string[] {
  if (items.length < EVEN.min) return []
  const boxes = items.map(i => [bbox(i.user), bbox(i.template)] as const)
  const sizes = boxes.map(([u, t]) => Math.max(u.w, u.h) / Math.max(t.w, t.h))
  const offsets = boxes.map(([u, t]) => u.cy - t.cy)
  const out: string[] = []
  if (spread(sizes) > EVEN.size) out.push(t('글자 크기가 들쭉날쭉해요. 칸마다 비슷한 크기로 써 보세요.'))
  if (spread(offsets) > EVEN.line) out.push(t('글자 높낮이가 고르지 않아요. 칸 가운데에 맞춰 써 보세요.'))
  return out
}
