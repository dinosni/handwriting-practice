import { fitGlyph } from '../fonts.ts'
import { MASK } from '../page/trace.ts'

export type Painter = {
  /** 왼쪽 위가 (0, 0)이고 한 변이 scale인 칸에 글자를 그린다 */
  draw(ctx: CanvasRenderingContext2D, char: string, scale: number, alpha: number, color?: string): void
  /** 따라 쓴 획과 견줄 글자 모양 */
  mask(char: string): Uint8Array
}

/** 글에 나온 글자의 글꼴 파일을 받은 뒤 그릴 수 있게 된다. 받지 못하면 실패한다. */
export async function fontPainter(family: string, text: string, sample = '한'): Promise<Painter> {
  const css = (px: number) => `${px}px '${family}'`
  // 한글 글꼴은 여러 파일로 나뉘어 있어, 필요한 글자를 알려주면 그 파일만 받는다
  await document.fonts.load(css(100), `${text}${sample}`)

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = MASK
  const offscreen = canvas.getContext('2d', { willReadFrequently: true })!
  offscreen.font = css(100)
  const box = offscreen.measureText(sample)
  const fit = fitGlyph({
    ascent: box.actualBoundingBoxAscent,
    descent: box.actualBoundingBoxDescent,
    width: box.actualBoundingBoxLeft + box.actualBoundingBoxRight,
  })

  function draw(ctx: CanvasRenderingContext2D, char: string, scale: number, alpha: number, color = '#333333') {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.font = css((fit.size * scale) / 100)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    // 원고지의 마침표와 쉼표는 칸의 왼쪽에 찍는다
    ctx.fillText(char, scale * (char === '.' || char === ',' ? 0.25 : 0.5), (fit.baseline * scale) / 100)
    ctx.restore()
  }

  const masks = new Map<string, Uint8Array>()
  function mask(char: string): Uint8Array {
    let found = masks.get(char)
    if (!found) {
      offscreen.clearRect(0, 0, MASK, MASK)
      draw(offscreen, char, MASK, 1)
      const pixels = offscreen.getImageData(0, 0, MASK, MASK).data
      found = new Uint8Array(MASK * MASK).map((_, i) => (pixels[i * 4 + 3] >= 96 ? 1 : 0))
      masks.set(char, found)
    }
    return found
  }

  return { draw, mask }
}
