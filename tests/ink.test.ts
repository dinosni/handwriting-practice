import { expect, test } from 'vitest'
import { attach, createSession, isEraser, toCell, type PenEvent } from '../src/ink/input.ts'
import { drawStroke, penStyle } from '../src/ink/pens.ts'
import type { Stroke } from '../src/types.ts'

const ev = (id: number, type: PenEvent['type'], x: number, y: number, pressure = 0.5, t = 0): PenEvent =>
  ({ id, type, x, y, pressure, tiltX: 0, tiltY: 0, t })

test('펜을 한 번이라도 쓰면 손가락은 무시', () => {
  const s = createSession()
  s.down(ev(1, 'pen', 0, 0)); s.down(ev(2, 'touch', 50, 50)); s.move(ev(2, 'touch', 60, 60))
  s.move(ev(1, 'pen', 10, 0)); s.up(ev(1, 'pen', 10, 0))
  s.down(ev(3, 'touch', 5, 5)); s.up(ev(3, 'touch', 5, 5))
  expect(s.strokes()).toHaveLength(1)
  expect(s.strokes()[0].at(-1)!.x).toBe(10)
})
test('펜을 띄운 채 움직이기만 해도 손바닥은 무시', () => {
  const s = createSession()
  s.move(ev(1, 'pen', 10, 10, 0))
  s.down(ev(2, 'touch', 50, 50)); s.up(ev(2, 'touch', 60, 60))
  expect(s.strokes()).toHaveLength(0)
})
test('펜 전에는 손가락으로 쓸 수 있다', () => {
  const s = createSession()
  s.down(ev(1, 'touch', 0, 0)); s.up(ev(1, 'touch', 9, 9))
  expect(s.strokes()).toHaveLength(1)
})
test('먼저 닿은 손바닥은 펜이 닿으면 버린다', () => {
  const s = createSession()
  s.down(ev(1, 'touch', 80, 90)); s.down(ev(2, 'pen', 0, 0)); s.up(ev(2, 'pen', 5, 5)); s.up(ev(1, 'touch', 80, 90))
  expect(s.strokes()).toHaveLength(1)
  expect(s.strokes()[0][0].x).toBe(0)
})
test('cancel은 그리던 획만 버린다', () => {
  const s = createSession()
  s.down(ev(1, 'pen', 0, 0)); s.up(ev(1, 'pen', 5, 5))
  s.down(ev(1, 'pen', 20, 20)); s.cancel(ev(1, 'pen', 25, 25))
  expect(s.strokes()).toHaveLength(1)
  expect(s.current()).toBeNull()
})
test('undo, clear', () => {
  const s = createSession()
  for (const x of [0, 10]) { s.down(ev(1, 'pen', x, 0)); s.up(ev(1, 'pen', x, 9)) }
  s.undo(); expect(s.strokes()).toHaveLength(1)
  s.clear(); expect(s.strokes()).toHaveLength(0)
})
test('필압이 없는 입력은 빠를수록 약하게', () => {
  const s = createSession()
  s.down(ev(1, 'mouse', 0, 0, 0.5, 0)); s.move(ev(1, 'mouse', 1, 0, 0.5, 100)); s.move(ev(1, 'mouse', 50, 0, 0.5, 110))
  const p = s.current()!.map(q => q.p)
  expect(p[1]).toBeGreaterThan(p[2])
  expect(Math.min(...p)).toBeGreaterThanOrEqual(0.2)
  expect(Math.max(...p)).toBeLessThanOrEqual(0.8)
})
test('칸 크기가 바뀌어도 같은 칸 좌표', () => {
  expect(toCell(150, 150, { left: 100, top: 100, width: 200 })).toEqual([25, 25])
  expect(toCell(200, 200, { left: 100, top: 100, width: 400 })).toEqual([25, 25])
})
test('attach는 화면 좌표를 칸 좌표로 바꾸고, 취소와 해제를 처리한다', () => {
  class Canvas extends EventTarget {
    getBoundingClientRect() { return { left: 100, top: 100, width: 200 } }
    setPointerCapture() {}
  }
  const canvas = new Canvas()
  const fire = (type: string, x: number) => {
    const e = new Event(type, { cancelable: true })
    Object.assign(e, { pointerId: 1, pointerType: 'pen', button: 0, clientX: x, clientY: x, pressure: 0.7, tiltX: 10, tiltY: -30 })
    canvas.dispatchEvent(e)
    return e
  }
  const s = createSession()
  const detach = attach(canvas as unknown as HTMLCanvasElement, s, () => {})
  expect(fire('pointerdown', 150).defaultPrevented).toBe(true)
  fire('pointerup', 200)
  expect(s.strokes()[0].map(p => [p.x, p.y, p.tilt])).toEqual([[25, 25, 30], [50, 50, 30]])
  fire('pointerdown', 150); fire('pointercancel', 160)
  expect(s.strokes()).toHaveLength(1)
  expect(fire('contextmenu', 0).defaultPrevented).toBe(true)
  detach()
  fire('pointerdown', 150); fire('pointerup', 200)
  expect(s.strokes()).toHaveLength(1)
})
test('볼펜 굵기는 일정, 연필은 필압과 기울기에 반응', () => {
  expect(penStyle('ballpoint', 0.1, 0).width).toBe(penStyle('ballpoint', 0.9, 60).width)
  expect(penStyle('pencil', 0.9, 0).alpha).toBeGreaterThan(penStyle('pencil', 0.1, 0).alpha)
  expect(penStyle('pencil', 0.5, 60).width).toBeGreaterThan(penStyle('pencil', 0.5, 0).width)
})

function recorder() {
  const calls: string[] = []
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (target, key: string) => key in target ? target[key] : (...args: number[]) => calls.push(`${key} ${args.join(' ')}`),
    set: (target, key: string, value) => ((target[key] = value), true),
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
}
const line: Stroke = [0, 10, 20].map(x => ({ x, y: 0, p: 0.5, tilt: 0, t: x }))

test('이미 그린 구간은 다시 그리지 않는다', () => {
  const count = (from: number) => {
    const r = recorder()
    drawStroke(r.ctx, line, 'ballpoint', 1, from)
    return r.calls.filter(c => c.startsWith('lineTo')).length
  }
  expect(count(0)).toBe(2)
  expect(count(2)).toBe(1)
  expect(count(3)).toBe(0)
})
test('연필은 다시 그려도 같은 자국', () => {
  const draw = () => {
    const r = recorder()
    drawStroke(r.ctx, line, 'pencil', 2)
    return r.calls
  }
  expect(draw().length).toBeGreaterThan(10)
  expect(draw()).toEqual(draw())
})

test('펜을 뗄 때의 필압 0은 직전 필압을 따른다', () => {
  const s = createSession()
  s.down(ev(1, 'pen', 0, 0, 0.2, 0)); s.move(ev(1, 'pen', 5, 0, 0.2, 10)); s.up(ev(1, 'pen', 6, 0, 0, 20))
  expect(s.strokes()[0].map(p => p.p)).toEqual([0.2, 0.2, 0.2])
})

test('펜의 옆 버튼이나 지우개 끝은 지우개로 본다', () => {
  const pen = (button: number, buttons: number) => isEraser({ pointerType: 'pen', button, buttons })
  expect(pen(0, 1)).toBe(false)
  expect(pen(-1, 0)).toBe(false)
  expect(pen(0, 3)).toBe(true) // 누른 채 대기
  expect(pen(2, 2)).toBe(true) // 옆 버튼
  expect(pen(5, 32)).toBe(true) // 지우개 끝
  expect(isEraser({ pointerType: 'mouse', button: 2, buttons: 2 })).toBe(false)
})
test('지우개로 시작한 획은 지우개 획이다', () => {
  const s = createSession()
  s.down({ ...ev(1, 'pen', 0, 0), erase: true }); s.move(ev(1, 'pen', 9, 9))
  expect(s.erasing()).toBe(true)
  s.up(ev(1, 'pen', 9, 9))
  s.down(ev(1, 'pen', 0, 0))
  expect(s.erasing()).toBe(false)
})
test('attach는 칸 크기를 기준으로 페이지 좌표를 만든다', () => {
  class Canvas extends EventTarget {
    getBoundingClientRect() { return { left: 10, top: 20, width: 550 } }
    setPointerCapture() {}
  }
  const canvas = new Canvas()
  const fire = (type: string, x: number, y: number, buttons: number) => {
    const e = new Event(type, { cancelable: true })
    Object.assign(e, { pointerId: 1, pointerType: 'pen', button: 0, buttons, clientX: x, clientY: y, pressure: 0.5, tiltX: 0, tiltY: 0 })
    canvas.dispatchEvent(e)
  }
  const s = createSession()
  attach(canvas as unknown as HTMLCanvasElement, s, () => {}, () => 55)
  fire('pointerdown', 120, 75, 3)
  expect(s.erasing()).toBe(true)
  fire('pointerup', 175, 130, 0)
  expect(s.strokes()[0].map(p => [p.x, p.y])).toEqual([[200, 100], [300, 200]])
})
test('색을 고르면 연필과 볼펜에 쓰고, 굵기 배율은 칸 크기와 따로 정한다', () => {
  const draw = (kind: 'pencil' | 'ballpoint', look?: { color?: string; nib?: number }) => {
    const r = recorder()
    drawStroke(r.ctx, line, kind, 0.5, 0, look)
    return r.ctx as unknown as { strokeStyle: string; fillStyle: string; lineWidth: number }
  }
  expect(draw('ballpoint', { color: '#c62828' }).strokeStyle).toBe('#c62828')
  expect(draw('pencil', { color: '#2e7d32' }).fillStyle).toBe('#2e7d32')
  expect(draw('ballpoint').strokeStyle).toBe('#1a2a6c')
  expect(draw('ballpoint', { nib: 3 }).lineWidth).toBeCloseTo(3.6)
  expect(draw('ballpoint').lineWidth).toBeCloseTo(0.6)
})

/** 펜 이벤트: 필압 0은 띄운 상태, held는 어떤 버튼이든 눌린 상태 */
const pen = (pressure: number, held: boolean, x = 0, erase = false): PenEvent =>
  ({ id: 1, type: 'pen', x, y: x, pressure, tiltX: 0, tiltY: 0, t: x, held, erase })

test('펜을 띄운 채 버튼을 눌렀다 떼면 선 없이 버튼 누름 한 번이다', () => {
  const s = createSession()
  s.down(pen(0, true, 1)); s.move(pen(0, true, 9))
  expect(s.current()).toBeNull()
  s.up(pen(0, false, 12))
  expect(s.strokes()).toEqual([])
  expect(s.takeClick()).toBe(true)
  expect(s.takeClick()).toBe(false)
})
test('누름 없이 움직임으로만 버튼이 알려져도 버튼 누름이다', () => {
  const s = createSession()
  s.move(pen(0, true, 1)); s.move(pen(0, false, 2))
  expect(s.takeClick()).toBe(true)
  s.move(pen(0, false, 3))
  expect(s.takeClick()).toBe(false)
})
test('띄운 채 누르고 대면 지우개이고, 떼었다 다시 대도 지우개다', () => {
  const s = createSession()
  s.down(pen(0, true, 1)); s.move(pen(0, true, 2))
  s.move(pen(0.5, true, 3)); s.move(pen(0.5, true, 4))
  expect(s.current()).toHaveLength(2)
  expect(s.erasing()).toBe(true)
  s.move(pen(0, true, 5))
  expect(s.current()).toBeNull()
  expect(s.strokes()).toHaveLength(1)
  s.move(pen(0.5, true, 6))
  expect(s.erasing()).toBe(true)
  s.up(pen(0, false, 7))
  expect(s.strokes()).toHaveLength(2)
  expect(s.takeClick()).toBe(false)
})
test('살짝 닿아 필압 0으로 시작한 획은 그대로 글씨다', () => {
  const s = createSession()
  s.down(pen(0, true, 1)); s.move(pen(0.3, true, 2)); s.move(pen(0.4, true, 3))
  expect(s.erasing()).toBe(false)
  s.up(pen(0, false, 4))
  expect(s.strokes()).toHaveLength(1)
  s.down(pen(0, true, 5)); s.up(pen(0, false, 5))
  expect(s.takeClick()).toBe(false)
})
test('펜이 멀어지거나 취소되면 버튼 상태를 잊는다', () => {
  const s = createSession()
  s.down(pen(0, true, 1)); s.move(pen(0, true, 2)); s.leave()
  s.up(pen(0, false, 3))
  expect(s.takeClick()).toBe(false)
  s.down(pen(0, true, 4)); s.move(pen(0, true, 5)); s.cancel(pen(0, false, 6))
  s.down(pen(0.5, false, 7))
  expect(s.erasing()).toBe(false)
})
