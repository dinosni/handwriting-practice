import { expect, test } from 'vitest'
import { recolor, selectSlot } from '../src/ink/palette.ts'
import { createStore } from '../src/store.ts'

const five = ['#222222', '#1a3fa0', '#c62828', '#2e7d32', '#6a1b9a']
const read = (json: string) => createStore({ getItem: (k: string) => (k === 'settings' ? json : null), setItem: () => {} } as unknown as Storage).settings()

test('처음에는 색 다섯 칸이 검정·파랑·빨강·초록·보라', () => {
  expect(createStore(null).settings()).toMatchObject({ colors: five, slot: 0, color: '#222222' })
})
test('칸을 고르면 그 칸의 색으로 쓴다', () => {
  expect(selectSlot(createStore(null).settings(), 2)).toMatchObject({ slot: 2, color: '#c62828', colors: five })
})
test('스펙트럼에서 고른 색은 지금 칸을 바꾸고, 다른 칸은 그대로 둔다', () => {
  const next = recolor(selectSlot(createStore(null).settings(), 1), '#12ab34')
  expect(next).toMatchObject({ slot: 1, color: '#12ab34', colors: ['#222222', '#12ab34', '#c62828', '#2e7d32', '#6a1b9a'] })
})
test('두 칸이 같은 색이어도 고른 칸을 기억한다', () => {
  const same = recolor(selectSlot(createStore(null).settings(), 3), '#222222')
  expect(read(JSON.stringify(same))).toMatchObject({ slot: 3, color: '#222222' })
})
test('예전에 저장한 색은 같은 색 칸을 고르고, 다섯 색에 없으면 마지막 칸에 넣는다', () => {
  expect(read('{"color":"#c62828"}')).toMatchObject({ slot: 2, color: '#c62828', colors: five })
  expect(read('{"color":"#12ab34"}')).toMatchObject({ slot: 4, color: '#12ab34', colors: [...five.slice(0, 4), '#12ab34'] })
})
test('모양이 틀린 색 목록과 칸 번호는 기본값', () => {
  expect(read('{"colors":["#222222","red"],"slot":9}')).toMatchObject({ colors: five, slot: 0 })
})
