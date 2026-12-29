const LIMIT = 20

/** 연습할 말: 한글 음절을 앞에서부터 20개까지, 사이의 다른 글자는 빈칸 하나로 */
export function phrase(text: string): string {
  let count = 0
  let out = ''
  for (const run of text.normalize('NFC').match(/[가-힣]+/g) ?? []) {
    const part = run.slice(0, LIMIT - count)
    if (!part) break
    out += out ? ` ${part}` : part
    count += part.length
  }
  return out
}

export function syllables(text: string): string[] {
  return [...phrase(text).replaceAll(' ', '')]
}
