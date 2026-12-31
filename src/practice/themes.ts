import { k } from '../i18n.ts'

/** 고를 수 있는 테마 묶음. 글마다 적힌 테마(theme)는 잘아서 묶어서 거른다. 단계와 상관없이 같다 */
export const CATEGORIES = [
  { id: 'daily', name: k('일상·생활'), themes: ['일상', '생활', '물건', '음식', '놀이', '인사', '소개', '표현'] },
  { id: 'family', name: k('가족·편지'), themes: ['가족', '편지'] },
  { id: 'nature', name: k('자연·동물'), themes: ['자연', '동물'] },
  { id: 'school', name: k('학교·업무'), themes: ['학교', '업무', '편지·업무'] },
  { id: 'sayings', name: k('속담·명언'), themes: ['속담·명언', '명언'] },
  { id: 'advice', name: k('조언'), themes: ['조언'] },
  { id: 'literature', name: k('문학·연설'), themes: ['문학', '연설'] },
  { id: 'vocabulary', name: k('어휘·사자성어'), themes: ['어휘', '사자성어'] },
] as const

export type Category = (typeof CATEGORIES)[number]['id']

const OF = new Map<string, Category>(CATEGORIES.flatMap(c => c.themes.map(theme => [theme, c.id] as const)))

/** 글의 테마가 들어가는 묶음 */
export function categoryOf(theme: string): Category {
  const found = OF.get(theme)
  if (!found) throw new Error(`묶음이 없는 테마: ${theme}`)
  return found
}

/** 고른 묶음의 글만. 하나도 고르지 않았으면 모두 */
export const inCategories = <T extends { theme: string }>(list: readonly T[], chosen: readonly Category[]): T[] =>
  list.filter(item => !chosen.length || chosen.includes(categoryOf(item.theme)))
