import { AUDIENCES, STRICTNESS, type Audience } from './audience.ts'
import { enFontOf, fontOf, jaFontOf, type EnFontId, type FontId, type JaFontId } from './fonts.ts'
import { isHex } from './ink/color.ts'
import { INK_COLORS, PEN_WIDTHS, PENS, type PenKind } from './ink/pens.ts'
import { CELL_SIZES } from './page/size.ts'
import type { Level } from './types.ts'

/** strict가 null이면 단계에 맞는 엄격도를 쓴다 */
export type Settings = { audience: Audience; strict: Level | null; leftHanded: boolean; pen: PenKind; color: string; cell: number | null; includeDone: boolean; font: FontId; width: number; lang: 'ko' | 'en' | 'ja'; fontEn: EnFontId; fontJa: JaFontId }

export const strictness = ({ audience, strict }: Pick<Settings, 'audience' | 'strict'>): Level =>
  strict ?? AUDIENCES.find(a => a.id === audience)!.strict

const DEFAULTS: Settings = { audience: 'adult', strict: null, leftHanded: false, pen: 'pencil', color: INK_COLORS[0].value, cell: null, includeDone: false, font: 'basic', width: 1, lang: 'ko', fontEn: 'andika', fontJa: 'klee' }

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

  // 단계를 나누기 전에는 level(아동·청소년·성인)을 저장했다
  const saved = (read('settings') ?? {}) as Partial<Settings> & { level?: unknown }
  const before: Audience | undefined = saved.level === 'child' ? 'child' : saved.level === 'teen' ? 'secondary' : undefined
  let settings: Settings = {
    audience: AUDIENCES.find(a => a.id === saved.audience)?.id ?? before ?? DEFAULTS.audience,
    strict: STRICTNESS.find(s => s.id === saved.strict)?.id ?? DEFAULTS.strict,
    leftHanded: saved.leftHanded === true,
    pen: PENS.find(p => p.id === saved.pen)?.id ?? DEFAULTS.pen,
    color: isHex(saved.color) ? saved.color : DEFAULTS.color,
    cell: CELL_SIZES.includes(saved.cell as number) ? saved.cell! : DEFAULTS.cell,
    includeDone: saved.includeDone === true,
    font: fontOf(saved.font).id,
    width: PEN_WIDTHS.includes(saved.width as number) ? saved.width! : DEFAULTS.width,
    lang: saved.lang === 'en' || saved.lang === 'ja' ? saved.lang : DEFAULTS.lang,
    fontEn: enFontOf(saved.fontEn).id,
    fontJa: jaFontOf(saved.fontJa).id,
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
