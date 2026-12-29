import type { PenKind } from './ink/pens.ts'
import type { Level } from './types.ts'

export type Settings = { level: Level; leftHanded: boolean; pen: PenKind }

const DEFAULTS: Settings = { level: 'general', leftHanded: false, pen: 'pencil' }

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
    level: saved.level === 'child' ? 'child' : DEFAULTS.level,
    leftHanded: saved.leftHanded === true,
    pen: saved.pen === 'ballpoint' ? 'ballpoint' : DEFAULTS.pen,
  }
  const list = read('mastered')
  const mastered = new Set<string>(Array.isArray(list) ? list.filter(c => typeof c === 'string') : [])

  return {
    settings: (): Settings => ({ ...settings }),
    saveSettings(next: Settings) {
      settings = { ...next }
      write('settings', settings)
    },
    mastered: (): string[] => [...mastered],
    markMastered(char: string) {
      mastered.add(char)
      write('mastered', [...mastered])
    },
  }
}
