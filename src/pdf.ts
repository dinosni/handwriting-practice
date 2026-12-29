/** JPEG 한 장이 한 쪽. width·height는 그림의 픽셀 크기 */
export type PdfPage = { jpeg: Uint8Array; width: number; height: number }

/** A4 (1pt = 1/72인치) */
const PAGE = [595.28, 841.89]

/** 그림 쪽들을 A4 PDF로 묶는다. 글꼴을 싣지 않아도 화면의 글씨 모양이 그대로 남는다 */
export function pdf(pages: PdfPage[]): Uint8Array {
  const parts: Uint8Array[] = []
  const offsets: number[] = []
  let length = 0
  const push = (data: string | Uint8Array) => {
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data
    parts.push(bytes)
    length += bytes.length
  }
  const object = (id: number, body: string, stream?: Uint8Array) => {
    offsets[id - 1] = length
    push(`${id} 0 obj\n${body}\n`)
    if (stream) {
      push('stream\n')
      push(stream)
      push('\nendstream\n')
    }
    push('endobj\n')
  }
  // 1: 목록, 2: 쪽 묶음, 그 뒤로 쪽마다 쪽·내용·그림
  const pageId = (i: number) => 3 + i * 3

  push('%PDF-1.4\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(' ')}] >>`)
  pages.forEach(({ jpeg, width, height }, i) => {
    const id = pageId(i)
    // 가로가 긴 그림은 A4를 눕힌다
    const box = width > height ? [PAGE[1], PAGE[0]] : PAGE
    const draw = new TextEncoder().encode(`q ${box[0]} 0 0 ${box[1]} 0 0 cm /Im0 Do Q`)
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${box.join(' ')}] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`)
    object(id + 1, `<< /Length ${draw.length} >>`, draw)
    object(id + 2, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg)
  })
  const xref = length
  push(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets.map(at => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`)
  push(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)

  const out = new Uint8Array(length)
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

/** 글의 앞부분으로 만든 파일 이름 */
export function pdfName(text: string): string {
  const head = [...text.replace(/[\\/:*?"<>|.\u0000-\u001f]/g, '').trim()].slice(0, 12).join('').trim()
  return `${head ? `필사연습-${head}` : '필사연습'}.pdf`
}
