const LIMIT = 200

/** 연습할 글: 빈칸을 하나로 정리하고 앞에서부터 200자까지 */
export function phrase(text: string): string {
  return [...text.normalize('NFC').replace(/\s+/g, ' ').trim()].slice(0, LIMIT).join('').trim()
}

/** 채점할 수 있는 한글 음절 */
export function syllables(text: string): string[] {
  return phrase(text).match(/[가-힣]/g) ?? []
}
