// KanjiVG(https://kanjivg.tagaini.net, CC BY-SA 3.0)의 SVG에서 일본어 획순 자료를 만든다.
// 사용법: npm pack @madcat/kanjivg 로 받아 푼 뒤  node scripts/kanji.ts <풀어 놓은 곳>/dist/main
// strokes-ja.ts는 가나와 문구에 나오는 한자, strokes-ja-more.ts는 그 밖의 JIS 제1수준 한자,
// strokes-ja-rare.ts는 제2수준 한자(직접 입력용)다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { JAPANESE } from '../src/data/phrases.ts'

type XY = [number, number]
const folder = process.argv[2]
if (!folder) throw new Error('KanjiVG의 dist/main 폴더를 적어 주세요')

/** M·C·S(절대·상대) 경로를 촘촘한 점으로 */
function points(d: string): XY[] {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.\d+|\d+|\.\d+)/g)!
  const out: XY[] = []
  let [x, y, cx, cy, command, i] = [0, 0, 0, 0, '', 0]
  const next = () => Number(tokens[i++])
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) command = tokens[i++]
    const relative = command === command.toLowerCase()
    const at = (): XY => { const [a, b] = [next(), next()]; return relative ? [x + a, y + b] : [a, b] }
    const kind = command.toUpperCase()
    if (kind === 'M') {
      ;[x, y] = at()
      ;[cx, cy] = [x, y]
      out.push([x, y])
    } else if (kind === 'C' || kind === 'S') {
      const first: XY = kind === 'C' ? at() : [2 * x - cx, 2 * y - cy]
      const second = at()
      const end = at()
      for (let n = 1; n <= 12; n++) {
        const t = n / 12
        const mix = (a: number, b: number, c: number, e: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * e
        out.push([mix(x, first[0], second[0], end[0]), mix(y, first[1], second[1], end[1])])
      }
      ;[[cx, cy], [x, y]] = [second, end]
    } else throw new Error(`모르는 명령 ${command}: ${d}`)
  }
  return out
}

/** 모양이 0.4칸 넘게 달라지지 않게 점을 줄인다 */
function simplify(line: XY[]): XY[] {
  if (line.length < 3) return line
  const [a, b] = [line[0], line[line.length - 1]]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  let [far, at] = [0, 0]
  line.forEach(([x, y], i) => {
    const gap = length ? Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / length : Math.hypot(x - a[0], y - a[1])
    if (gap > far) [far, at] = [gap, i]
  })
  return far <= 0.4 ? [a, b] : [...simplify(line.slice(0, at + 1)).slice(0, -1), ...simplify(line.slice(at))]
}

const digits = (v: number) => Math.min(218, Math.max(0, Math.round(v * 2))).toString(36).padStart(2, '0')
function pack(char: string): string | null {
  const file = join(folder, `${char.codePointAt(0)!.toString(16).padStart(5, '0')}.svg`)
  if (!existsSync(file)) return null
  const paths = [...readFileSync(file, 'utf8').matchAll(/ d="([^"]+)"/g)].map(m => simplify(points(m[1])))
  return paths.map(line => line.map(([x, y]) => digits(x) + digits(y)).join('')).join(' ')
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i))
const wanted = new Set([...range(0x3041, 0x3096), ...range(0x30a1, 0x30fa), 'ー', '々', ...JAPANESE.flatMap(p => [...(p.text.match(/\p{sc=Han}/gu) ?? [])])])
// JIS 제1수준은 EUC-JP의 16~47구, 제2수준은 48~84구다
const euc = new TextDecoder('euc-jp')
const rows = (from: number, to: number) => range(from, to).flatMap((_, row) => Array.from({ length: 94 }, (_, cell) => euc.decode(new Uint8Array([0xa0 + from + row, 0xa1 + cell])))).filter(c => /^\p{sc=Han}$/u.test(c))

const write = (name: string, chars: string[], note: string) => {
  const packed = chars.flatMap(c => { const strokes = pack(c); return strokes ? [`'${c}':'${strokes}'`] : (console.log('획순 자료 없음:', c), []) })
  writeFileSync(new URL(`../src/data/${name}.ts`, import.meta.url), `// ${note}. scripts/kanji.ts로 만들므로 직접 고치지 않는다.
// 원본: KanjiVG © Ulrich Apel, CC BY-SA 3.0 (https://kanjivg.tagaini.net). 이 파일도 CC BY-SA 3.0을 따른다.
export const STROKES: Record<string, string> = {${packed.join(',\n')}}
`)
  console.log(name, packed.length)
}
write('strokes-ja', [...wanted].sort(), '가나와 문구에 나오는 한자의 획순')
write('strokes-ja-more', rows(16, 47).filter(c => !wanted.has(c)), '문구에 없는 JIS 제1수준 한자의 획순')
write('strokes-ja-rare', rows(48, 84).filter(c => !wanted.has(c)), '문구에 없는 JIS 제2수준 한자의 획순')
