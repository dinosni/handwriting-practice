export type TapEvent = { id: number; type: string; x: number; y: number; t: number }

/** 두 손가락이 닿는 시각의 차이, 대고 있는 시간(ms), 움직여도 되는 거리(px) */
const TOGETHER = 120
const HOLD = 350
const STILL = 12
/** 펜을 뗀 뒤 이만큼은 손이 닿아도 손바닥으로 본다(ms) */
const AFTER_PEN = 800

/** 펜을 쓰는 사람이 두 손가락으로 톡 치면 onTap을 부른다. 애플펜슬에는 되돌리는 버튼이 없어서다 */
export function createTwoFingerTap(onTap: () => void) {
  let penSeen = false
  let penDown = false
  let penLast = -Infinity
  const touches = new Map<number, TapEvent>()
  let start = 0
  let count = 0
  let spoiled = false

  return {
    down(e: TapEvent) {
      if (e.type === 'pen') {
        penSeen = penDown = true
        spoiled = true
        return
      }
      if (e.type !== 'touch') return
      if (!touches.size) {
        start = e.t
        count = 0
        spoiled = penDown || e.t - penLast < AFTER_PEN
      }
      touches.set(e.id, e)
      if (++count > 2 || e.t - start > TOGETHER) spoiled = true
    },
    move(e: TapEvent) {
      const from = touches.get(e.id)
      if (e.type === 'touch' && from && Math.hypot(e.x - from.x, e.y - from.y) > STILL) spoiled = true
    },
    up(e: TapEvent) {
      if (e.type === 'pen') {
        penDown = false
        penLast = e.t
        return
      }
      if (!touches.delete(e.id) || touches.size) return
      if (!spoiled && penSeen && count === 2 && e.t - start < HOLD) onTap()
    },
    cancel(e: TapEvent) {
      if (e.type === 'pen') penDown = false
      else if (touches.delete(e.id)) spoiled = true
    },
  }
}
