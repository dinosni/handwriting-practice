import { expect, test } from 'vitest'
import { fitFrame, SHEET, sheetFrame } from '../src/page/print.ts'
import { pdf, pdfName } from '../src/pdf.ts'

const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 200, 0xff, 0xd9])
const latin1 = (bytes: Uint8Array) => Array.from(bytes, b => String.fromCharCode(b)).join('')

test('그림 쪽들로 A4 PDF를 만들고, 차례표가 각 객체의 자리를 가리킨다', () => {
  const out = latin1(pdf([{ jpeg, width: 10, height: 20 }, { jpeg, width: 10, height: 20 }]))
  expect(out.startsWith('%PDF-1.4')).toBe(true)
  expect(out.trimEnd().endsWith('%%EOF')).toBe(true)
  expect(out).toContain('/Count 2')
  expect(out).toContain('/MediaBox [0 0 595.28 841.89]')
  expect(out).toContain('/Filter /DCTDecode')
  expect(out.split(latin1(jpeg))).toHaveLength(3)
  const xref = Number(/startxref\n(\d+)/.exec(out)![1])
  expect(out.slice(xref, xref + 4)).toBe('xref')
  const offsets = [...out.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map(m => Number(m[1]))
  expect(offsets).toHaveLength(2 + 3 * 2)
  offsets.forEach((at, i) => expect(out.slice(at).startsWith(`${i + 1} 0 obj`)).toBe(true))
})

test('파일 이름에는 글의 앞부분을 쓰고, 이름에 못 쓰는 글자는 뺀다', () => {
  expect(pdfName('티끌 모아 태산')).toBe('필사연습-티끌 모아 태산.pdf')
  expect(pdfName('  a/b:c*d?"e<f>g|h\\ ')).toBe('필사연습-abcdefgh.pdf')
  expect(pdfName('바른 글씨는 천천히 쓰는 데서 시작한다')).toBe('필사연습-바른 글씨는 천천히 쓰.pdf')
  expect(pdfName('?.')).toBe('필사연습.pdf')
})

test('연습지의 칸은 화면에서 고른 크기(55px = 1cm)로 인쇄된다', () => {
  const frame = sheetFrame(55)
  expect(frame.k * 100).toBeCloseTo((10 * 200) / 25.4, 3)
  expect(sheetFrame(80).k).toBeGreaterThan(frame.k)
  expect(frame.left * 2 + frame.width * frame.k).toBeCloseTo(SHEET.width, 3)
  expect(frame.top + frame.height * frame.k).toBeLessThanOrEqual(SHEET.height - SHEET.footer)
})

test('쓴 글씨를 담을 때는 화면의 종이를 그대로 A4에 맞춘다. 가로로 넓으면 A4를 눕힌다', () => {
  const wide = fitFrame({ width: 1000, height: 600 })
  expect(wide.page).toEqual({ width: SHEET.height, height: SHEET.width })
  expect(wide.left * 2 + 1000 * wide.k).toBeCloseTo(wide.page.width, 3)
  expect(wide.top + 600 * wide.k).toBeLessThanOrEqual(wide.page.height - SHEET.footer + 0.001)
  const tall = fitFrame({ width: 600, height: 1000 })
  expect(tall.page).toEqual({ width: SHEET.width, height: SHEET.height })
  expect(tall.top + 1000 * tall.k).toBeLessThanOrEqual(tall.page.height - SHEET.footer + 0.001)
})

test('가로가 긴 그림은 눕힌 A4 쪽이 된다', () => {
  const out = latin1(pdf([{ jpeg, width: 20, height: 10 }]))
  expect(out).toContain('/MediaBox [0 0 841.89 595.28]')
  expect(out).toContain('q 841.89 0 0 595.28 0 0 cm /Im0 Do Q')
})
