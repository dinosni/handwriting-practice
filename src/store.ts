import { enFontOf, fontOf, type EnFontId, type FontId } from './fonts.ts'
import { INK_COLORS, PEN_WIDTHS, PENS, type PenKind } from './ink/pens.ts'
import { CELL_SIZES } from './page/size.ts'
import type { Level } from './types.ts'

export type Settings = { level: Level; leftHanded: boolean; pen: PenKind; color: string; cell: number | null; includeDone: boolean; font: FontId; width: number; lang: 'ko' | 'en'; fontEn: EnFontId }

const DEFAULTS: Settings = { level: 'general', leftHanded: false, pen: 'pencil', color: INK_COLORS[0].value, cell: null, includeDone: false, font: 'basic', width: 1, lang: 'ko', fontEn: 'andika' }

/** 저장이 막혀 있어도 이번 화면에서는 동작하도록 메모리에도 보관한다 */
export function createStore(storage: Storage | null) {
  const read = (key: string): unknown => {
    try {
      return JSON.parse(storage?.getItem(key) ?? 'null')
    } catch {
      return null
    }
  }
  const write = (key: string, value: unknown) => {
    try {
      storage?.setItem(key, JSON.stringify(value))
    } catch {
      // 저장 공간이 없거나 막힌 경우
    }
  }

  const saved = (read('settings') ?? {}) as Partial<Settings>
  let settings: Settings = {
    level: saved.level === 'child' || saved.level === 'teen' ? saved.level : DEFAULTS.level,
    leftHanded: saved.leftHanded === true,
    pen: PENS.find(p => p.id === saved.pen)?.id ?? DEFAULTS.pen,
    color: INK_COLORS.some(c => c.value === saved.color) ? saved.color! : DEFAULTS.color,
    cell: CELL_SIZES.includes(saved.cell as number) ? saved.cell! : DEFAULTS.cell,
    includeDone: saved.includeDone === true,
    font: fontOf(saved.font).id,
    width: PEN_WIDTHS.includes(saved.width as number) ? saved.width! : DEFAULTS.width,
    lang: saved.lang === 'en' ? 'en' : DEFAULTS.lang,
    fontEn: enFontOf(saved.fontEn).id,
  }
  const readSet = (key: string) => {
    const list = read(key)
    return new Set<string>(Array.isArray(list) ? list.filter(c => typeof c === 'string') : [])
  }
  const mastered = readSet('mastered')
  // 완료 표시를 한 글의 번호
  const done = readSet('done')

  return {
    settings: (): Settings => ({ ...settings }),
    saveSettings(next: Settings) {
      settings = { ...next }
      write('settings', settings)
    },
    done: (): string[] => [...done],
    markDone(id: string) {
      done.add(id)
      write('done', [...done])
    },
    clearDone(ids: string[]) {
      ids.forEach(id => done.delete(id))
      write('done', [...done])
    },
    mastered: (): string[] => [...mastered],
    markMastered(char: string) {
      mastered.add(char)
      write('mastered', [...mastered])
    },
  }
}
