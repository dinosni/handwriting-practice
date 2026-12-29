import { t } from '../i18n.ts'
import { drawStroke, type PenKind } from '../ink/pens.ts'
import type { Ink } from '../page/ink.ts'
import type { Mode } from '../page/layout.ts'
import type { Box } from '../page/lines.ts'
import { fitFrame, SHEET, sheetFrame } from '../page/print.ts'
import { pdf, type PdfPage } from '../pdf.ts'
import type { Stroke } from '../types.ts'
import type { Paper, Size } from './paper.ts'

export type StrokeLook = { pen: PenKind; color: string; width: number }

/** 쓴 글씨와 그것을 쓴 화면의 종이 */
export type Written = { ink: Ink; size: Size; pages: Box[][]; look(s: Stroke): StrokeLook }

/** 빈 연습지는 A4에 맞춰 다시 짜고, 쓴 글씨를 담을 때는 자리가 어긋나지 않게 화면의 종이를 그대로 옮긴다 */
export async function practicePdf(paper: Paper, mode: Mode, cell: number, nib: number, written: Written | null): Promise<Blob> {
  const blank = () => {
    const { k, top, width, height } = sheetFrame(cell)
    const size = paper.size(width, height)
    return { k, top, left: (SHEET.width - size.width * k) / 2, size, pages: paper.pages(size, mode, []), page: SHEET }
  }
  const { k, top, left, size, pages, page } = written ? { ...fitFrame(written.size), size: written.size, pages: written.pages } : blank()
  const canvas = document.createElement('canvas')
  canvas.width = page.width
  canvas.height = page.height
  const ctx = canvas.getContext('2d')!
  const out: PdfPage[] = []

  const at = (box: Box, draw: () => void) => {
    ctx.save()
    ctx.translate((box.x + box.pad) * k, box.y * k)
    draw()
    ctx.restore()
  }

  for (const [n, boxes] of pages.entries()) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.save()
    ctx.translate(left, top)
    paper.background(ctx, boxes, size, k)
    for (const c of boxes) {
      if (!c.char) continue
      if (c.kind === 'model') at(c, () => paper.text(ctx, c, k, 1))
      else if (mode === 'trace') at(c, () => paper.text(ctx, c, k, paper.traceAlpha))
    }
    for (const c of boxes) {
      if (!written || c.kind === 'model') continue
      for (const s of written.ink.of(c.key)) {
        const look = written.look(s)
        // 펜 굵기는 화면에서 칸에 견준 만큼 종이에도 남긴다
        at(c, () => drawStroke(ctx, s, look.pen, k, 0, { color: look.color, nib: (nib * look.width * 100 * k) / cell, done: true }))
      }
    }
    ctx.restore()
    ctx.fillStyle = '#999999'
    ctx.font = "26px 'Gowun Dodum', sans-serif"
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(`${t('필사, 손글씨 연습')} · ${n + 1} / ${pages.length}`, canvas.width / 2, canvas.height - SHEET.margin / 2)
    const jpeg = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('jpeg'))), 'image/jpeg', 0.92))
    out.push({ jpeg: new Uint8Array(await jpeg.arrayBuffer()), width: canvas.width, height: canvas.height })
  }
  return new Blob([pdf(out) as BlobPart], { type: 'application/pdf' })
}
