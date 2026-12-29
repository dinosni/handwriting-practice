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

/** 영어 글씨체. 획 데이터가 아직 없어 모두 흐린 글자 따라 쓰기다. */
export const EN_FONTS = [
  { id: 'andika', name: '인쇄체', family: 'Andika' },
  { id: 'playwrite', name: '필기체', family: 'Playwrite US Trad' },
  { id: 'dancing', name: '댄싱 스크립트', family: 'Dancing Script' },
  { id: 'vibes', name: '그레이트 바이브스', family: 'Great Vibes' },
] as const

export type EnFontStyle = (typeof EN_FONTS)[number]
export type EnFontId = EnFontStyle['id']

export const enFontOf = (id: unknown): EnFontStyle => EN_FONTS.find(f => f.id === id) ?? EN_FONTS[0]

/** 4선 노트의 밑줄 위치. 줄 하나의 높이 안에서, 칸 = 100 기준 */
export const BASE = 76

/**
 * 100px로 잰 x 높이·올림획·내림획에서, 올림획이 60·내림획이 30 안에 드는 글꼴 크기와
 * 그 글꼴에 맞는 4선의 높이를 정한다.
 */
export function fitLines({ xHeight, ascent, descent }: { xHeight: number; ascent: number; descent: number }) {
  if (!(xHeight > 0 && ascent > 0 && descent > 0)) return { size: 75, top: 16, mid: 46, bottom: 98 }
  const size = Math.min(6000 / ascent, 3000 / descent)
  const at = (px: number) => Math.round((px * size) / 100)
  return { size, top: BASE - at(ascent), mid: BASE - at(xHeight), bottom: BASE + at(descent) }
}

/** 일본어 글씨체. 획 데이터가 없어 모두 흐린 글자 따라 쓰기다. */
export const JA_FONTS = [
  { id: 'klee', name: '교과서체', family: 'Klee One' },
  { id: 'kurenaido', name: '펜글씨', family: 'Zen Kurenaido' },
  { id: 'yomogi', name: '손글씨', family: 'Yomogi' },
  { id: 'syuku', name: '붓글씨', family: 'Yuji Syuku' },
] as const

export type JaFontStyle = (typeof JA_FONTS)[number]
export type JaFontId = JaFontStyle['id']

export const jaFontOf = (id: unknown): JaFontStyle => JA_FONTS.find(f => f.id === id) ?? JA_FONTS[0]
