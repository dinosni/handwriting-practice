// 문구모음.md의 한글 표에서 src/data/phrases.ts를 만든다. 문구는 문구모음.md에서만 고친다.
import { readFileSync, writeFileSync } from 'node:fs'

const LEVELS: Record<string, string> = { 1: 'word', 2: 'sentence', 3: 'passage' }
let theme = ''
const entries = readFileSync(new URL('../문구모음.md', import.meta.url), 'utf8').split(/\r?\n/).flatMap(line => {
  if (line.startsWith('### ')) theme = line.slice(4).trim()
  if (!/^\| K\d{3} /.test(line)) return []
  const [id, level, text] = line.split('|').slice(1, -1).map(c => c.trim())
  // " / "는 시의 줄 나눔, "(중략)"은 건너뛴 곳이라 쓰지 않는다
  const written = text.replaceAll(' / ', ' ').replaceAll('(중략) ', '').replaceAll("'", "\\'")
  return [`  { id: '${id}', level: '${LEVELS[level]}', theme: '${theme}', text: '${written}' },`]
})

writeFileSync(new URL('../src/data/phrases.ts', import.meta.url), `export type PhraseLevel = 'word' | 'sentence' | 'passage'
export type Phrase = { id: string; level: PhraseLevel; theme: string; text: string }

/** 문구모음.md의 한글 문구. scripts/phrases.ts로 만들므로 직접 고치지 않는다. */
export const PHRASES: Phrase[] = [
${entries.join('\n')}
]
`)
console.log(`${entries.length}개`)
