import { expect, test } from 'vitest'
import { createTwoFingerTap, type TapEvent } from '../src/ink/tap.ts'

const event = (type: 'pen' | 'touch', id: number, t: number, x = 100, y = 100): TapEvent => ({ type, id, t, x, y })

/** 펜을 한 번 쓴 뒤(0~100ms)의 상태에서 시작한다 */
function setup(usePen = true) {
  let taps = 0
  const tap = createTwoFingerTap(() => taps++)
  if (usePen) { tap.down(event('pen', 1, 0)); tap.up(event('pen', 1, 100)) }
  return { tap, taps: () => taps }
}
const twoFingers = (tap: ReturnType<typeof createTwoFingerTap>, at: number, lasts = 120) => {
  tap.down(event('touch', 2, at)); tap.down(event('touch', 3, at + 20, 200))
  tap.up(event('touch', 2, at + lasts)); tap.up(event('touch', 3, at + lasts + 10, 200))
}

test('펜을 쓰는 사람이 두 손가락으로 톡 치면 한 번 알린다', () => {
  const { tap, taps } = setup()
  twoFingers(tap, 2000)
  expect(taps()).toBe(1)
  twoFingers(tap, 3000)
  expect(taps()).toBe(2)
})

test('펜을 쓴 적이 없으면 손가락으로 쓰는 중일 수 있어 알리지 않는다', () => {
  const { tap, taps } = setup(false)
  twoFingers(tap, 2000)
  expect(taps()).toBe(0)
})

test('한 손가락, 세 손가락, 움직인 손, 오래 댄 손, 따로 댄 손은 톡 치기가 아니다', () => {
  const { tap, taps } = setup()
  tap.down(event('touch', 2, 2000)); tap.up(event('touch', 2, 2100))
  tap.down(event('touch', 2, 3000)); tap.down(event('touch', 3, 3010)); tap.down(event('touch', 4, 3020))
  for (const id of [2, 3, 4]) tap.up(event('touch', id, 3100))
  tap.down(event('touch', 2, 4000)); tap.down(event('touch', 3, 4010, 200)); tap.move(event('touch', 2, 4050, 140))
  tap.up(event('touch', 2, 4100, 140)); tap.up(event('touch', 3, 4100, 200))
  twoFingers(tap, 5000, 600)
  tap.down(event('touch', 2, 7000)); tap.down(event('touch', 3, 7200)); tap.up(event('touch', 2, 7250)); tap.up(event('touch', 3, 7250))
  expect(taps()).toBe(0)
})

test('글씨를 쓰는 중이거나 막 쓴 뒤에 닿은 손바닥은 알리지 않는다', () => {
  const { tap, taps } = setup()
  tap.down(event('pen', 1, 2000))
  twoFingers(tap, 2050)
  tap.up(event('pen', 1, 2500))
  twoFingers(tap, 2700)
  // 손이 먼저 닿고 펜이 따라 닿은 경우
  tap.down(event('touch', 2, 5000)); tap.down(event('touch', 3, 5010))
  tap.down(event('pen', 1, 5050)); tap.up(event('pen', 1, 5100))
  tap.up(event('touch', 2, 5120)); tap.up(event('touch', 3, 5120))
  expect(taps()).toBe(0)
})

test('끊긴 터치는 알리지 않고 다음 톡 치기는 알아본다', () => {
  const { tap, taps } = setup()
  tap.down(event('touch', 2, 2000)); tap.down(event('touch', 3, 2010))
  tap.cancel(event('touch', 2, 2050)); tap.up(event('touch', 3, 2100))
  expect(taps()).toBe(0)
  twoFingers(tap, 3000)
  expect(taps()).toBe(1)
})
