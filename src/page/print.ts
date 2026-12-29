/** A4를 200dpi로 그린 픽셀 크기, 여백 12mm, 아래 쪽 번호 자리 */
export const SHEET = { width: 1654, height: 2339, margin: 94, footer: 70 }

const PX_PER_MM = 200 / 25.4

/** 화면의 종이(칸 = 100 기준)를 통째로 A4에 맞춘다. 가로로 넓으면 A4를 눕힌다 */
export function fitFrame(size: { width: number; height: number }) {
  const wide = size.width > size.height
  const page = { width: wide ? SHEET.height : SHEET.width, height: wide ? SHEET.width : SHEET.height }
  const { margin, footer } = SHEET
  const k = Math.min((page.width - 2 * margin) / size.width, (page.height - 2 * margin - footer) / size.height)
  return { page, k, left: (page.width - size.width * k) / 2, top: margin }
}

/** 화면에서 고른 칸(55px = 1cm)이 종이에서도 같은 크기가 되게 한다. k는 칸 = 100 기준 1의 픽셀 수 */
export function sheetFrame(cell: number) {
  const k = ((cell / 55) * 10 * PX_PER_MM) / 100
  const { width, height, margin, footer } = SHEET
  return { k, left: margin, top: margin, width: (width - 2 * margin) / k, height: (height - 2 * margin - footer) / k }
}
