import { getGlyph, hasGlyph } from '../data/glyphs.ts'
import { japaneseStrokes } from '../data/kanji.ts'
import { letterStrokes } from '../data/letters.ts'
import { t } from '../i18n.ts'
import type { XY } from '../types.ts'
import { button, h } from './dom.ts'
import { animate, drawGrid, drawLetterLines } from './guide.ts'

/** 글에 나온 글자의 획. 한글과 영어는 바로 있고, 일본어는 자료를 받아야 한다 */
async function strokesOf(chars: string[], lang: 'ko' | 'en' | 'ja'): Promise<Map<string, XY[][]>> {
  if (lang === 'ja') return japaneseStrokes(chars)
  return new Map(chars.flatMap(c => {
    const strokes = lang === 'en' ? letterStrokes(c) : hasGlyph(c) ? getGlyph(c).layouts[0].strokes : undefined
    return strokes ? [[c, strokes] as const] : []
  }))
}

/** 획순을 크게 보여주는 창. 글에 나온 글자를 골라 본다. */
export function strokesPopup(text: string, lang: 'ko' | 'en' | 'ja', onClose: () => void): { node: HTMLElement; stop(): void } {
  const canvas = h('canvas')
  const ctx = canvas.getContext('2d')!
  let strokes = new Map<string, XY[][]>()
  let current = ''
  let closed = false
  let animation: ReturnType<typeof animate> | null = null
  const chips = h('div', { className: 'group chips' })
  chips.lang = lang
  const note = h('p', {}, t('획순을 불러오는 중이에요.'))
  const again = button(t('다시 보기'), () => play())
  again.disabled = true

  function play() {
    animation?.stop()
    const side = Math.round((canvas.clientWidth || 320) * window.devicePixelRatio)
    canvas.width = canvas.height = side
    const shape = strokes.get(current)!
    animation = animate(ctx, shape, side, lang === 'en' ? drawLetterLines : drawGrid)
    note.textContent = t('모두 {n}획', { n: shape.length })
  }
  /** 단추를 다시 만들면 밀어 둔 자리가 처음으로 돌아가므로 표시만 바꾼다 */
  function choose(c: string, chip: HTMLElement) {
    current = c
    for (const other of chips.children) other.classList.toggle('on', other === chip)
    chip.scrollIntoView({ block: 'nearest', inline: 'center' })
    play()
  }
  const stop = () => {
    closed = true
    animation?.stop()
  }
  const node = h('div', { className: 'popup' },
    h('div', { className: 'panel strokes' }, chips, canvas, note,
      lang === 'ja' ? h('small', {}, `${t('획순 자료')}: KanjiVG (CC BY-SA 3.0)`) : null,
      h('div', { className: 'group' }, again, button(t('닫기'), () => (stop(), onClose()), 'main'))))
  node.setAttribute('role', 'dialog')
  node.setAttribute('aria-label', t('획순 보기'))
  // 화면에 붙은 뒤에야 크기를 알 수 있다
  requestAnimationFrame(() => {
    strokesOf([...new Set(text)], lang).then(found => {
      if (closed) return
      strokes = found
      if (!strokes.size) {
        note.textContent = t('이 글에는 획순을 보여줄 글자가 없어요.')
        return
      }
      chips.replaceChildren(...[...strokes.keys()].map(c => {
        const chip = button(c, () => choose(c, chip))
        return chip
      }))
      again.disabled = false
      choose([...strokes.keys()][0], chips.children[0] as HTMLElement)
    }, () => {
      note.textContent = t('획순을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.')
    })
  })
  return { node, stop }
}
