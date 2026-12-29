/**
 * 다음에 연습할 글을 무작위로 고른다. 완료한 글은 includeDone일 때만 나온다.
 * 방금 본 글(current)은 다른 글이 있으면 빼고, 고를 것이 없으면 null.
 */
export function pickNext<T extends { id: string }>(
  pool: T[],
  done: Set<string>,
  includeDone: boolean,
  current?: string,
  random: () => number = Math.random,
): T | null {
  const open = pool.filter(item => includeDone || !done.has(item.id))
  const others = open.filter(item => item.id !== current)
  const from = others.length ? others : open
  return from[Math.floor(random() * from.length)] ?? null
}
