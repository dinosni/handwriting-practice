import { readdirSync, readFileSync } from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'
import { expect, test } from 'vitest'
import { GLYPH_CHARS } from '../src/data/glyphs.ts'
import { ENGLISH, JAPANESE, PHRASES } from '../src/data/phrases.ts'
import { EN_FONTS, FONTS, JA_FONTS } from '../src/fonts.ts'
import { parseRuby } from '../src/page/furigana.ts'

const root = new URL('../', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8')
const slug = (family: string) => family.toLowerCase().replaceAll(' ', '-')

/** WOFF2 파일의 cmap 표에 있는 글자 번호를 모은다. cmap은 변환 없이 압축된 묶음 안에 그대로 있다 */
function addCodes(file: Buffer, codes: Set<number>) {
  let at = 48
  const number = () => {
    let value = 0
    for (;;) {
      const byte = file[at++]
      value = value * 128 + (byte & 127)
      if (byte < 128) return value
    }
  }
  let offset = 0
  let start = -1
  for (let i = 0; i < file.readUInt16BE(12); i++) {
    const flags = file[at++]
    const tag = flags & 63
    if (tag === 63) at += 4
    let length = number()
    // glyf(10)와 loca(11)는 판 3이, 나머지 표는 판 0이 변환하지 않은 것이다
    if (tag === 10 || tag === 11 ? flags >> 6 !== 3 : flags >> 6 !== 0) length = number()
    if (tag === 0) start = offset
    offset += length
  }
  const cmap = brotliDecompressSync(file.subarray(at, at + file.readUInt32BE(20))).subarray(start)
  for (let t = 0; t < cmap.readUInt16BE(2); t++) {
    const table = cmap.readUInt32BE(8 + t * 8)
    const format = cmap.readUInt16BE(table)
    if (format === 12) {
      for (let g = 0; g < cmap.readUInt32BE(table + 12); g++) {
        const group = table + 16 + g * 12
        for (let c = cmap.readUInt32BE(group); c <= cmap.readUInt32BE(group + 4); c++) codes.add(c)
      }
    } else if (format === 4) {
      const segments = cmap.readUInt16BE(table + 6) / 2
      for (let n = 0; n < segments; n++) {
        const last = cmap.readUInt16BE(table + 14 + n * 2)
        const first = cmap.readUInt16BE(table + 16 + segments * 2 + n * 2)
        for (let c = first; c <= last && c !== 0xffff; c++) codes.add(c)
      }
    }
  }
}

/** 화면에서 받는 400 굵기 파일들에 없는 글자 */
function missing(family: string, needed: Set<string>): string {
  const folder = `node_modules/@fontsource/${slug(family)}/files/`
  const codes = new Set<number>()
  for (const name of readdirSync(new URL(folder, root))) {
    if (/-400-normal(-\d+)?\.woff2$/.test(name)) addCodes(readFileSync(new URL(folder + name, root)), codes)
  }
  return [...needed].filter(c => !codes.has(c.codePointAt(0)!)).join('')
}

const charsOf = (texts: string[]) => new Set(texts.join('').replace(/\s/g, ''))
const english = charsOf(ENGLISH.map(p => p.text))
const japanese = charsOf([
  ...JAPANESE.flatMap(p => [p.text, ...parseRuby(p.ruby ?? '').groups.map(g => g.reading)]),
  'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん',
  'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン',
])

const korean = charsOf([...PHRASES.map(p => p.text), ...GLYPH_CHARS])
const KO_FAMILIES = FONTS.flatMap(f => (f.family ? [f.family] : []))

// 한글은 2,350자만 담은 글꼴이 있어, 문구에 나오는 글자가 다 있는지 본다
test('한글 글꼴에는 한글 문구의 모든 글자가 있다', () => {
  expect(KO_FAMILIES.map(f => [f, missing(f, korean)]).filter(([, lost]) => lost)).toEqual([])
}, 30_000)
test('영어 글꼴에는 영어 문구의 모든 글자가 있다', () => {
  expect(EN_FONTS.map(f => [f.family, missing(f.family, english)]).filter(([, lost]) => lost)).toEqual([])
})
test('일본어 글꼴에는 일본어 문구·후리가나·가나의 모든 글자가 있다', () => {
  expect(JA_FONTS.map(f => [f.family, missing(f.family, japanese)]).filter(([, lost]) => lost)).toEqual([])
}, 30_000)

test('고를 수 있는 글꼴은 모두 앱에 선언하고 라이선스를 적는다', () => {
  // 나중에 더한 글꼴은 언어별로 따로 나눠 둔 파일에 선언한다
  const main = read('src/main.ts') + read('src/fonts-ko.ts') + read('src/fonts-en.ts') + read('src/fonts-ja.ts')
  const licenses = read('public/font-licenses.txt')
  const families = [...KO_FAMILIES, ...[...EN_FONTS, ...JA_FONTS].map(f => f.family)]
  expect(families.filter(f => !main.includes(`'@fontsource/${slug(f)}'`))).toEqual([])
  expect(families.filter(f => !licenses.includes(f))).toEqual([])
})
