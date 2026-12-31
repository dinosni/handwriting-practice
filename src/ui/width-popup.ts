import { t } from '../i18n.ts'
import { drawStroke, PEN_SIZE, penSize, widthOf, type PenKind } from '../ink/pens.ts'
import type { Stroke } from '../types.ts'
import { button, h } from './dom.ts'

/** 미리보기 선: 물결 모양으로 천천히, 점점 세게 눌렀다 뗀다. 좌표는 CSS px */
export const previewStroke = (width: number, height: number): Stroke => Array.from({ length: 90 }, (_, i) => {
  const at = i / 89
  return { x: 24 + (width - 48) * at, y: height / 2 - Math.sin(at * Math.PI * 2) * height * 0.26, p: 0.3 + 0.45 * Math.sin(at * Math.PI), tilt: 0, t: i * 14 }
})

/** 펜 굵기를 숫자로 고르고, 지금 펜과 색으로 그은 선을 실제 굵기로 미리 보는 창. nib는 굵기 1배가 몇 CSS px인지 */
export function widthPopup({ width, pen, color, nib, onChange, onClose }: {
  width: number; pen: PenKind; color: string; nib: number
  onChange(width: number): void
  onClose(): void
}): { node: HTMLElement; stop(): void } {
  let size = penSize(width)
  const [w, hgt] = [320, 120]
  const ratio = window.devicePixelRatio
  const canvas = h('canvas', { className: 'preview', width: w * ratio, height: hgt * ratio })
  canvas.setAttribute('aria-label', t('굵기 미리보기'))
  const ctx = canvas.getContext('2d')!
  const slider = h('input', { type: 'range', min: String(PEN_SIZE.min), max: String(PEN_SIZE.max) })
  const number = h('input', { type: 'number', min: String(PEN_SIZE.min), max: String(PEN_SIZE.max), inputMode: 'numeric' })
  for (const input of [slider, number]) input.setAttribute('aria-label', t('펜 굵기'))
  const thinner = button('−', () => set(size - 1))
  const thicker = button('+', () => set(size + 1))
  thinner.setAttribute('aria-label', t('펜 가늘게'))
  thicker.setAttribute('aria-label', t('펜 굵게'))

  /** typing이면 적고 있는 숫자 칸을 고쳐 쓰지 않는다 */
  function show(typing = false) {
    slider.value = String(size)
    if (!typing) number.value = String(size)
    thinner.disabled = size <= PEN_SIZE.min
    thicker.disabled = size >= PEN_SIZE.max
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    drawStroke(ctx, previewStroke(w, hgt), pen, ratio, 0, { color, nib: nib * widthOf(size) * ratio, done: true })
  }
  function set(next: number, typing = false) {
    size = penSize(widthOf(next))
    show(typing)
    onChange(widthOf(size))
  }
  slider.oninput = () => set(Number(slider.value))
  number.oninput = () => {
    if (number.value !== '') set(Number(number.value), true)
  }
  number.onblur = () => show()

  const node = h('div', { className: 'popup' },
    h('div', { className: 'panel width' },
      h('strong', {}, t('펜 굵기')), canvas,
      h('div', { className: 'size' }, thinner, slider, thicker, number),
      button(t('닫기'), onClose, 'main')))
  node.setAttribute('role', 'dialog')
  node.setAttribute('aria-label', t('펜 굵기'))
  show()
  return { node, stop() {} }
}
