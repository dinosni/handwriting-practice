/** 획순 보기 → 따라 쓰기 → 보고 쓰기 → 혼자 쓰기 */
export type Stage = 'watch' | 'trace' | 'copy' | 'blank' | 'done'

const NEXT: Record<Stage, Stage> = { watch: 'trace', trace: 'copy', copy: 'blank', blank: 'done', done: 'done' }

export function advance(stage: Stage, passed: boolean): Stage {
  return stage === 'watch' || passed ? NEXT[stage] : stage
}
