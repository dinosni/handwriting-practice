import { getGlyph, hasGlyph } from '../data/glyphs.ts'
import { grade, type GradeResult } from '../grade/grade.ts'
import type { Level } from '../types.ts'
import type { Ink } from './ink.ts'
import type { Cell } from './layout.ts'

/** 글자가 있고 무언가 쓴 칸만 채점한다. 실수로 찍은 점만 있는 칸은 뺀다. */
export function gradePage(cells: Cell[], ink: Ink, level: Level): Map<number, GradeResult> {
  const results = new Map<number, GradeResult>()
  for (const cell of cells) {
    if (cell.kind !== 'write' || !hasGlyph(cell.char) || !ink.of(cell.key).length) continue
    const result = grade(ink.of(cell.key), getGlyph(cell.char), level)
    if (!result.issues.some(i => i.code === 'empty')) results.set(cell.key, result)
  }
  return results
}

/** 채점한 칸이 모두 통과한 글자 */
export function passedChars(cells: Cell[], results: Map<number, { passed: boolean }>): string[] {
  const passed = new Map<string, boolean>()
  for (const cell of cells) {
    const result = cell.kind === 'write' ? results.get(cell.key) : undefined
    if (result) passed.set(cell.char, (passed.get(cell.char) ?? true) && result.passed)
  }
  return [...passed].filter(([, ok]) => ok).map(([char]) => char)
}
