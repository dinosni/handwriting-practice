import { t } from '../i18n.ts'
import { attach, createSession } from '../ink/input.ts'
import { createPenLog } from '../ink/pen-log.ts'
import { button, h } from './dom.ts'

/** 기기마다 다른 S펜 버튼 신호를 눈으로 확인하는 화면. 정리 함수를 돌려준다. */
export function penCheckScreen(root: HTMLElement, onExit: () => void): () => void {
  const log = createPenLog()
  const session = createSession()
  let clicks = 0
  let rubs = 0
  let strokes = 0
  const pad = h('canvas')
  const summary = h('p')
  const output = h('pre')

  const render = () => {
    summary.textContent = t('버튼 누름 {clicks}번 · 지우개로 알아본 획 {rubs}개 · 글씨 획 {strokes}개', { clicks, rubs, strokes })
    output.textContent = log.lines().join('\n')
  }
  const record = (e: Event) => {
    const p = e as PointerEvent
    log.add({ type: p.type, pointerType: p.pointerType ?? '', button: p.button, buttons: p.buttons, pressure: p.pressure ?? 0 })
    render()
  }
  const types = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave', 'contextmenu']

  root.replaceChildren(
    h('header', {}, button(t('← 목록'), onExit), h('h1', {}, t('S펜 버튼 확인'))),
    h('ol', {},
      h('li', {}, t('펜을 상자 위에 띄운 채 옆 버튼을 한 번 눌렀다 뗍니다.')),
      h('li', {}, t('옆 버튼을 누른 채 상자를 문지릅니다.')),
      h('li', {}, t('버튼 없이 선을 하나 긋습니다.'))),
    h('div', { className: 'pen-check' }, pad),
    summary,
    output,
  )
  types.forEach(type => pad.addEventListener(type, record))
  const detach = attach(pad, session, () => {
    if (session.takeClick()) clicks++
    for (const _ of session.strokes()) {
      if (session.erasing()) rubs++
      else strokes++
    }
    if (session.strokes().length) session.clear()
    render()
  })
  render()

  return () => {
    detach()
    types.forEach(type => pad.removeEventListener(type, record))
  }
}
