// 문구모음.md와 학습/ 폴더에서 src/data/phrases.ts를 만든다. 문구와 설명은 이 두 곳에서만 고친다.
import { readFileSync, writeFileSync } from 'node:fs'

const LEVELS: Record<string, string> = { 1: 'word', 2: 'sentence', 3: 'passage' }
const AUDIENCES: Record<string, string> = { 아동: 'child', 초등: 'elementary', 중고등: 'secondary', 성인: 'adult' }
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').split(/\r?\n/)
const cellsOf = (line: string) => line.split('|').slice(1, -1).map(c => c.trim())
const isRow = (line: string) => /^\| [KEJ]\d{3,4} /.test(line)
// " / "는 시의 줄 나눔, "(중략)"은 건너뛴 곳이라 쓰지 않는다
const written = (text: string) => text.replaceAll(' / ', ' ').replaceAll('(중략) ', '')

type Entry = { id: string; level: string; theme: string; text: string; audience?: string; reading?: string; structure?: string; ruby?: string; meaning?: string; words?: string[][]; grammar?: string }
const entries = new Map<string, Entry>()
const add = (entry: Entry) => {
  if (entries.has(entry.id)) throw new Error(`번호가 겹쳐요: ${entry.id}`)
  entries.set(entry.id, entry)
}

// 문구모음.md: 한글 표는 번호·단계·문구, 영어 표는 앞 세 테마가 번호·단계·문구·출처·뜻, 마지막 표가 번호·단계·테마·문구·뜻.
// 일본어 표는 앞 두 테마가 번호·단계·문구·출처·뜻, 마지막 표가 번호·단계·테마·문구·뜻
const THEMES: Record<string, string> = { Proverbs: '속담·명언', Literature: '문학', Speeches: '연설', Daily: '일상', School: '학교', Letter: '편지', Work: '업무', ことわざ: '속담·명언', 文学: '문학' }
let heading = ''
for (const line of read('문구모음.md')) {
  if (line.startsWith('### ')) heading = line.slice(4).trim()
  if (!isRow(line)) continue
  const cells = cellsOf(line)
  const [id, level] = cells
  if (id.startsWith('K')) add({ id, level: LEVELS[level], theme: heading, text: written(cells[2]) })
  else {
    const own = heading in THEMES
    // 일본어 일상 표의 테마는 우리말 그대로다
    const theme = own ? THEMES[heading] : THEMES[cells[2]] ?? cells[2]
    add({ id, level: LEVELS[level], theme, text: written(cells[own ? 2 : 3]), meaning: cells[4] })
  }
}

/** "낱말=풀이; 낱말=풀이" */
const wordList = (cell: string) => cell.split(';').map(pair => {
  const at = pair.indexOf('=')
  if (at < 1) throw new Error(`"낱말=풀이" 꼴이 아니에요: ${pair.trim()}`)
  return [pair.slice(0, at).trim(), pair.slice(at + 1).trim()]
})

// 학습/<언어>-<단계>.md: 문구모음의 글에는 번호·뜻·낱말·문법, 새 글에는 번호·길이·테마·문구·뜻·낱말·문법.
// 일본어는 문구 뒤에 읽기 칸이 하나 더 있다
for (const language of ['한글', '영어', '일본어']) {
  for (const [name, audience] of Object.entries(AUDIENCES)) {
    const file = `학습/${language}-${name}.md`
    for (const line of read(file)) {
      if (!isRow(line)) continue
      const cells = cellsOf(line)
      const id = cells[0]
      const fail = (why: string) => { throw new Error(`${file} ${id}: ${why}`) }
      const japanese = language === '일본어'
      if (cells.length === (japanese ? 5 : 4)) {
        const entry = entries.get(id) ?? fail('문구모음에 없는 번호')
        if (entry.audience) fail('이미 다른 단계에 있음')
        const [meaning, words, grammar] = cells.slice(-3)
        Object.assign(entry, { audience, reading: japanese ? cells[1] : undefined, meaning: meaning === '-' ? entry.meaning : meaning, words: wordList(words), grammar })
      } else if (cells.length === 7 && !japanese) {
        const [, level, theme, text, meaning, words, grammar] = cells
        add({ id, level: LEVELS[level], theme, text: written(text), audience, meaning, words: wordList(words), grammar })
      } else if (cells.length === 8 && japanese) {
        const [, level, theme, text, reading, meaning, words, grammar] = cells
        add({ id, level: LEVELS[level], theme, text, audience, reading, meaning, words: wordList(words), grammar })
      } else fail(`칸이 ${cells.length}개`)
    }
  }
}

// 학습/후리가나-일본어.md: 번호·한자[읽기]
for (const line of read('학습/후리가나-일본어.md')) {
  if (!isRow(line)) continue
  const cells = cellsOf(line)
  const entry = entries.get(cells[0])
  if (!entry || entry.ruby || cells.length !== 2) throw new Error(`후리가나 ${cells[0]}: 없는 번호이거나 두 번 나왔거나 칸 수가 달라요`)
  entry.ruby = cells[1]
}

// 학습/구문-<언어>.md: 번호·구문 분석
for (const language of ['한글', '영어', '일본어']) {
  const file = `학습/구문-${language}.md`
  for (const line of read(file)) {
    if (!isRow(line)) continue
    const cells = cellsOf(line)
    const entry = entries.get(cells[0])
    if (!entry || entry.structure || cells.length !== 2) throw new Error(`${file} ${cells[0]}: 없는 번호이거나 두 번 나왔거나 칸 수가 달라요`)
    entry.structure = cells[1]
  }
}

const quote = (text: string) => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`
const source = (e: Entry) => {
  if (!e.audience || !e.meaning || !e.words || !e.grammar) throw new Error(`${e.id}: 단계나 설명이 없어요`)
  const words = e.words.map(pair => `[${pair.map(quote).join(', ')}]`).join(', ')
  return `  { id: ${quote(e.id)}, level: ${quote(e.level)}, audience: ${quote(e.audience)}, theme: ${quote(e.theme)}, text: ${quote(e.text)},${e.reading ? ` reading: ${quote(e.reading)},` : ''}${e.structure ? ` structure: ${quote(e.structure)},` : ''}${e.ruby ? ` ruby: ${quote(e.ruby)},` : ''} meaning: ${quote(e.meaning)}, words: [${words}], grammar: ${quote(e.grammar)} },`
}
const all = [...entries.values()].sort((a, b) => a.id[0].localeCompare(b.id[0]) || Number(a.id.slice(1)) - Number(b.id.slice(1)))
const korean = all.filter(e => e.id.startsWith('K')).map(source)
const english = all.filter(e => e.id.startsWith('E')).map(source)
const japanese = all.filter(e => e.id.startsWith('J')).map(source)

writeFileSync(new URL('../src/data/phrases.ts', import.meta.url), `import type { Audience } from '../audience.ts'

export type PhraseLevel = 'word' | 'sentence' | 'passage'
/** level은 길이, audience는 단계. structure(구문 분석)·reading(일본어 읽기)·ruby(한자[후리가나])·meaning·words·grammar는 배우기 카드에 나온다 */
export type Phrase = { id: string; level: PhraseLevel; audience: Audience; theme: string; text: string; reading?: string; ruby?: string; structure?: string; meaning: string; words: [string, string][]; grammar: string }

/** scripts/phrases.ts로 만들므로 직접 고치지 않는다. */
export const PHRASES: Phrase[] = [
${korean.join('\n')}
]

/** 영어 문구. meaning은 우리말 뜻 */
export const ENGLISH: Phrase[] = [
${english.join('\n')}
]

/** 일본어 문구. reading은 가나와 한글 발음 */
export const JAPANESE: Phrase[] = [
${japanese.join('\n')}
]
`)
console.log(`한글 ${korean.length}개, 영어 ${english.length}개, 일본어 ${japanese.length}개`)
