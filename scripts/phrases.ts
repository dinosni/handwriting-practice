// 문구모음.md의 한글·영어 표에서 src/data/phrases.ts를 만든다. 문구는 문구모음.md에서만 고친다.
import { readFileSync, writeFileSync } from 'node:fs'

const LEVELS: Record<string, string> = { 1: 'word', 2: 'sentence', 3: 'passage' }
const lines = readFileSync(new URL('../문구모음.md', import.meta.url), 'utf8').split(/\r?\n/)
const quote = (text: string) => text.replaceAll("'", "\\'")
let theme = ''
const entries = lines.flatMap(line => {
  if (line.startsWith('### ')) theme = line.slice(4).trim()
  if (!/^\| K\d{3} /.test(line)) return []
  const [id, level, text] = line.split('|').slice(1, -1).map(c => c.trim())
  // " / "는 시의 줄 나눔, "(중략)"은 건너뛴 곳이라 쓰지 않는다
  const written = quote(text.replaceAll(' / ', ' ').replaceAll('(중략) ', ''))
  return [`  { id: '${id}', level: '${LEVELS[level]}', theme: '${theme}', text: '${written}' },`]
})

// 영어 표: 앞 세 테마는 제목이 테마이고, 마지막 표는 셋째 칸이 테마다
const THEMES: Record<string, string> = { Proverbs: '속담·명언', Literature: '문학', Speeches: '연설', Daily: '일상', School: '학교', Letter: '편지', Work: '업무' }
let heading = ''
const english = lines.flatMap(line => {
  if (line.startsWith('### ')) heading = line.slice(4).trim()
  if (!/^\| E\d{3} /.test(line)) return []
  const cells = line.split('|').slice(1, -1).map(c => c.trim())
  const own = heading in THEMES
  const [id, level] = cells
  const text = quote(cells[own ? 2 : 3].replaceAll(' / ', ' '))
  return [`  { id: '${id}', level: '${LEVELS[level]}', theme: '${THEMES[own ? heading : cells[2]]}', text: '${text}', meaning: '${quote(cells[4])}' },`]
})

writeFileSync(new URL('../src/data/phrases.ts', import.meta.url), `export type PhraseLevel = 'word' | 'sentence' | 'passage'
export type Phrase = { id: string; level: PhraseLevel; theme: string; text: string; meaning?: string }

/** 문구모음.md의 한글 문구. scripts/phrases.ts로 만들므로 직접 고치지 않는다. */
export const PHRASES: Phrase[] = [
${entries.join('\n')}
]

/** 영어 문구. meaning은 우리말 뜻 */
export const ENGLISH: Phrase[] = [
${english.join('\n')}
]
`)
console.log(`한글 ${entries.length}개, 영어 ${english.length}개`)
