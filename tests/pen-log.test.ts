import { expect, test } from 'vitest'
import { createPenLog } from '../src/ink/pen-log.ts'

const e = (type: string, buttons: number, pressure: number) => ({ type, pointerType: 'pen', button: buttons ? 0 : -1, buttons, pressure })

test('같은 모양의 신호가 이어지면 한 줄에 횟수를 센다', () => {
  const log = createPenLog()
  log.add(e('pointermove', 0, 0)); log.add(e('pointermove', 0, 0)); log.add(e('pointermove', 1, 0))
  expect(log.lines()).toEqual([
    'pointermove · pen · button -1 · buttons 0 · 필압 0 ×2',
    'pointermove · pen · button 0 · buttons 1 · 필압 0',
  ])
})
test('최근 줄만 남기고, 종류가 없으면 (없음)으로 적는다', () => {
  const log = createPenLog(2)
  log.add(e('pointerdown', 1, 0.5)); log.add(e('pointerup', 0, 0))
  log.add({ type: 'contextmenu', pointerType: '', button: 2, buttons: 0, pressure: 0 })
  expect(log.lines()).toEqual([
    'pointerup · pen · button -1 · buttons 0 · 필압 0',
    'contextmenu · (없음) · button 2 · buttons 0 · 필압 0',
  ])
})
