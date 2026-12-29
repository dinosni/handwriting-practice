/** 고를 수 있는 글씨체. family가 없는 정자만 획 데이터로 획순까지 채점하고, 나머지는 흐린 글자 따라 쓰기다. */
export const FONTS = [
  { id: 'basic', name: '정자', family: null },
  { id: 'myeongjo', name: '나눔명조', family: 'Nanum Myeongjo' },
  { id: 'pen', name: '나눔손글씨 펜', family: 'Nanum Pen Script' },
  { id: 'brush', name: '나눔손글씨 붓', family: 'Nanum Brush Script' },
  { id: 'gaegu', name: '개구', family: 'Gaegu' },
  { id: 'melody', name: '하이멜로디', family: 'Hi Melody' },
  { id: 'poor', name: '푸어스토리', family: 'Poor Story' },
] as const

export type FontStyle = (typeof FONTS)[number]
export type FontId = FontStyle['id']

export const fontOf = (id: unknown): FontStyle => FONTS.find(f => f.id === id) ?? FONTS[0]

/**
 * 글꼴마다 같은 pt라도 글자 크기가 달라서, 100px로 잰 기준 글자가 칸의 72%가 되게 맞춘다.
 * 돌려주는 값은 칸 = 100 기준의 글꼴 크기와 밑줄(baseline) 높이.
 */
export function fitGlyph({ ascent, descent, width }: { ascent: number; descent: number; width: number }): { size: number; baseline: number } {
  const extent = Math.max(ascent + descent, width)
  if (!(extent > 0)) return { size: 72, baseline: 75 }
  const size = 7200 / extent
  return { size, baseline: 50 + ((ascent - descent) / 2) * (size / 100) }
}
