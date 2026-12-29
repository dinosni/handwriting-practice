import type { Point, Stroke, XY } from '../types.ts'

/** x, y는 칸 좌표 */
export type PenEvent = { id: number; type: 'pen' | 'touch' | 'mouse'; x: number; y: number; pressure: number; tiltX: number; tiltY: number; t: number; erase?: boolean; held?: boolean }

/** 펜의 옆 버튼(2)이나 지우개 끝(32). 기기와 브라우저가 알려줄 때만 동작한다. */
export function isEraser(e: { pointerType: string; button: number; buttons: number }): boolean {
  return e.pointerType === 'pen' && (e.button === 2 || e.button === 5 || (e.buttons & 34) !== 0)
}

export type Session = ReturnType<typeof createSession>

export function createSession() {
  let done: Stroke[] = []
  let active: { id: number; type: PenEvent['type']; stroke: Stroke; air?: boolean } | null = null
  let erase = false
  // 펜을 띄운 채 옆 버튼을 누르고 있는 상태. seen: 띄운 채 누른 것이 확인됨, used: 그대로 대서 지웠음
  // 갤럭시탭은 댄 뒤의 버튼은 알려주지 않아도 띄운 채 누른 것은 알려준다
  let air: { seen: boolean; used: boolean } | null = null
  let clicked = false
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

  const finish = () => {
    done.push(active!.stroke)
    active = null
  }
  /** 띄운 채 누른 버튼과 관련된 동작이면 처리하고 true */
  const barrel = (e: PenEvent, moved: boolean): boolean => {
    if (e.type !== 'pen' || (active && !active.air)) return false
    if (e.pressure > 0) {
      if (active || !air) return false
      // 띄운 채 누른 것이 확인되지 않았다면 살짝 닿은 보통 획이다
      const rubbing = air.seen
      active = { id: e.id, type: e.type, stroke: [point(e)], air: rubbing }
      erase = rubbing || e.erase === true
      if (rubbing) air.used = true
      else air = null
      return true
    }
    if (e.held) {
      if (active) finish()
      air = { seen: moved || air !== null, used: air?.used ?? false }
      return true
    }
    if (!air) return false
    if (active) finish()
    if (air.seen && !air.used) clicked = true
    air = null
    return true
  }

  return {
    down(e: PenEvent) {
      if (e.type === 'pen') {
        penSeen = true
        if (active?.type === 'touch') active = null
      }
      if (barrel(e, false)) return
      if (active || (e.type === 'touch' && penSeen)) return
      active = { id: e.id, type: e.type, stroke: [point(e)] }
      erase = e.erase === true
    },
    move(e: PenEvent) {
      if (e.type === 'pen') penSeen = true
      if (barrel(e, true)) return
      if (active?.id === e.id) add(e)
    },
    up(e: PenEvent) {
      if (barrel(e, false)) return
      if (active?.id !== e.id) return
      add(e)
      finish()
    },
    /** 펜이 화면에서 멀어짐 */
    leave() {
      if (!active) air = null
    },
    /** 띄운 채 버튼을 눌렀다 뗀 적이 있으면 한 번만 true */
    takeClick() {
      const was = clicked
      clicked = false
      return was
    },
    cancel(e: PenEvent) {
      air = null
      if (active?.id === e.id) active = null
    },
    undo() {
      done.pop()
    },
    clear() {
      done = []
      active = null
      air = null
      clicked = false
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
    return { id: e.pointerId, type: e.pointerType as PenEvent['type'], x, y, pressure: e.pressure, tiltX: e.tiltX, tiltY: e.tiltY, t: e.timeStamp, erase: isEraser(e), held: e.buttons !== 0 }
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
    pointerleave: () => session.leave(),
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
