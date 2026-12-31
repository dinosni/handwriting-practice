import type { Layout } from '../data/glyphs.ts'
import { LINES } from '../data/letters.ts'
import { pathLength } from '../grade/geometry.ts'
import type { XY } from '../types.ts'

/** 앞 획부터 합쳐서 length만큼 그려진 상태 */
export function partial(strokes: XY[][], length: number): XY[][] {
  const out: XY[][] = []
  let left = length
  for (const s of strokes) {
    if (left <= 0) break
    const shown: XY[] = [s[0]]
    for (let i = 1; i < s.length && left > 0; i++) {
      const [a, b] = [s[i - 1], s[i]]
      const d = Math.hypot(b[0] - a[0], b[1] - a[1])
      const k = d === 0 ? 1 : Math.min(1, left / d)
      shown.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k])
      left -= d
    }
    out.push(shown)
  }
  return out
}

/** 획 번호 자리. 앞 번호와 겹치면 획을 따라 조금씩 옮긴다. */
export function markers(strokes: XY[][]): XY[] {
  const placed: XY[] = []
  const free = ([x, y]: XY) => placed.every(([u, v]) => Math.hypot(x - u, y - v) >= 6)
  for (const s of strokes) {
    const length = pathLength(s)
    let at = s[0]
    for (let d = 1; !free(at) && d <= length; d++) at = partial([s], d)[0].at(-1)!
    placed.push(at)
  }
  return placed
}

/** 번호를 붙일 획. 획이 많으면 번호가 글자를 덮으므로 지금 쓰는 획만 붙인다. */
export function numbered(total: number, shown: number): number[] {
  const all = Array.from({ length: shown }, (_, i) => i)
  return total > 8 ? all.slice(-1) : all
}

/** 원고지 칸: 테두리와 점선 십자 */
export function drawGrid(ctx: CanvasRenderingContext2D, size: number) {
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  ctx.strokeStyle = '#d98c8c'
  ctx.lineWidth = Math.max(1, size / 300)
  ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, size - ctx.lineWidth, size - ctx.lineWidth)
  ctx.setLineDash([size / 60, size / 60])
  ctx.beginPath()
  ctx.moveTo(size / 2, 0)
  ctx.lineTo(size / 2, size)
  ctx.moveTo(0, size / 2)
  ctx.lineTo(size, size / 2)
  ctx.stroke()
  ctx.restore()
}

/** 영어 획순 보기의 4선 */
export function drawLetterLines(ctx: CanvasRenderingContext2D, size: number) {
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  ctx.lineWidth = Math.max(1, size / 300)
  for (const [y, color, dash] of [[LINES.top, '#b9c4dd', 0], [LINES.mid, '#b9c4dd', 1], [LINES.base, '#d98c8c', 0], [LINES.bottom, '#b9c4dd', 0]] as const) {
    ctx.strokeStyle = color
    ctx.setLineDash(dash ? [size / 60, size / 60] : [])
    ctx.beginPath()
    ctx.moveTo(0, (y * size) / 100)
    ctx.lineTo(size, (y * size) / 100)
    ctx.stroke()
  }
  ctx.restore()
}

/** 한 페이지 원고지: cell(px) 크기의 칸마다 테두리와 옅은 십자 */
export function drawPageGrid(ctx: CanvasRenderingContext2D, cols: number, rows: number, cell: number) {
  const width = cols * cell
  const height = rows * cell
  const line = Math.max(1, cell / 100)
  ctx.save()
  ctx.strokeStyle = '#d98c8c'
  ctx.lineWidth = line
  ctx.beginPath()
  for (let col = 0; col <= cols; col++) {
    const x = Math.min(width - line / 2, Math.max(line / 2, col * cell))
    ctx.moveTo(x, 0)
    ctx.lineTo(x, height)
  }
  for (let row = 0; row <= rows; row++) {
    const y = Math.min(height - line / 2, Math.max(line / 2, row * cell))
    ctx.moveTo(0, y)
    ctx.lineTo(width, y)
  }
  ctx.stroke()
  ctx.globalAlpha = 0.45
  ctx.setLineDash([cell / 20, cell / 20])
  ctx.beginPath()
  for (let col = 0; col < cols; col++) {
    ctx.moveTo((col + 0.5) * cell, 0)
    ctx.lineTo((col + 0.5) * cell, height)
  }
  for (let row = 0; row < rows; row++) {
    ctx.moveTo(0, (row + 0.5) * cell)
    ctx.lineTo(width, (row + 0.5) * cell)
  }
  ctx.stroke()
  ctx.restore()
}

function drawLines(ctx: CanvasRenderingContext2D, strokes: XY[][], size: number, color: string, alpha: number) {
  const k = size / 100
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = 4 * k
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const s of strokes) {
    ctx.beginPath()
    s.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)))
    ctx.stroke()
  }
  ctx.restore()
}

export function drawTemplate(ctx: CanvasRenderingContext2D, layout: Layout, size: number, alpha: number, color = '#333333') {
  drawLines(ctx, layout.strokes, size, color, alpha)
}

/** 획 번호를 찍는다 */
function drawStart(ctx: CanvasRenderingContext2D, [x, y]: XY, number: number, size: number) {
  const k = size / 100
  ctx.save()
  ctx.fillStyle = '#c62828'
  ctx.beginPath()
  ctx.arc(x * k, y * k, 3.2 * k, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = `${4.5 * k}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(number), x * k, y * k)
  ctx.restore()
}

export function animate(ctx: CanvasRenderingContext2D, all: XY[][], size: number, paper: (ctx: CanvasRenderingContext2D, size: number) => void = drawGrid): { done: Promise<void>; stop(): void } {
  const SPEED = 60 // 칸 단위/초
  const PAUSE = 18 // 획 사이 쉼 (길이로 환산)
  const lengths = all.map(pathLength)
  const starts = markers(all)
  const total = lengths.reduce((a, b) => a + b + PAUSE, 0)
  let frame = 0
  let start: number | undefined
  let finish: () => void
  const done = new Promise<void>(resolve => (finish = resolve))

  const step = (now: number) => {
    start ??= now
    const clock = Math.min(total, ((now - start) / 1000) * SPEED)
    // 쉬는 동안은 앞 획이 끝난 상태로 머문다
    let shown = 0
    let left = clock
    for (const length of lengths) {
      shown += Math.min(length, Math.max(0, left))
      left -= length + PAUSE
    }
    const strokes = partial(all, shown)
    paper(ctx, size)
    drawLines(ctx, all, size, '#333333', 0.1)
    drawLines(ctx, strokes, size, '#1a2a6c', 1)
    for (const i of numbered(all.length, strokes.length)) drawStart(ctx, starts[i], i + 1, size)
    if (clock < total) frame = requestAnimationFrame(step)
    else finish()
  }
  frame = requestAnimationFrame(step)
  return { done, stop: () => (cancelAnimationFrame(frame), finish()) }
}
