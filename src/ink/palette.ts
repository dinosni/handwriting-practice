/** 색 칸. color는 늘 colors[slot]과 같다 */
export type Palette = { colors: string[]; slot: number; color: string }

export const selectSlot = <T extends Palette>(settings: T, slot: number): T => ({ ...settings, slot, color: settings.colors[slot] })

/** 지금 칸의 색을 바꾼다 */
export const recolor = <T extends Palette>(settings: T, color: string): T =>
  ({ ...settings, color, colors: settings.colors.map((c, i) => (i === settings.slot ? color : c)) })
