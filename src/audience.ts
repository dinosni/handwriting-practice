import type { Level } from './types.ts'

/** 누가 연습하는가. 나오는 글과 기본 칸 크기, 기본 채점 엄격도가 달라진다 */
export type Audience = 'child' | 'elementary' | 'secondary' | 'adult'

export const AUDIENCES: { id: Audience; name: string; strict: Level }[] = [
  { id: 'child', name: '아동', strict: 'child' },
  { id: 'elementary', name: '초등', strict: 'child' },
  { id: 'secondary', name: '중고등', strict: 'teen' },
  { id: 'adult', name: '성인', strict: 'general' },
]

/** 채점 엄격도. 기준값은 grade/thresholds.ts */
export const STRICTNESS: { id: Level; name: string }[] = [
  { id: 'child', name: '너그럽게' },
  { id: 'teen', name: '보통' },
  { id: 'general', name: '엄격하게' },
]
