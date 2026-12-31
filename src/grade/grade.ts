import type { Glyph, Layout, Part } from '../data/glyphs.ts'
import { k, t } from '../i18n.ts'
import type { Level, Stroke, XY } from '../types.ts'
import { bbox, pathLength, resample } from './geometry.ts'
import { matchStrokes, type Match } from './match.ts'
import { MIN_STROKE, SIDES, THRESHOLDS } from './thresholds.ts'

/** 선언 순서가 안내 우선순위다 */
const ORDER = ['empty', 'strokeCount', 'proportion', 'shape', 'size', 'position', 'tilt', 'strokeOrder', 'strokeDirection'] as const

export type IssueCode = (typeof ORDER)[number]
export type Issue = { code: IssueCode; kind: 'fix' | 'advice'; message: string }
export type GradeResult = { passed: boolean; issues: Issue[]; feedback: Issue[]; layout: Layout }

type Box = ReturnType<typeof bbox>

const fix = (code: IssueCode, message: string): Issue => ({ code, kind: 'fix', message })
const advice = (code: IssueCode, message: string): Issue => ({ code, kind: 'advice', message })
const longSide = (b: Box) => Math.max(b.w, b.h)
const isClosed = (s: XY[]) => Math.hypot(s[0][0] - s[s.length - 1][0], s[0][1] - s[s.length - 1][1]) < 1

/** 가로세로 같은 배율로 키우고 중심을 맞춰 크기·위치 차이를 없앤다 */
function normalize(user: XY[][], from: Box, to: Box): XY[][] {
  const k = longSide(to) / longSide(from)
  return user.map(s => s.map(([x, y]) => [to.cx + (x - from.cx) * k, to.cy + (y - from.cy) * k]))
}

function rotate(user: XY[][], deg: number, { cx, cy }: Box): XY[][] {
  const a = (deg * Math.PI) / 180
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  return user.map(s => s.map(([x, y]) => [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos]))
}

/** 곧은 가로·세로 획이 평균 몇 도 돌아갔는지 */
function measureTilt(user: XY[][], layout: Layout, match: Match): number {
  const angle = (a: XY, b: XY) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
  const differences: number[] = []
  layout.strokes.forEach((t, i) => {
    if (t.length !== 2 || (t[0][0] !== t[1][0] && t[0][1] !== t[1][1])) return
    let u = user[match.order[i]]
    if (match.reversed[i]) u = [...u].reverse()
    const difference = ((angle(u[0], u[u.length - 1]) - angle(t[0], t[1]) + 540) % 360) - 180
    // 45도를 넘으면 기운 것이 아니라 다른 획이다
    if (Math.abs(difference) < 45) differences.push(difference)
  })
  return differences.length ? differences.reduce((a, b) => a + b, 0) / differences.length : 0
}

/** 획 가운데 점의 좌우나 위아래 순서가 본보기와 반대인 쌍이 있는가. 두 목록은 같은 순서로 짝지어져 있다. */
function swapped(user: XY[][], template: XY[][]): boolean {
  const center = (s: XY[]): XY => {
    const points = resample(s, 16)
    return [points.reduce((a, p) => a + p[0], 0) / points.length, points.reduce((a, p) => a + p[1], 0) / points.length]
  }
  const u = user.map(center)
  const t = template.map(center)
  return t.some((a, i) => t.some((b, j) => j > i && [0, 1].some(axis => {
    const gap = b[axis] - a[axis]
    return Math.abs(gap) >= SIDES.template && (u[j][axis] - u[i][axis]) * Math.sign(gap) < -SIDES.user
  })))
}

/** 획수가 다를 때 쓰는 점구름 거리: 양방향 평균 최근접 거리 */
function cloudDistance(a: XY[][], b: XY[][]): number {
  const points = (ss: XY[][]) => ss.flatMap(s => resample(s, Math.max(2, Math.ceil(pathLength(s) / 2) + 1)))
  const nearest = (from: XY[], to: XY[]) =>
    from.reduce((sum, [x, y]) => sum + Math.min(...to.map(([u, v]) => Math.hypot(x - u, y - v))), 0) / from.length
  const pa = points(a)
  const pb = points(b)
  return (nearest(pa, pb) + nearest(pb, pa)) / 2
}

/** 한쪽에만 있는 곳이 얼마나 먼가. 빠뜨린 획이나 더 그은 획이 있으면 크다 */
function farthest(a: XY[][], b: XY[][]): number {
  const points = (ss: XY[][]) => ss.flatMap(s => resample(s, Math.max(2, Math.ceil(pathLength(s) / 2) + 1)))
  const far = (from: XY[], to: XY[], share: number) => {
    const near = from.map(([x, y]) => Math.min(...to.map(([u, v]) => Math.hypot(x - u, y - v)))).sort((p, q) => p - q)
    return near[Math.floor((near.length - 1) * share)]
  }
  // 본보기의 짧은 획 하나도 빠뜨리면 안 된다. 이어 쓰면 획 사이를 지나는 선이 더 생기므로 쓴 글씨 쪽은 조금 봐준다
  return Math.max(far(points(b), points(a), 1), far(points(a), points(b), 0.97) * 0.8)
}

function positionMessage(dx: number, dy: number): string {
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? t('글자가 오른쪽으로 치우쳤어요.') : t('글자가 왼쪽으로 치우쳤어요.')
  return dy > 0 ? t('글자가 아래로 치우쳤어요.') : t('글자가 위로 치우쳤어요.')
}

/** 자음 이름(기역, 니은…)은 받침으로 끝나 '이', 모음 이름은 '가' */
const particle = (jamo: string) => (jamo >= 'ㅏ' && jamo <= 'ㅣ' ? '가' : '이')

const result = (issues: Issue[], layout: Layout): GradeResult => {
  issues.sort((a, b) => ORDER.indexOf(a.code) - ORDER.indexOf(b.code))
  return { passed: !issues.some(i => i.kind === 'fix'), issues, feedback: issues.slice(0, 2), layout }
}

export function grade(strokes: Stroke[], glyph: Glyph, level: Level): GradeResult {
  const limit = THRESHOLDS[level]
  const user = strokes
    .map(s => s.map(p => [p.x, p.y] as XY))
    .filter(s => s.length > 0 && pathLength(s) >= MIN_STROKE)
  if (user.length === 0) return result([fix('empty', t('글자를 써 주세요.'))], glyph.layouts[0])

  const userBox = bbox(user)
  let layout = glyph.layouts[0]
  let match: Match | undefined
  let best = Infinity
  for (const candidate of glyph.layouts) {
    if (candidate.strokes.length !== user.length) continue
    const m = matchStrokes(normalize(user, userBox, bbox(candidate.strokes)), candidate.strokes)
    const cost = m.dist.reduce((a, b) => a + b, 0)
    if (cost < best) [layout, match, best] = [candidate, m, cost]
  }

  const issues: Issue[] = []
  const box = bbox(layout.strokes)
  const ratio = longSide(userBox) / longSide(box)
  if (ratio < limit.size[0]) issues.push(fix('size', t('글자가 작아요. 칸을 더 채워 보세요.')))
  if (ratio > limit.size[1]) issues.push(fix('size', t('글자가 커요. 칸에 여유를 두세요.')))
  const dx = userBox.cx - box.cx
  const dy = userBox.cy - box.cy
  if (Math.hypot(dx, dy) > limit.center) issues.push(fix('position', positionMessage(dx, dy)))

  let aligned = normalize(user, userBox, box)

  if (!match) {
    const wanted = glyph.layouts[0].strokes.length
    const counted = Math.min(...glyph.layouts.map(l => Math.abs(l.strokes.length - user.length))) <= limit.strokes
    const alike = counted && glyph.layouts.some(l => farthest(normalize(user, userBox, bbox(l.strokes)), l.strokes) <= limit.gap)
    issues.push((alike ? advice : fix)('strokeCount', user.length < wanted ? t('{n}획으로 나눠 써 보세요.', { n: wanted }) : t('{n}획으로 써 보세요.', { n: wanted })))
    if (!alike && cloudDistance(aligned, layout.strokes) > limit.shape) {
      issues.push(fix('shape', t('모양을 본보기와 비교해 보세요.')))
    }
    return result(issues, layout)
  }

  const tilt = measureTilt(aligned, layout, match)
  if (Math.abs(tilt) > limit.tilt) {
    issues.push(fix('tilt', t('획이 기울었어요. 가로는 수평, 세로는 수직으로 그어 보세요.')))
    aligned = rotate(aligned, -tilt, box)
    match = matchStrokes(aligned, layout.strokes)
  }
  const { order, reversed, dist } = match

  const flagged = new Set<Part>()
  if (layout.parts.length > 1) {
    for (const part of layout.parts) {
      const own = order.slice(part.from, part.to).map(j => aligned[j])
      const r = longSide(bbox(own)) / longSide(bbox(layout.strokes.slice(part.from, part.to)))
      if (r >= limit.part && r <= 1 / limit.part) continue
      flagged.add(part)
      const named = { part: t(part.label), jamo: part.jamo, particle: particle(part.jamo) }
      issues.push(fix('proportion', r < 1 ? t('{part} {jamo}{particle} 작아요.', named) : t('{part} {jamo}{particle} 커요.', named)))
    }
  }

  const checked = layout.parts
    .filter(part => !flagged.has(part))
    .flatMap(part => dist.slice(part.from, part.to).map((d, k) => ({ d, part, index: part.from + k })))
  const mean = checked.reduce((a, c) => a + c.d, 0) / (checked.length || 1)
  const worst = checked.reduce<(typeof checked)[number] | undefined>((a, c) => (!a || c.d > a.d ? c : a), undefined)
  const turned = layout.parts.find(part =>
    !flagged.has(part) && swapped(order.slice(part.from, part.to).map(j => aligned[j]), layout.strokes.slice(part.from, part.to)))
  const far = !!worst && (mean > limit.shape || worst.d > limit.shape * 1.6)
  const badShape = far || !!turned
  if (badShape) {
    const part = turned ?? worst!.part
    issues.push(fix('shape', part.label === k('자모')
      ? t('모양을 본보기와 비교해 보세요.')
      : t('{part} {jamo}의 모양을 본보기와 비교해 보세요.', { part: t(part.label), jamo: part.jamo })))
  }

  // 획순·방향 안내는 모양이 맞을 때만 뜻이 있다
  if (!badShape) {
    if (order.some((j, i) => j !== i)) {
      issues.push(advice('strokeOrder', t('권장 순서가 있어요. 획순 보기를 눌러 확인해 보세요.')))
    }
    const at = reversed.indexOf(true)
    if (at >= 0) {
      issues.push(advice('strokeDirection', isClosed(layout.strokes[at])
        ? t('{n}번째 획(동그라미)은 왼쪽으로 돌려 써 보세요.', { n: at + 1 })
        : t('{n}번째 획은 반대쪽에서 시작해 보세요.', { n: at + 1 })))
    }
  }
  return result(issues, layout)
}
