import { expect, test } from 'vitest'
import { createStore } from '../src/store.ts'

const memory = () => {
  const data = new Map<string, string>()
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) } as unknown as Storage
}

test('기본 설정', () => {
  expect(createStore(null).settings()).toEqual({ level: 'general', leftHanded: false, pen: 'pencil', color: '#222222', cell: null, includeDone: false, font: 'basic', width: 1, lang: 'ko', fontEn: 'andika' })
})
test('설정과 익힌 글자는 다시 열어도 남는다', () => {
  const storage = memory()
  const first = createStore(storage)
  first.saveSettings({ level: 'teen', leftHanded: true, pen: 'ballpoint', color: '#c62828', cell: 65, includeDone: false, font: 'basic', width: 1.8, lang: 'en', fontEn: 'playwrite' })
  first.markMastered('가'); first.markMastered('가')
  const second = createStore(storage)
  expect(second.settings()).toEqual({ level: 'teen', leftHanded: true, pen: 'ballpoint', color: '#c62828', cell: 65, includeDone: false, font: 'basic', width: 1.8, lang: 'en', fontEn: 'playwrite' })
  expect(second.mastered()).toEqual(['가'])
})
test('깨진 저장값이나 저장 실패에도 동작', () => {
  const bad = { getItem: () => '{', setItem: () => { throw new Error('quota') } } as unknown as Storage
  const s = createStore(bad)
  expect(s.mastered()).toEqual([])
  expect(() => s.markMastered('가')).not.toThrow()
  expect(s.mastered()).toEqual(['가'])
})
test('모양이 다른 저장값은 버린다', () => {
  const odd = { getItem: () => '{"level":"x"}', setItem: () => {} } as unknown as Storage
  const s = createStore(odd)
  expect(s.settings().level).toBe('general')
  expect(s.mastered()).toEqual([])
})
test('1단계에 저장한 설정은 그대로 읽히고, 모르는 색과 칸 크기는 기본값', () => {
  const read = (json: string) => createStore({ getItem: (k: string) => k === 'settings' ? json : null, setItem: () => {} } as unknown as Storage).settings()
  expect(read('{"level":"child","leftHanded":true,"pen":"ballpoint"}')).toEqual({ level: 'child', leftHanded: true, pen: 'ballpoint', color: '#222222', cell: null, includeDone: false, font: 'basic', width: 1, lang: 'ko', fontEn: 'andika' })
  expect(read('{"color":"url(x)","cell":9999}')).toMatchObject({ color: '#222222', cell: null, includeDone: false })
})

test('완료한 글을 저장하고 지울 수 있다', () => {
  const storage = memory()
  const store = createStore(storage)
  store.markDone('K001'); store.markDone('K002'); store.markDone('K001')
  expect(createStore(storage).done()).toEqual(['K001', 'K002'])
  store.clearDone(['K001'])
  expect(createStore(storage).done()).toEqual(['K002'])
})
test('완료한 글도 다시 나오기는 기본이 꺼짐', () => {
  const storage = memory()
  const store = createStore(storage)
  expect(store.settings().includeDone).toBe(false)
  store.saveSettings({ ...store.settings(), includeDone: true })
  expect(createStore(storage).settings().includeDone).toBe(true)
})

test('고른 글꼴은 다시 열어도 남고, 모르는 값은 정자', () => {
  const storage = memory()
  const store = createStore(storage)
  store.saveSettings({ ...store.settings(), font: 'brush' })
  expect(createStore(storage).settings().font).toBe('brush')
  storage.setItem('settings', '{"font":"comic"}')
  expect(createStore(storage).settings().font).toBe('basic')
})

test('사인펜과 붓펜도 다시 열면 남는다', () => {
  for (const pen of ['sign', 'brush'] as const) {
    const storage = memory()
    const store = createStore(storage)
    store.saveSettings({ ...store.settings(), pen })
    expect(createStore(storage).settings().pen).toBe(pen)
  }
})

test('펜 굵기는 정해 둔 단계만 받아들인다', () => {
  const read = (width: unknown) => {
    const storage = memory()
    storage.setItem('settings', JSON.stringify({ width }))
    return createStore(storage).settings().width
  }
  expect([read(2.4), read(100), read('1.8'), read(undefined)]).toEqual([2.4, 1, 1, 1])
})
