import { getGlyph, hasGlyph } from '../data/glyphs.ts'
import { t } from '../i18n.ts'
import { button, h } from './dom.ts'
import { animate } from './guide.ts'

/** 획순을 크게 보여주는 창. 글에 나온 글자를 골라 본다. */
export function strokesPopup(text: string, onClose: () => void): { node: HTMLElement; stop(): void } {
  const chars = [...new Set(text)].filter(hasGlyph)
  const canvas = h('canvas')
  const ctx = canvas.getContext('2d')!
  let current = chars[0]
  let animation: ReturnType<typeof animate> | null = null
  const chips = h('div', { className: 'group chips' })
  const play = () => {
    animation?.stop()
    const side = Math.round((canvas.clientWidth || 320) * window.devicePixelRatio)
    canvas.width = canvas.height = side
    animation = animate(ctx, getGlyph(current).layouts[0], side)
    chips.replaceChildren(...chars.map(c => button(c, () => ((current = c), play()), c === current ? 'on' : '')))
  }
  const stop = () => animation?.stop()
  const node = h('div', { className: 'popup' },
    h('div', { className: 'panel' }, chips, canvas,
      h('div', { className: 'group' }, button(t('다시 보기'), play), button(t('닫기'), () => (stop(), onClose()), 'main'))))
  node.setAttribute('role', 'dialog')
  node.setAttribute('aria-label', t('획순 보기'))
  // 화면에 붙은 뒤에야 크기를 알 수 있다
  requestAnimationFrame(play)
  return { node, stop }
}
