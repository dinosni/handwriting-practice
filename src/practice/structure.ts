/** 한 문장을 끊은 [성분, 조각]과 덧붙인 말(문형 등) */
export type Sentence = { chunks: [string, string][]; note: string }

const CHUNK = /([^\s[\]()]+(?:\([^)[\]]*\))?)\[([^\]]*)\]/g

/** "S[I] V[see] (3형식) // S[...]" 꼴. 문장은 //로 나눈다 */
export const parseStructure = (value: string): Sentence[] => value.split('//').map(part => ({
  chunks: [...part.matchAll(CHUNK)].map(m => [m[1], m[2]] as [string, string]),
  note: part.replace(CHUNK, '').trim(),
}))
