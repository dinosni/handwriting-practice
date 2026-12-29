import { getGlyph } from '../data/glyphs.ts'
import { grade, type IssueCode } from '../grade/grade.ts'
import type { Level, Stroke } from '../types.ts'

export type Label = 'good' | 'order' | 'direction' | 'size'
export type Attempt = { char: string; level: Level; tester: string; label: Label; strokes: Stroke[]; at: string }
export type Summary = {
  testers: number
  rows: Record<Label, { total: number; hit: number; rate: number }>
  passed: boolean
}

export const LABELS: Record<Label, string> = { good: '바르게', order: '획순 틀리게', direction: '방향 틀리게', size: '작게·크게' }

const EXPECTED: Record<Exclude<Label, 'good'>, IssueCode> = { order: 'strokeOrder', direction: 'strokeDirection', size: 'size' }
const TARGET = 0.9

/** 저장한 획을 지금의 채점 값으로 다시 채점한다 */
export function evaluate(attempts: Attempt[]): Summary {
  const rows = {} as Summary['rows']
  for (const label of Object.keys(LABELS) as Label[]) {
    const own = attempts.filter(a => a.label === label)
    const hit = own.filter(a => {
      const result = grade(a.strokes, getGlyph(a.char), a.level)
      return label === 'good' ? result.passed : result.issues.some(i => i.code === EXPECTED[label])
    }).length
    rows[label] = { total: own.length, hit, rate: own.length ? hit / own.length : 0 }
  }
  const testers = new Set(attempts.map(a => a.tester)).size
  return { testers, rows, passed: testers >= 3 && Object.values(rows).every(r => r.total > 0 && r.rate >= TARGET) }
}

const round = (v: number) => Math.round(v * 100) / 100

/** 시험 기록. 저장 공간이 모자라도 화면을 닫기 전까지는 메모리에 남는다. */
export function createRecorder(storage: Storage | null) {
  const KEY = 'attempts'
  let attempts: Attempt[] = []
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? '[]')
    if (Array.isArray(saved)) attempts = saved
  } catch {
    // 깨진 기록은 버린다
  }
  const persist = () => {
    try {
      storage!.setItem(KEY, JSON.stringify(attempts))
      return true
    } catch {
      return false
    }
  }
  return {
    all: (): Attempt[] => [...attempts],
    /** 기기에 저장되면 true */
    add(attempt: Attempt): boolean {
      const strokes = attempt.strokes.map(s => s.map(p => ({ x: round(p.x), y: round(p.y), p: round(p.p), tilt: round(p.tilt), t: Math.round(p.t) })))
      attempts.push({ ...attempt, strokes })
      return persist()
    },
    clear() {
      attempts = []
      persist()
    },
  }
}
