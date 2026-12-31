import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { getGlyph } from '../src/data/glyphs.ts'
import { ENGLISH, JAPANESE, PHRASES, type Phrase } from '../src/data/phrases.ts'
import { phrase, syllables } from '../src/practice/input-text.ts'
import { inCategories } from '../src/practice/themes.ts'

/** 문구모음.md의 한글 표. 테마는 바로 위의 ### 제목, 칸은 번호·단계·문구·출처·쓰기 포인트 */
function collection() {
  const levels = { 1: 'word', 2: 'sentence', 3: 'passage' } as Record<string, string>
  let theme = ''
  return readFileSync(new URL('../문구모음.md', import.meta.url), 'utf8').split(/\r?\n/).flatMap(line => {
    if (line.startsWith('### ')) theme = line.slice(4).trim()
    if (!/^\| K\d{3,4} /.test(line)) return []
    const [id, level, text] = line.split('|').slice(1, -1).map(c => c.trim())
    return [{ id, level: levels[level], theme, text: text.replaceAll(' / ', ' ').replaceAll('(중략) ', '') }]
  })
}
const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id)

const pick = ({ id, level, theme, text }: { id: string; level: string; theme: string; text: string }) => ({ id, level, theme, text })

test('문구모음의 한글 문구와 글자 하나 다르지 않다', () => {
  const original = collection().sort(byId)
  const ids = new Set(original.map(p => p.id))
  expect(PHRASES.filter(p => ids.has(p.id)).map(pick).sort(byId)).toEqual(original)
})
const counts = (list: Phrase[]) => (['child', 'elementary', 'secondary', 'adult'] as const).map(audience =>
  (['word', 'sentence', 'passage'] as const).map(level => list.filter(p => p.audience === audience && p.level === level).length))

/** 단계마다 길이별로 적어도 이만큼은 있다 */
const enough = (list: Phrase[], least: number[]) => counts(list).every(row => row.every((n, i) => n >= least[i]))

test('한글은 단계마다 낱말 120, 문장 120, 짧은 글 40개가 넘게 있다', () => {
  expect(enough(PHRASES, [120, 120, 40])).toBe(true)
})

test('영어는 단계마다 낱말 90, 문장 90, 짧은 글 30개가 넘게 있다', () => {
  expect(enough(ENGLISH, [90, 90, 30])).toBe(true)
})

test('모든 글에 뜻, 낱말 풀이, 문법이 있다', () => {
  for (const p of [...PHRASES, ...ENGLISH, ...JAPANESE]) {
    expect(p.meaning, p.id).toBeTruthy()
    expect(p.grammar, p.id).toBeTruthy()
    expect(p.words.length, p.id).toBeGreaterThan(0)
    for (const [word, note] of p.words) expect(word && note, p.id).toBeTruthy()
  }
})
test('번호와 글은 겹치지 않는다', () => {
  expect(new Set(PHRASES.map(p => p.id)).size).toBe(PHRASES.length)
  expect(new Set(PHRASES.map(p => p.text)).size).toBe(PHRASES.length)
})
test('완료 표시는 번호로 남으므로 처음 문구의 번호를 바꾸지 않는다', () => {
  const text = (id: string) => PHRASES.find(p => p.id === id)!.text
  expect(text('K001')).toBe('티끌 모아 태산')
  expect(text('K011').startsWith('산허리는 온통')).toBe(true)
  expect(text('K027')).toBe('유비무환')
})
test('낱말은 짧고 짧은 글은 문장보다 길다', () => {
  for (const p of PHRASES) {
    const length = syllables(p.text).length
    if (p.level === 'word') expect(length, p.text).toBeLessThanOrEqual(10)
    if (p.level === 'passage') expect(length, p.text).toBeGreaterThanOrEqual(30)
  }
})
test('모든 문구는 그대로 연습할 수 있고 음절은 채점할 수 있다', () => {
  for (const p of PHRASES) {
    expect(phrase(p.text)).toBe(p.text)
    for (const c of syllables(p.text)) expect(() => getGlyph(c)).not.toThrow()
  }
})

test('문장 부호·숫자·영어는 남기고 빈칸만 정리한다', () => {
  expect(phrase('  티끌,  모아\n태산! abc 12 ')).toBe('티끌, 모아 태산! abc 12')
})
test('풀어 쓴 한글(NFD)도 읽는다', () => {
  expect(syllables('가나'.normalize('NFD'))).toEqual(['가', '나'])
})
test('1000자까지', () => {
  expect([...phrase('가'.repeat(1200))]).toHaveLength(1000)
  expect(phrase('가 '.repeat(900)).endsWith('가')).toBe(true)
})
test('연습할 한글이 없으면 음절이 없다', () => {
  expect(syllables('ㅋㅋ abc')).toEqual([])
  expect(syllables('')).toEqual([])
})

/** 영어 표는 앞 세 테마가 번호·단계·문구·출처·뜻, 마지막 표가 번호·단계·테마·문구·뜻 */
function englishCollection() {
  const levels = { 1: 'word', 2: 'sentence', 3: 'passage' } as Record<string, string>
  const themes: Record<string, string> = { Proverbs: '속담·명언', Literature: '문학', Speeches: '연설', Daily: '일상', School: '학교', Letter: '편지', Work: '업무' }
  let heading = ''
  return readFileSync(new URL('../문구모음.md', import.meta.url), 'utf8').split(/\r?\n/).flatMap(line => {
    if (line.startsWith('### ')) heading = line.slice(4).trim()
    if (!/^\| E\d{3,4} /.test(line)) return []
    const cells = line.split('|').slice(1, -1).map(c => c.trim())
    const own = heading in themes
    const [id, level] = cells
    return [{
      id, level: levels[level], theme: themes[own ? heading : cells[2]],
      text: cells[own ? 2 : 3].replaceAll(' / ', ' '), meaning: cells[4],
    }]
  })
}

test('영어 문구도 문구모음과 같고 뜻이 붙는다', () => {
  const original = englishCollection()
  const ids = new Set(original.map(p => p.id))
  expect(ENGLISH.filter(p => ids.has(p.id)).map(p => ({ ...pick(p), meaning: p.meaning }))).toEqual(original)
  expect(ENGLISH.every(p => p.theme && /^[ -~]+$/.test(p.text))).toBe(true)
  expect(new Set(ENGLISH.map(p => p.text)).size).toBe(ENGLISH.length)
})

/** 고교 구문서에서 쓰는 영어 문법 용어 */
const EN_TERMS = /주어|동사|목적어|보어|수식|명사|형용사|부사|전치사|접속사|관계|to부정사|분사|시제|현재|과거|수동태|가정법|비교급|최상급|명령문|의문문|감탄문|도치|생략|병렬|동격|관사|접두사|접미사|합성어|SV/
/** 국어 교과과정의 문법·표현 용어 */
const KO_TERMS = /자음|모음|받침|흉내 내는 말|꾸며 주는 말|이어 주는 말|높임|띄어|문장 부호|마침표|쉼표|물음표|느낌표|명사|대명사|수사|조사|동사|형용사|관형|부사|감탄사|주어|서술어|목적어|보어|독립어|어미|어간|접두사|접미사|어근|합성어|파생어|단일어|활용|불규칙|음운|비음화|유음화|구개음화|된소리|거센소리|연음|끝소리|탈락|첨가|축약|준말|두음 법칙|사이시옷|의존|보조|피동|사동|부정문|안긴|안은|이어진|비유|직유|은유|의인|대유|상징|반복|과장|열거|점층|설의|도치|대구|반어|역설|대조|운율|시적 허용|표준어|맞춤법|발음|소리 나|한자어|고유어|외래어|다의어|동음이의어|유의어|반의어|낮춤|반대말|꾸며|시간 표현|부정|표현법|평서|명령|청유|의문|중복|붙여/

test('영어 문법 설명은 고교 문법 용어로, 국어는 교과 용어로 쓴다', () => {
  expect(ENGLISH.filter(p => !EN_TERMS.test(p.grammar)).map(p => p.id)).toEqual([])
  expect(PHRASES.filter(p => !KO_TERMS.test(p.grammar)).map(p => p.id)).toEqual([])
})

test('일본어는 단계마다 낱말 90, 문장 90, 짧은 글 30개가 넘게 있다', () => {
  expect(enough(JAPANESE, [90, 90, 30])).toBe(true)
  expect(new Set(JAPANESE.map(p => p.id)).size).toBe(JAPANESE.length)
  expect(new Set(JAPANESE.map(p => p.text)).size).toBe(JAPANESE.length)
})
test('일본어 글은 일본 글자와 문장 부호로만 쓴다', () => {
  // 원고지 한 칸에 한 글자가 들어가도록 반각 글자와 빈칸은 쓰지 않는다
  expect(JAPANESE.filter(p => !/^[\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Han}ー々。、「」！？・ ]+$/u.test(p.text)).map(p => p.id)).toEqual([])
  for (const p of JAPANESE) expect(phrase(p.text), p.id).toBe(p.text)
})
test('일본어 글에는 한글 발음이 있고, 한자가 있으면 가나 읽기도 있다', () => {
  expect(JAPANESE.filter(p => !/\[[가-힣 ,.!?~-]+\]$/.test(p.reading ?? '')).map(p => p.id)).toEqual([])
  const kana = /^[\p{sc=Hiragana}\p{sc=Katakana}ー。、「」！？・ ]+ \[/u
  expect(JAPANESE.filter(p => /\p{sc=Han}/u.test(p.text) && !kana.test(p.reading!)).map(p => p.id)).toEqual([])
})
test('아동 글은 가나만 쓴다', () => {
  expect(JAPANESE.filter(p => p.audience === 'child' && /\p{sc=Han}/u.test(p.text)).map(p => p.id)).toEqual([])
})
/** 일본어 문법 교육에서 쓰는 용어 */
const JA_TERMS = /히라가나|가타카나|탁음|반탁음|요음|촉음|장음|발음|명사|대명사|조사|동사|い형용사|な형용사|형용동사|부사|접속|감동사|조동사|ます형|て형|た형|ない형|사전형|가정형|의지형|가능형|수동|사역|존경|겸양|정중|보통체|한자어|외래어|접미|접두|문어|종지형|연용형|연체형/
test('일본어 문법 설명은 문법 용어로 쓴다', () => {
  expect(JAPANESE.filter(p => !JA_TERMS.test(p.grammar)).map(p => p.id)).toEqual([])
})

test('일본어 처음 문구는 문구모음과 같다', () => {
  const original = readFileSync(new URL('../문구모음.md', import.meta.url), 'utf8').split(/\r?\n/).flatMap(line => {
    if (!/^\| J\d{3,4} /.test(line)) return []
    const cells = line.split('|').slice(1, -1).map(c => c.trim())
    // 일상 표는 셋째 칸이 테마
    return [{ id: cells[0], text: /^[가-힣]+$/.test(cells[2]) ? cells[3] : cells[2] }]
  })
  // 중고등·성인에서 뺀 업무·편지 글 다섯 개는 표에서도 지웠다
  expect(original).toHaveLength(18)
  const ids = new Set(original.map(p => p.id))
  expect(JAPANESE.filter(p => ids.has(p.id)).map(({ id, text }) => ({ id, text }))).toEqual(original)
})
test('일본어 낱말은 짧고 짧은 글은 길다', () => {
  for (const p of JAPANESE) {
    if (p.level === 'word') expect([...p.text].length, p.text).toBeLessThanOrEqual(10)
    if (p.level === 'passage') expect([...p.text].length, p.text).toBeGreaterThanOrEqual(20)
  }
})

const lengths = (list: Phrase[], audience: string, level: string) =>
  list.filter(p => p.audience === audience && p.level === level).map(p => [...p.text].length)
const average = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
const LANGUAGES: [string, Phrase[], number][] = [['한글', PHRASES, 22], ['영어', ENGLISH, 30], ['일본어', JAPANESE, 16]]

for (const [language, list, childLimit] of LANGUAGES) {
  test(`${language} 문장과 짧은 글은 단계가 올라갈수록 확실히 길어진다`, () => {
    for (const level of ['sentence', 'passage']) {
      const [child, elementary, secondary, adult] = ['child', 'elementary', 'secondary', 'adult'].map(a => average(lengths(list, a, level)))
      expect(elementary / child, `${level} 초등`).toBeGreaterThan(1.3)
      expect(secondary / elementary, `${level} 중고등`).toBeGreaterThan(1.2)
      expect(adult / elementary, `${level} 성인`).toBeGreaterThan(1.2)
    }
    expect(Math.max(...lengths(list, 'child', 'sentence'))).toBeLessThanOrEqual(childLimit)
  })
  test(`${language} 번호는 숫자 차례대로 놓인다`, () => {
    const numbers = list.map(p => Number(p.id.slice(1)))
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b))
  })
}

test('아동·초등 글에는 직장 말과 어른의 편지 말투가 없다', () => {
  const young = (list: Phrase[]) => list.filter(p => p.audience === 'child' || p.audience === 'elementary')
  const found = (list: Phrase[], words: RegExp) => young(list).filter(p => words.test(p.text)).map(p => `${p.id} ${p.text}`)
  expect(found(PHRASES, /퇴근|출근|업무|결재|회의록|바랍니다|바쁘시|보내 주신|일마다/)).toEqual([])
  expect(found(ENGLISH, /hope you are doing well|invoice|deadline|sincerely/i)).toEqual([])
  expect(found(JAPANESE, /お世話になって|貴社|弊社|拝啓|敬具|申し上げ/)).toEqual([])
})

test('중고등·성인에도 일상 글이 있고, 명언과 조언도 넉넉하다', () => {
  for (const list of [PHRASES, ENGLISH, JAPANESE])
    for (const audience of ['secondary', 'adult']) {
      const pool = list.filter(p => p.audience === audience && p.level !== 'word')
      const wise = pool.filter(p => ['속담·명언', '명언', '조언'].includes(p.theme))
      expect(wise.length / pool.length, audience).toBeGreaterThanOrEqual(0.3)
      for (const level of ['word', 'sentence', 'passage'])
        expect(inCategories(list.filter(p => p.audience === audience && p.level === level), ['daily']).length, `${audience} ${level}`).toBeGreaterThanOrEqual(6)
    }
})
