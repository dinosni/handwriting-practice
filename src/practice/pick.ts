/**
 * 다음에 연습할 글을 무작위로 고른다. 완료한 글은 includeDone일 때만 나온다.
 * 요즘 본 글(recent, 앞이 오래된 것)은 고를 글의 절반까지 빼서 골고루 나오게 한다. 고를 것이 없으면 null.
 */
export function pickNext<T extends { id: string }>(
  pool: T[],
  done: Set<string>,
  includeDone: boolean,
  recent: readonly string[] = [],
  random: () => number = Math.random,
): T | null {
  const open = pool.filter(item => includeDone || !done.has(item.id))
  const ids = new Set(open.map(item => item.id))
  const seen = recent.filter(id => ids.has(id))
  // 글이 둘뿐이어도 방금 본 글은 뺀다
  const skip = new Set(open.length > 1 ? seen.slice(-Math.max(1, Math.floor(open.length / 2))) : [])
  const from = open.filter(item => !skip.has(item.id))
  return from[Math.floor(random() * from.length)] ?? null
}

/** 겹치지 않게 count개를 무작위로 뽑는다 */
export function sample<T>(pool: readonly T[], count: number, random: () => number = Math.random): T[] {
  const rest = [...pool]
  return Array.from({ length: Math.min(count, rest.length) }, () => rest.splice(Math.floor(random() * rest.length), 1)[0])
}
