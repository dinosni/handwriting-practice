import { AUDIENCES, STRICTNESS, type Audience } from './audience.ts'
import { DEVICES, type Device } from './device.ts'
import { enFontOf, fontOf, jaFontOf, type EnFontId, type FontId, type JaFontId } from './fonts.ts'
import type { UiLang } from './i18n.ts'
import { isHex } from './ink/color.ts'
import type { Palette } from './ink/palette.ts'
import { INK_COLORS, penSize, PENS, widthOf, type PenKind } from './ink/pens.ts'
import { CELL_SIZES } from './page/size.ts'
import { CATEGORIES, type Category } from './practice/themes.ts'
import type { Level } from './types.ts'

/** strict가 null이면 단계에 맞는 엄격도를 쓴다. themes가 비어 있으면 모든 테마 */
export type Settings = { audience: Audience; strict: Level | null; leftHanded: boolean; pen: PenKind; color: string; colors: string[]; slot: number; cell: number | null; includeDone: boolean; font: FontId; width: number; lang: 'ko' | 'en' | 'ja'; fontEn: EnFontId; fontJa: JaFontId; ui: UiLang; device: Device | null; themes: Category[] }

/** 직접 입력해 넣어 둘 수 있는 글의 수(언어마다) */
export const KEPT = 10

export const strictness = ({ audience, strict }: Pick<Settings, 'audience' | 'strict'>): Level =>
  strict ?? AUDIENCES.find(a => a.id === audience)!.strict

const DEFAULTS: Settings = { audience: 'adult', strict: null, leftHanded: false, pen: 'pencil', color: INK_COLORS[0].value, colors: INK_COLORS.map(c => c.value), slot: 0, cell: null, includeDone: false, font: 'basic', width: 1, lang: 'ko', fontEn: 'andika', fontJa: 'klee', ui: 'ko', device: null, themes: [] }

/** 저장한 색 칸. 색 하나만 저장하던 때의 색은 같은 색 칸을 고르고, 없으면 마지막 칸에 넣는다 */
function readPalette({ colors, slot, color }: Partial<Palette>): Palette {
  const list = Array.isArray(colors) && colors.length === DEFAULTS.colors.length && colors.every(isHex) ? [...colors] : [...DEFAULTS.colors]
  const inRange = Number.isInteger(slot) && slot! >= 0 && slot! < list.length
  const found = isHex(color) ? list.indexOf(color) : -1
  const at = inRange && (!isHex(color) || list[slot!] === color) ? slot! : found >= 0 ? found : isHex(color) ? list.length - 1 : 0
  if (isHex(color)) list[at] = color
  return { colors: list, slot: at, color: list[at] }
}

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
  const palette = readPalette(saved)
  let settings: Settings = {
    audience: AUDIENCES.find(a => a.id === saved.audience)?.id ?? before ?? DEFAULTS.audience,
    strict: STRICTNESS.find(s => s.id === saved.strict)?.id ?? DEFAULTS.strict,
    leftHanded: saved.leftHanded === true,
    pen: PENS.find(p => p.id === saved.pen)?.id ?? DEFAULTS.pen,
    ...palette,
    cell: CELL_SIZES.includes(saved.cell as number) ? saved.cell! : DEFAULTS.cell,
    includeDone: saved.includeDone === true,
    font: fontOf(saved.font).id,
    width: typeof saved.width === 'number' && Number.isFinite(saved.width) ? widthOf(penSize(saved.width)) : DEFAULTS.width,
    lang: saved.lang === 'en' || saved.lang === 'ja' ? saved.lang : DEFAULTS.lang,
    fontEn: enFontOf(saved.fontEn).id,
    fontJa: jaFontOf(saved.fontJa).id,
    ui: saved.ui === 'en' || saved.ui === 'ja' ? saved.ui : DEFAULTS.ui,
    device: DEVICES.find(d => d.id === saved.device)?.id ?? DEFAULTS.device,
    themes: Array.isArray(saved.themes) ? CATEGORIES.map(c => c.id).filter(id => saved.themes!.includes(id)) : [],
  }
  const readSet = (key: string) => {
    const list = read(key)
    return new Set<string>(Array.isArray(list) ? list.filter(c => typeof c === 'string') : [])
  }
  const mastered = readSet('mastered')
  // 완료 표시를 한 글의 번호
  const done = readSet('done')
  // 직접 입력해 넣어 둔 글
  const kept = (read('texts') ?? {}) as Partial<Record<Settings['lang'], unknown>>
  const list = (value: unknown) => (Array.isArray(value) ? value.filter(v => typeof v === 'string' && v !== '').slice(0, KEPT) as string[] : [])
  const texts: Record<Settings['lang'], string[]> = { ko: list(kept.ko), en: list(kept.en), ja: list(kept.ja) }

  return {
    settings: (): Settings => ({ ...settings }),
    saveSettings(next: Settings) {
      settings = { ...next }
      write('settings', settings)
    },
    texts: (lang: Settings['lang']): string[] => [...texts[lang]],
    saveText(lang: Settings['lang'], text: string): 'saved' | 'same' | 'full' {
      if (texts[lang].includes(text)) return 'same'
      if (texts[lang].length >= KEPT) return 'full'
      texts[lang].push(text)
      write('texts', texts)
      return 'saved'
    },
    removeText(lang: Settings['lang'], text: string) {
      texts[lang] = texts[lang].filter(t => t !== text)
      write('texts', texts)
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
