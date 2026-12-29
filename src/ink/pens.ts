import type { Point, Stroke } from '../types.ts'

export type PenKind = 'pencil' | 'ballpoint'

export const INK_COLORS = [
  { name: '검정', value: '#222222' },
  { name: '파랑', value: '#1a3fa0' },
  { name: '빨강', value: '#c62828' },
  { name: '초록', value: '#2e7d32' },
  { name: '보라', value: '#6a1b9a' },
]

/** 굵기는 칸 = 100 기준. 펜은 보이는 모양만 바꾸고 채점에는 쓰지 않는다. */
export function penStyle(kind: PenKind, p: number, tilt: number, color?: string): { width: number; alpha: number; color: string } {
  if (kind === 'ballpoint') return { width: 1.2, alpha: 1, color: color ?? '#1a2a6c' }
  return { width: (1.4 + 0.8 * p) * (1 + Math.min(tilt, 60) / 60), alpha: 0.45 + 0.45 * p, color: color ?? '#333333' }
}

/** 다시 그려도 같은 입자가 나오도록 위치에서 만드는 0..1 값 */
const noise = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return v - Math.floor(v)
}

/** nib는 굵기 단위 하나가 몇 px인지. 없으면 칸 크기를 따른다. */
export type Look = { color?: string; nib?: number }

function segment(ctx: CanvasRenderingContext2D, a: Point, b: Point, index: number, kind: PenKind, px: number, look: Look) {
  const style = penStyle(kind, b.p, b.tilt, look.color)
  const width = style.width * (look.nib ?? px)
  ctx.globalAlpha = style.alpha
  if (kind === 'ballpoint') {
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

/** from은 이미 그린 점의 수. 그 뒤의 구간만 그린다. */
export function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, kind: PenKind, pxPerUnit: number, from = 0, look: Look = {}) {
  if (s.length === 1 && from === 0) segment(ctx, s[0], { ...s[0], x: s[0].x + 0.01 }, 1, kind, pxPerUnit, look)
  for (let i = Math.max(1, from); i < s.length; i++) segment(ctx, s[i - 1], s[i], i, kind, pxPerUnit, look)
  ctx.globalAlpha = 1
}
