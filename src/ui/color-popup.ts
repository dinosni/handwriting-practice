import { t } from '../i18n.ts'
import { hexToRgb, hsvToRgb, rgbToHex, rgbToHsv } from '../ink/color.ts'
import { button, h } from './dom.ts'

/** 색 스펙트럼과 RGB 값으로 글씨 색을 고르는 창. 가로는 색조, 세로는 채도, 아래 막대는 밝기 */
export function colorPopup(current: string, onPick: (color: string) => void, onClose: () => void): { node: HTMLElement; stop(): void } {
  let color = current
  let [hue, saturation, value] = rgbToHsv(...hexToRgb(current))

  const canvas = h('canvas', { className: 'spectrum', width: 360, height: 200 })
  canvas.setAttribute('aria-label', t('색 스펙트럼'))
  const ctx = canvas.getContext('2d')!
  const brightness = h('input', { type: 'range', min: '0', max: '100', className: 'brightness' })
  brightness.setAttribute('aria-label', t('밝기'))
  const preview = h('i')
  const code = h('code')
  const fields = ['R', 'G', 'B'].map(name => {
    const input = h('input', { type: 'number', min: '0', max: '255', inputMode: 'numeric' })
    input.setAttribute('aria-label', name)
    return { name, input }
  })

  /** from은 값을 바꾼 곳. 그 칸은 다시 쓰지 않는다 */
  function show(from?: 'rgb') {
    // 스펙트럼은 늘 가장 밝게 그린다. 검정을 쓰던 중에 열어도 색이 보여야 고를 수 있다
    const spectrum = ctx.createLinearGradient(0, 0, canvas.width, 0)
    for (let i = 0; i <= 6; i++) spectrum.addColorStop(i / 6, rgbToHex(...hsvToRgb(i * 60, 1, 1)))
    ctx.fillStyle = spectrum
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // 아래로 갈수록 채도가 낮아져 흰색이 된다
    const fade = ctx.createLinearGradient(0, 0, 0, canvas.height)
    fade.addColorStop(0, 'rgba(255, 255, 255, 0)')
    fade.addColorStop(1, '#ffffff')
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // 고른 자리: 어느 색 위에서도 보이도록 흰 테와 검은 테를 겹친다
    for (const [radius, stroke] of [[8, '#ffffff'], [10, '#222222']] as const) {
      ctx.beginPath()
      ctx.arc((hue / 360) * canvas.width, (1 - saturation) * canvas.height, radius, 0, Math.PI * 2)
      ctx.strokeStyle = stroke
      ctx.lineWidth = 2
      ctx.stroke()
    }
    brightness.value = String(Math.round(value * 100))
    brightness.style.background = `linear-gradient(to right, #000000, ${rgbToHex(...hsvToRgb(hue, saturation, 1))})`
    preview.style.background = color
    code.textContent = color
    if (from !== 'rgb') hexToRgb(color).forEach((v, i) => (fields[i].input.value = String(v)))
  }

  const fromSpectrum = () => {
    color = rgbToHex(...hsvToRgb(hue, saturation, value))
    show()
  }

  const touch = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    const ratio = (v: number) => Math.min(1, Math.max(0, v))
    hue = ratio((e.clientX - box.left) / box.width) * 360
    saturation = 1 - ratio((e.clientY - box.top) / box.height)
    // 검정에서 고르면 아무 색도 안 보이므로 밝기를 되살린다
    if (value < 0.2) value = 1
    fromSpectrum()
  }
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId)
    touch(e)
  }
  canvas.onpointermove = e => {
    if (canvas.hasPointerCapture(e.pointerId)) touch(e)
  }
  brightness.oninput = () => {
    value = Number(brightness.value) / 100
    fromSpectrum()
  }
  for (const { input } of fields) {
    input.oninput = () => {
      color = rgbToHex(...(fields.map(f => Number(f.input.value)) as [number, number, number]))
      ;[hue, saturation, value] = rgbToHsv(...hexToRgb(color))
      show('rgb')
    }
    input.onblur = () => show()
  }

  const node = h('div', { className: 'popup' },
    h('div', { className: 'panel colors' },
      canvas,
      brightness,
      h('div', { className: 'rgb' }, preview, ...fields.map(f => h('label', {}, f.name, f.input)), code),
      h('div', { className: 'group' }, button(t('닫기'), onClose), button(t('이 색으로 바꾸기'), () => (onPick(color), onClose()), 'main'))))
  node.setAttribute('role', 'dialog')
  node.setAttribute('aria-label', t('색 고르기'))
  show()
  return { node, stop() {} }
}
