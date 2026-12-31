import type { Point, Stroke } from '../types.ts'

export const PENS = [
  { id: 'pencil', name: '연필' },
  { id: 'ballpoint', name: '볼펜' },
  { id: 'sign', name: '사인펜' },
  { id: 'brush', name: '붓펜' },
] as const

export type PenKind = (typeof PENS)[number]['id']

export const INK_COLORS = [
  { name: '검정', value: '#222222' },
  { name: '파랑', value: '#1a3fa0' },
  { name: '빨강', value: '#c62828' },
  { name: '초록', value: '#2e7d32' },
  { name: '보라', value: '#6a1b9a' },
]

/** 사용자가 숫자로 고르는 선 굵기. 저장하는 배율은 그 10분의 1이라 기본 10이 1배다 */
export const PEN_SIZE = { min: 1, max: 30 }
export const penSize = (width: number): number => Math.round(width * 10)
export const widthOf = (size: number): number => Math.min(PEN_SIZE.max, Math.max(PEN_SIZE.min, Math.round(size))) / 10

/** 굵기는 칸 = 100 기준. 펜은 보이는 모양만 바꾸고 채점에는 쓰지 않는다. */
export function penStyle(kind: PenKind, p: number, tilt: number, color?: string): { width: number; alpha: number; color: string } {
  if (kind === 'ballpoint') return { width: 1.2, alpha: 1, color: color ?? '#1a2a6c' }
  if (kind === 'sign') return { width: 3, alpha: 1, color: color ?? '#222222' }
  // 붓펜은 누르는 힘에 따라 크게 달라진다
  if (kind === 'brush') return { width: 0.8 + 6.5 * p ** 1.5, alpha: 1, color: color ?? '#222222' }
  return { width: (1.4 + 0.8 * p) * (1 + Math.min(tilt, 60) / 60), alpha: 0.45 + 0.45 * p, color: color ?? '#333333' }
}

const between = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)

/** 사인펜이 머문 자리의 번짐 */
function blot(ctx: CanvasRenderingContext2D, at: Point, px: number, look: Look) {
  const style = penStyle('sign', at.p, at.tilt, look.color)
  ctx.globalAlpha = 0.25
  ctx.fillStyle = style.color
  ctx.beginPath()
  ctx.arc(at.x * px, at.y * px, style.width * (look.nib ?? px) * 0.75, 0, Math.PI * 2)
  ctx.fill()
}

/** 다시 그려도 같은 입자가 나오도록 위치에서 만드는 0..1 값 */
const noise = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return v - Math.floor(v)
}

/** nib는 굵기 단위 하나가 몇 px인지. 없으면 칸 크기를 따른다. */
export type Look = { color?: string; nib?: number; /** 다 그은 획: 붓펜은 끝을 가늘게 한다 */ done?: boolean }

/** 사인펜이 이 거리(칸 = 100) 안에 이만큼(ms) 머물면 번진다 */
const REST = 1.5
const PAUSE = 200

/** s[i]까지 왔을 때 처음으로 '멈췄다'고 볼 수 있으면 멈춘 자리. 가만히 있어도 입력이 계속 오므로 머문 시간을 잰다. */
function restedAt(s: Stroke, i: number): Point | null {
  let j = i - 1
  while (j > 0 && between(s[j - 1], s[i - 1]) <= REST) j--
  return s[i].t - s[j].t > PAUSE && s[i - 1].t - s[j].t <= PAUSE ? s[j] : null
}

function segment(ctx: CanvasRenderingContext2D, a: Point, b: Point, index: number, kind: PenKind, px: number, look: Look) {
  const style = penStyle(kind, b.p, b.tilt, look.color)
  const width = style.width * (look.nib ?? px)
  ctx.globalAlpha = style.alpha
  if (kind === 'ballpoint' || kind === 'sign') {
    ctx.strokeStyle = style.color
    ctx.lineWidth = width
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(a.x * px, a.y * px)
    ctx.lineTo(b.x * px, b.y * px)
    ctx.stroke()
    return
  }
  ctx.fillStyle = style.color
  const steps = Math.max(1, Math.ceil((Math.hypot(b.x - a.x, b.y - a.y) * px) / Math.max(1, width / 4)))
  const grain = Math.max(1, width / 5)
  for (let k = 0; k < steps; k++) {
    const x = (a.x + ((b.x - a.x) * k) / steps) * px
    const y = (a.y + ((b.y - a.y) * k) / steps) * px
    for (let j = 0; j < 6; j++) {
      const angle = noise(index * 97 + k, j) * Math.PI * 2
      const radius = Math.sqrt(noise(index * 57 + k, j + 11)) * (width / 2)
      ctx.fillRect(x + Math.cos(angle) * radius - grain / 2, y + Math.sin(angle) * radius - grain / 2, grain, grain)
    }
  }
}

/**
 * 붓펜: 필압이 셀수록 굵고, 빠를수록 가늘며, 처음과 끝이 뾰족하다.
 * 이어 그려도 같도록 굵기는 그 점까지의 값으로만 정한다. 끝은 다 그은 뒤에 다듬는다.
 */
function brush(ctx: CanvasRenderingContext2D, s: Stroke, px: number, from: number, look: Look) {
  const travelled = s.map(() => 0)
  for (let i = 1; i < s.length; i++) travelled[i] = travelled[i - 1] + between(s[i - 1], s[i])
  const total = travelled[s.length - 1]
  const width = (i: number) => {
    const style = penStyle('brush', s[i].p, s[i].tilt)
    if (s.length === 1) return style.width * (look.nib ?? px)
    // 점마다의 시간 간격은 들쭉날쭉해서 몇 점을 묶어 속도를 잰다
    const first = Math.max(0, i - 3)
    const last = Math.max(1, i)
    const time = s[last].t - s[first].t
    const speed = time > 0 ? (travelled[last] - travelled[first]) / time : 0
    let k = Math.min(1, Math.max(0.5, 1 - speed))
    // 점처럼 짧은 획은 다 그은 뒤에 처음과 끝을 다듬지 않는다
    const dot = look.done && total <= 4
    if (!dot) k *= Math.min(1, 0.4 + 0.06 * travelled[i])
    if (look.done && !dot) k *= Math.min(1, 0.25 + 0.0625 * (total - travelled[i]))
    return style.width * k * (look.nib ?? px)
  }
  ctx.strokeStyle = look.color ?? penStyle('brush', 0, 0).color
  ctx.lineCap = 'round'
  ctx.globalAlpha = 1
  const line = (ax: number, ay: number, bx: number, by: number, w: number) => {
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.moveTo(ax * px, ay * px)
    ctx.lineTo(bx * px, by * px)
    ctx.stroke()
  }
  if (s.length === 1) {
    if (from === 0) line(s[0].x, s[0].y, s[0].x + 0.01, s[0].y, width(0))
    return
  }
  for (let i = Math.max(1, from); i < s.length; i++) {
    const [a, b] = [s[i - 1], s[i]]
    const [wa, wb] = [width(i - 1), width(i)]
    // 굵기가 1px 넘게 바뀌는 구간은 나누어 계단이 보이지 않게 한다
    const pieces = Math.min(8, Math.max(1, Math.ceil(Math.abs(wb - wa))))
    for (let k = 0; k < pieces; k++) {
      const at = (t: number) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t] as const
      const [p, q] = [at(k / pieces), at((k + 1) / pieces)]
      line(p[0], p[1], q[0], q[1], wa + ((wb - wa) * (k + 0.5)) / pieces)
    }
  }
}

/** from은 이미 그린 점의 수. 그 뒤의 구간만 그린다. */
export function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, kind: PenKind, pxPerUnit: number, from = 0, look: Look = {}) {
  if (kind === 'brush') {
    brush(ctx, s, pxPerUnit, from, look)
    ctx.globalAlpha = 1
    return
  }
  if (s.length === 1 && from === 0) segment(ctx, s[0], { ...s[0], x: s[0].x + 0.01 }, 1, kind, pxPerUnit, look)
  for (let i = Math.max(1, from); i < s.length; i++) {
    const rest = kind === 'sign' ? restedAt(s, i) : null
    if (rest) blot(ctx, rest, pxPerUnit, look)
    segment(ctx, s[i - 1], s[i], i, kind, pxPerUnit, look)
  }
  ctx.globalAlpha = 1
}
