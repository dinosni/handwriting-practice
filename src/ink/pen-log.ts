import { t } from '../i18n.ts'
export type PenSignal = { type: string; pointerType: string; button: number; buttons: number; pressure: number }

/** S펜이 브라우저에 무엇을 보내는지 보여줄 기록. 같은 줄이 이어지면 횟수만 센다. */
export function createPenLog(limit = 16) {
  let entries: { text: string; count: number }[] = []
  return {
    add(e: PenSignal) {
      const text = `${e.type} · ${e.pointerType || t('(없음)')} · button ${e.button} · buttons ${e.buttons} · ${t('필압')} ${e.pressure > 0 ? t('있음') : '0'}`
      const last = entries[entries.length - 1]
      if (last?.text === text) last.count++
      else entries = [...entries, { text, count: 1 }].slice(-limit)
    },
    lines: (): string[] => entries.map(({ text, count }) => (count > 1 ? `${text} ×${count}` : text)),
  }
}
