import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { ADS, createAdBox } from '../src/ads.ts'

/** 광고 칸이 쓰는 만큼만 흉내 낸 문서 */
type Fake = {
  tag: string; attributes: Record<string, string>; children: Fake[]; className: string; hidden: boolean; async: boolean; src: string; crossOrigin: string
  setAttribute(name: string, value: string): void; append(...nodes: Fake[]): void
}
function fakeDocument() {
  const element = (tag: string): Fake => {
    const attributes: Record<string, string> = {}
    const children: Fake[] = []
    return {
      tag, attributes, children, className: '', hidden: false, async: false, src: '', crossOrigin: '',
      setAttribute: (name, value) => void (attributes[name] = value),
      append: (...nodes) => void children.push(...nodes),
    }
  }
  const doc = { createElement: element, head: element('head'), body: element('body') }
  const view = { adsbygoogle: undefined as unknown[] | undefined }
  return { doc, view }
}
const make = (config: typeof ADS) => {
  const { doc, view } = fakeDocument()
  return { doc, view, box: createAdBox(config, doc as unknown as Document, view) }
}
const ID = { client: 'ca-pub-0000000000000000', slot: '1234567890' }

test('애드센스 번호가 없으면 아무것도 싣지 않고 밖에서 받지도 않는다', () => {
  expect(ADS.client).toBe('')
  const { doc, view, box } = make({ client: '', slot: '' })
  box.show()
  box.hide()
  expect(doc.head.children).toEqual([])
  expect(doc.body.children).toEqual([])
  expect(view.adsbygoogle).toBeUndefined()
})

test('처음 보일 때 한 번만 싣고, 화면을 다시 그려도 광고를 새로 청하지 않는다', () => {
  const { doc, view, box } = make(ID)
  expect(doc.body.children).toEqual([])
  box.show()
  box.show()
  box.hide()
  box.show()
  expect(doc.head.children.length).toBe(1)
  expect(doc.head.children[0].src).toContain('adsbygoogle.js?client=ca-pub-0000000000000000')
  expect(doc.body.children.length).toBe(1)
  expect(view.adsbygoogle!.length).toBe(1)
})

test('심사를 받기 전에는 광고 단위 없이 스크립트만 싣는다', () => {
  const { doc, view, box } = make({ client: ID.client, slot: '' })
  box.show()
  expect(doc.head.children.length).toBe(1)
  expect(doc.body.children).toEqual([])
  expect(view.adsbygoogle).toBeUndefined()
})

test('광고 요청에는 아동 대상 표시를 붙인다', () => {
  const { doc, box } = make(ID)
  box.show()
  const unit = doc.body.children[0].children[0]
  expect(unit.tag).toBe('ins')
  expect(unit.className).toBe('adsbygoogle')
  expect(unit.attributes).toMatchObject({ 'data-ad-client': ID.client, 'data-ad-slot': ID.slot, 'data-tag-for-age-treatment': '1' })
})

test('쓰기 화면에서는 광고 칸을 감춘다', () => {
  const { doc, box } = make(ID)
  box.show()
  box.hide()
  expect(doc.body.children[0].hidden).toBe(true)
  box.show()
  expect(doc.body.children[0].hidden).toBe(false)
  // 목록 화면에서만 보이고, 글을 쓰거나 S펜을 확인하는 화면으로 갈 때는 먼저 감춘다
  const app = readFileSync(new URL('../src/ui/app.ts', import.meta.url), 'utf8')
  expect(app.match(/ads\.hide\(\)/g)!.length).toBeGreaterThanOrEqual(2)
  expect(app).toContain('ads.show()')
})
