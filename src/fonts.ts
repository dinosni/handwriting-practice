/** 한글 글씨체의 묶음 */
export const KO_GROUPS = [
  { id: 'stroke', name: '획순 채점' },
  { id: 'print', name: '교과서·인쇄' },
  { id: 'hand', name: '손글씨' },
  { id: 'brush', name: '붓글씨' },
] as const

/** 고를 수 있는 글씨체. family가 없는 정자만 획 데이터로 획순까지 채점하고, 나머지는 흐린 글자 따라 쓰기다. */
export const FONTS = [
  { id: 'basic', name: '정자', family: null, group: 'stroke' },
  { id: 'myeongjo', name: '나눔명조', family: 'Nanum Myeongjo', group: 'print' },
  { id: 'batang', name: '고운바탕', family: 'Gowun Batang', group: 'print' },
  { id: 'dodum', name: '고운돋움', family: 'Gowun Dodum', group: 'print' },
  { id: 'gothic', name: '나눔고딕', family: 'Nanum Gothic', group: 'print' },
  { id: 'notosans', name: '본고딕', family: 'Noto Sans KR', group: 'print' },
  { id: 'notoserif', name: '본명조', family: 'Noto Serif KR', group: 'print' },
  { id: 'myung', name: '송명', family: 'Song Myung', group: 'print' },
  { id: 'pen', name: '나눔손글씨 펜', family: 'Nanum Pen Script', group: 'hand' },
  { id: 'gaegu', name: '개구', family: 'Gaegu', group: 'hand' },
  { id: 'melody', name: '하이멜로디', family: 'Hi Melody', group: 'hand' },
  { id: 'poor', name: '푸어스토리', family: 'Poor Story', group: 'hand' },
  { id: 'gamja', name: '감자꽃', family: 'Gamja Flower', group: 'hand' },
  { id: 'single', name: '싱글데이', family: 'Single Day', group: 'hand' },
  { id: 'dongle', name: '동글', family: 'Dongle', group: 'hand' },
  { id: 'cute', name: '귀여운글씨', family: 'Cute Font', group: 'hand' },
  { id: 'brush', name: '나눔손글씨 붓', family: 'Nanum Brush Script', group: 'brush' },
  { id: 'yeonsung', name: '연성', family: 'Yeon Sung', group: 'brush' },
  { id: 'eastdokdo', name: '동해 독도', family: 'East Sea Dokdo', group: 'brush' },
  { id: 'dokdo', name: '독도', family: 'Dokdo', group: 'brush' },
  { id: 'kirang', name: '기랑해랑', family: 'Kirang Haerang', group: 'brush' },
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

/** 영어 글씨체의 묶음. 따라 하기 쉬운 것부터 */
export const EN_GROUPS = [
  { id: 'print', name: '또박또박 인쇄체' },
  { id: 'hand', name: '손글씨 (안 이어 쓰기)' },
  { id: 'school', name: '학교 필기체 (따라 하기 쉬움)' },
  { id: 'fancy', name: '멋 필기체 (어려움)' },
] as const

/** 영어 글씨체. 획 데이터가 아직 없어 모두 흐린 글자 따라 쓰기다. */
export const EN_FONTS = [
  { id: 'andika', name: 'Andika', family: 'Andika', group: 'print' },
  { id: 'comic', name: 'Comic Neue', family: 'Comic Neue', group: 'print' },
  { id: 'patrick', name: 'Patrick Hand', family: 'Patrick Hand', group: 'print' },
  { id: 'delius', name: 'Delius', family: 'Delius', group: 'print' },
  { id: 'kalam', name: 'Kalam', family: 'Kalam', group: 'hand' },
  { id: 'handlee', name: 'Handlee', family: 'Handlee', group: 'hand' },
  { id: 'gochi', name: 'Gochi Hand', family: 'Gochi Hand', group: 'hand' },
  { id: 'indie', name: 'Indie Flower', family: 'Indie Flower', group: 'hand' },
  { id: 'architect', name: 'Architects Daughter', family: 'Architects Daughter', group: 'hand' },
  { id: 'shadows', name: 'Shadows Into Light', family: 'Shadows Into Light', group: 'hand' },
  { id: 'shortstack', name: 'Short Stack', family: 'Short Stack', group: 'hand' },
  { id: 'gloria', name: 'Gloria Hallelujah', family: 'Gloria Hallelujah', group: 'hand' },
  { id: 'caveat', name: 'Caveat', family: 'Caveat', group: 'hand' },
  // Playwrite는 나라별 학교에서 가르치는 필기체다
  { id: 'us-modern', name: 'Playwrite US Modern', family: 'Playwrite US Modern', group: 'school' },
  { id: 'gb-s', name: 'Playwrite GB S', family: 'Playwrite GB S', group: 'school' },
  { id: 'dk', name: 'Playwrite DK Uloopet', family: 'Playwrite DK Uloopet', group: 'school' },
  { id: 'gb-j', name: 'Playwrite GB J', family: 'Playwrite GB J', group: 'school' },
  { id: 'au-qld', name: 'Playwrite AU QLD', family: 'Playwrite AU QLD', group: 'school' },
  { id: 'au-nsw', name: 'Playwrite AU NSW', family: 'Playwrite AU NSW', group: 'school' },
  { id: 'nz', name: 'Playwrite NZ', family: 'Playwrite NZ', group: 'school' },
  { id: 'ie', name: 'Playwrite IE', family: 'Playwrite IE', group: 'school' },
  { id: 'ca', name: 'Playwrite CA', family: 'Playwrite CA', group: 'school' },
  { id: 'za', name: 'Playwrite ZA', family: 'Playwrite ZA', group: 'school' },
  { id: 'playwrite', name: 'Playwrite US Trad', family: 'Playwrite US Trad', group: 'school' },
  { id: 'cedarville', name: 'Cedarville Cursive', family: 'Cedarville Cursive', group: 'school' },
  { id: 'dancing', name: 'Dancing Script', family: 'Dancing Script', group: 'fancy' },
  { id: 'courgette', name: 'Courgette', family: 'Courgette', group: 'fancy' },
  { id: 'pacifico', name: 'Pacifico', family: 'Pacifico', group: 'fancy' },
  { id: 'sacramento', name: 'Sacramento', family: 'Sacramento', group: 'fancy' },
  { id: 'allura', name: 'Allura', family: 'Allura', group: 'fancy' },
  { id: 'parisienne', name: 'Parisienne', family: 'Parisienne', group: 'fancy' },
  { id: 'vibes', name: 'Great Vibes', family: 'Great Vibes', group: 'fancy' },
  { id: 'alex', name: 'Alex Brush', family: 'Alex Brush', group: 'fancy' },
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

/** 일본어 글씨체의 묶음 */
export const JA_GROUPS = [
  { id: 'print', name: '교과서·인쇄' },
  { id: 'round', name: '둥근 글씨' },
  { id: 'hand', name: '손글씨' },
  { id: 'brush', name: '붓글씨' },
] as const

/** 일본어 글씨체. 획 데이터가 없어 모두 흐린 글자 따라 쓰기다. */
export const JA_FONTS = [
  { id: 'klee', name: 'Klee One', family: 'Klee One', group: 'print' },
  { id: 'biz', name: 'BIZ UDGothic', family: 'BIZ UDGothic', group: 'print' },
  { id: 'noto', name: 'Noto Sans JP', family: 'Noto Sans JP', group: 'print' },
  { id: 'shippori', name: 'Shippori Mincho', family: 'Shippori Mincho', group: 'print' },
  { id: 'zenmaru', name: 'Zen Maru Gothic', family: 'Zen Maru Gothic', group: 'round' },
  { id: 'kiwi', name: 'Kiwi Maru', family: 'Kiwi Maru', group: 'round' },
  { id: 'kurenaido', name: 'Zen Kurenaido', family: 'Zen Kurenaido', group: 'hand' },
  { id: 'yomogi', name: 'Yomogi', family: 'Yomogi', group: 'hand' },
  { id: 'yusei', name: 'Yusei Magic', family: 'Yusei Magic', group: 'hand' },
  { id: 'hachi', name: 'Hachi Maru Pop', family: 'Hachi Maru Pop', group: 'hand' },
  { id: 'syuku', name: 'Yuji Syuku', family: 'Yuji Syuku', group: 'brush' },
  { id: 'boku', name: 'Yuji Boku', family: 'Yuji Boku', group: 'brush' },
  { id: 'mai', name: 'Yuji Mai', family: 'Yuji Mai', group: 'brush' },
  { id: 'antique', name: 'Zen Antique', family: 'Zen Antique', group: 'brush' },
] as const

export type JaFontStyle = (typeof JA_FONTS)[number]
export type JaFontId = JaFontStyle['id']

export const jaFontOf = (id: unknown): JaFontStyle => JA_FONTS.find(f => f.id === id) ?? JA_FONTS[0]
