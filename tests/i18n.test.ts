import { readFileSync } from 'node:fs'
import { afterEach, expect, test } from 'vitest'
import { AUDIENCES, STRICTNESS } from '../src/audience.ts'
import { ENGLISH, JAPANESE, PHRASES } from '../src/data/phrases.ts'
import { EN_GROUPS, FONTS, JA_GROUPS, KO_GROUPS } from '../src/fonts.ts'
import { grade } from '../src/grade/grade.ts'
import { getGlyph } from '../src/data/glyphs.ts'
import { setUiLang, t, TEXT } from '../src/i18n.ts'
import { PENS } from '../src/ink/pens.ts'
import { LABELS } from '../src/testmode/records.ts'
import { INFO_PAGES } from '../src/site.ts'

afterEach(() => setUiLang('ko'))

/** 메뉴와 안내 문구를 만드는 파일. 여기의 한글은 모두 t()나 k()를 거쳐야 한다 */
const FILES = [
  'ui/app', 'ui/page', 'ui/pdf-popup', 'ui/print-sheet', 'device', 'ui/paper', 'ui/learn-popup', 'ui/color-popup', 'ui/strokes-popup', 'ui/pen-check', 'ui/filters', 'ui/width-popup',
  'practice/alphabet', 'practice/themes', 'grade/grade', 'page/trace', 'page/summary', 'ink/pen-log', 'testmode/panel',
]
/** 어느 화면 언어에서도 그대로 두는 말: 연습 언어의 이름과 글꼴 견본, 한국어 문장에만 붙는 조사 */
const AS_IS = ["'한글'", "'한국어'", "'가나다'", "'한'", "'가' : '이'"]

const KEY = /\b[tk]\(\s*'((?:[^'\\\n]|\\.)*)'/g
const code = (file: string) => readFileSync(new URL(`../src/${file}.ts`, import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '')
const slots = (text: string) => (text.match(/\{\w+\}/g) ?? []).filter(s => s !== '{particle}').sort().join()

test('코드에 적은 모든 문구에 영어와 일본어가 있고 빈칸({n})이 같다', () => {
  const used = FILES.flatMap(file => [...code(file).matchAll(KEY)].map(m => m[1].replaceAll("\\'", "'")))
  const data = [
    ...INFO_PAGES.map(p => p.name),
    ...[...AUDIENCES, ...STRICTNESS, ...PENS, ...KO_GROUPS, ...EN_GROUPS, ...JA_GROUPS, ...FONTS].map(x => x.name),
    ...[...PHRASES, ...ENGLISH, ...JAPANESE].map(p => p.theme),
    ...Object.values(LABELS),
    '첫소리', '가운뎃소리', '받침', '자모',
  ]
  expect(used.length).toBeGreaterThan(80)
  expect([...new Set([...used, ...data])].filter(key => !TEXT[key])).toEqual([])
  expect(Object.entries(TEXT).filter(([key, [en, ja]]) => !en || !ja || slots(en) !== slots(key) || slots(ja) !== slots(key)).map(([key]) => key)).toEqual([])
})

test('화면 파일에 t()를 거치지 않은 한글이 없다', () => {
  // 테마 묶음에 적은 이름은 글 자료의 테마라 번역표에서 찾는다(위의 검사)
  const left = FILES.filter(file => file !== 'practice/themes').flatMap(file => AS_IS.reduce((text, word) => text.replaceAll(word, "''"), code(file).replace(KEY, "t(''"))
    .split('\n').filter(line => /[가-힣]/.test(line.replace(/\/\[[^\]]*\]\/\w*/g, '').replace(/\s\/\/ .*$/, ''))).map(line => `${file}: ${line.trim()}`))
  expect(left).toEqual([])
})

test('화면 언어를 바꾸면 그 언어로 말하고, 빈칸을 채운다', () => {
  expect(t('{n}획으로 써 보세요.', { n: 3 })).toBe('3획으로 써 보세요.')
  setUiLang('en')
  expect(t('다 썼어요')).toBe('Done')
  expect(t('{n}획으로 써 보세요.', { n: 3 })).toBe('Try writing it in 3 strokes.')
  setUiLang('ja')
  expect(t('다 썼어요')).toBe('書けた')
  // 모르는 말은 그대로
  expect(t('없는 말')).toBe('없는 말')
})

test('채점 안내도 화면 언어를 따른다', () => {
  setUiLang('en')
  expect(grade([], getGlyph('가'), 'teen').feedback[0].message).toBe('Please write the character.')
})
