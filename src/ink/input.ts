import type { Point, Stroke, XY } from '../types.ts'

/** x, y는 칸 좌표 */
export type PenEvent = { id: number; type: 'pen' | 'touch' | 'mouse'; x: number; y: number; pressure: number; tiltX: number; tiltY: number; t: number; erase?: boolean }

/** 펜의 옆 버튼(2)이나 지우개 끝(32). 기기와 브라우저가 알려줄 때만 동작한다. */
export function isEraser(e: { pointerType: string; button: number; buttons: number }): boolean {
  return e.pointerType === 'pen' && (e.button === 2 || e.button === 5 || (e.buttons & 34) !== 0)
}

export type Session = ReturnType<typeof createSession>

export function createSession() {
  let done: Stroke[] = []
  let active: { id: number; type: PenEvent['type']; stroke: Stroke } | null = null
  let erase = false
  // 펜을 한 번이라도 본 뒤의 손 터치는 손바닥으로 본다
  let penSeen = false

  const point = (e: PenEvent, previous?: Point): Point => {
    let p = e.pressure
    if (e.type !== 'pen' || p === 0) {
      // 필압이 없으면 속도로 대신한다
      const dt = previous ? e.t - previous.t : 0
      const speed = previous && dt > 0 ? Math.hypot(e.x - previous.x, e.y - previous.y) / dt : 0
      p = Math.min(0.8, Math.max(0.2, 0.8 - 2 * speed))
    }
    return { x: e.x, y: e.y, p, tilt: Math.max(Math.abs(e.tiltX), Math.abs(e.tiltY)), t: e.t }
  }
  const add = (e: PenEvent) => {
    const { stroke } = active!
    const last = stroke[stroke.length - 1]
    if (last.x === e.x && last.y === e.y) return
    const next = point(e, last)
    // 펜을 떼는 순간의 필압 0은 값이 없는 것이 아니라 뗀 것이다
    if (e.type === 'pen' && e.pressure === 0) next.p = last.p
    stroke.push(next)
  }

  return {
    down(e: PenEvent) {
      if (e.type === 'pen') {
        penSeen = true
        if (active?.type === 'touch') active = null
      }
      if (active || (e.type === 'touch' && penSeen)) return
      active = { id: e.id, type: e.type, stroke: [point(e)] }
      erase = e.erase === true
    },
    move(e: PenEvent) {
      if (e.type === 'pen') penSeen = true
      if (active?.id === e.id) add(e)
    },
    up(e: PenEvent) {
      if (active?.id !== e.id) return
      add(e)
      done.push(active.stroke)
      active = null
    },
    cancel(e: PenEvent) {
      if (active?.id === e.id) active = null
    },
    undo() {
      done.pop()
    },
    clear() {
      done = []
      active = null
    },
    strokes: (): Stroke[] => [...done],
    current: (): Stroke | null => active?.stroke ?? null,
    /** 마지막으로 시작한 획이 지우개였는가 */
    erasing: () => erase,
  }
}

export function toCell(clientX: number, clientY: number, rect: { left: number; top: number; width: number }): XY {
  return [((clientX - rect.left) * 100) / rect.width, ((clientY - rect.top) * 100) / rect.width]
}

/** cellPx를 주면 좌표는 그 크기를 100으로 본 페이지 좌표, 없으면 캔버스 너비가 100 */
export function attach(canvas: HTMLCanvasElement, session: Session, onChange: () => void, cellPx?: () => number): () => void {
  const convert = (e: PointerEvent): PenEvent => {
    const rect = canvas.getBoundingClientRect()
    const [x, y] = toCell(e.clientX, e.clientY, cellPx ? { left: rect.left, top: rect.top, width: cellPx() } : rect)
    return { id: e.pointerId, type: e.pointerType as PenEvent['type'], x, y, pressure: e.pressure, tiltX: e.tiltX, tiltY: e.tiltY, t: e.timeStamp, erase: isEraser(e) }
  }
  const handlers: Record<string, (e: PointerEvent) => void> = {
    pointerdown(e) {
      e.preventDefault()
      if (e.pointerType === 'mouse' && e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      session.down(convert(e))
    },
    pointermove(e) {
      // 보안 연결이 아니면 getCoalescedEvents가 없다
      const events = e.getCoalescedEvents?.() ?? []
      for (const each of events.length ? events : [e]) session.move(convert(each))
    },
    pointerup: e => session.up(convert(e)),
    pointercancel: e => session.cancel(convert(e)),
    contextmenu: e => e.preventDefault(),
  }
  const listeners = Object.entries(handlers).map(([type, handle]) => {
    const listener = (e: Event) => {
      handle(e as PointerEvent)
      onChange()
    }
    canvas.addEventListener(type, listener)
    return [type, listener] as const
  })
  return () => listeners.forEach(([type, listener]) => canvas.removeEventListener(type, listener))
}
