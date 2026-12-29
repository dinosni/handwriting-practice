import { getGlyph, hasGlyph, type Layout } from '../data/glyphs.ts'
import { loadFontCss } from '../font-css.ts'
import { BASE, fitLines, type EnFontStyle, type FontStyle, type JaFontStyle } from '../fonts.ts'
import { t } from '../i18n.ts'
import { isJapanese } from '../page/chars.ts'
import { charKey, furiganaBoxes, parseRuby, RUBY, type Furigana } from '../page/furigana.ts'
import { gradePage } from '../page/grade-page.ts'
import type { Ink } from '../page/ink.ts'
import { layoutPages, shownText, unjudged, type Cell, type Mode } from '../page/layout.ts'
import { layoutLines, ROW, unjudgedWords, type Box, type Measure } from '../page/lines.ts'
import { tracePage, traceMatch } from '../page/trace.ts'
import type { Level } from '../types.ts'
import { fontPainter, type Painter } from './font-painter.ts'
import { drawPageGrid, drawTemplate } from './guide.ts'

/** 칸(낱말) 하나의 채점. layout은 획 데이터로 채점했을 때의 본보기 */
export type Mark = { passed: boolean; feedback: { message: string }[]; layout?: Layout }

/** 종이의 크기. 칸 = 100 기준 */
export type Size = { width: number; height: number }

/** 한글 원고지와 영어 4선 노트가 다른 부분. 좌표는 칸 = 100 기준, k는 그 1이 캔버스 몇 px인지 */
export type Paper = {
  /** 판정 결과를 세는 단위 */
  unit: 'cell' | 'word'
  /** 아직 판정받지 않은 것이 n개일 때 할 말 */
  left(n: number): string
  /** 판정하지 않는 방식일 때 할 말 */
  noJudge: string
  strokeOrder: boolean
  traceAlpha: number
  /** 안내 글꼴을 받아야 하면 있다 */
  load: (() => Promise<void>) | null
  ready(): boolean
  /** 쓸 수 있는 크기에 맞춘 종이 크기 */
  size(width: number, height: number): Size
  pages(size: Size, mode: Mode, written: number[]): Box[][]
  /** 본보기 바탕과 줄 */
  background(ctx: CanvasRenderingContext2D, boxes: Box[], size: Size, k: number): void
  /** (0, 0)이 상자의 글자 원점일 때 그 상자의 글을 그린다 */
  text(ctx: CanvasRenderingContext2D, box: Box, k: number, alpha: number, color?: string): void
  judges(mode: Mode): boolean
  judge(boxes: Box[], ink: Ink, level: Level): Map<number, Mark>
  unjudged(judged: number[]): number
  /** 글 위에 보여줄 말 */
  shown(pages: Box[][], page: number): string
  /** 혼자 쓰기에서 가린 모양 */
  hide(text: string): string
}

const MODEL = '#f6f1e7'

/** 원고지. sample은 글자 크기를 맞추는 기준 글자. furigana가 있으면 줄마다 위에 읽기를 따라 쓰는 띠를 둔다 */
export function koreanPaper(text: string, font: FontStyle | JaFontStyle, sample = '한', furigana: Furigana | null = null, lang: 'ko' | 'ja' = 'ko'): Paper {
  let painter: Painter | null = null
  const family = font.family

  /** 고른 글꼴로, 정자는 획 데이터로 그린다. 획 데이터가 없는 부호·숫자·영어는 안내 글꼴로 */
  function drawChar(ctx: CanvasRenderingContext2D, char: string, scale: number, alpha: number, color = '#333333') {
    if (family) {
      painter?.draw(ctx, char, scale, alpha, color)
      return
    }
    if (hasGlyph(char)) {
      drawTemplate(ctx, getGlyph(char).layouts[0], scale, alpha, color)
      return
    }
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.font = `${scale * 0.7}px 'Gowun Dodum', sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    // 원고지의 마침표와 쉼표는 칸의 왼쪽 아래에 찍는다
    const low = char === '.' || char === ','
    ctx.fillText(char, scale * (low ? 0.25 : 0.5), scale * (low ? 0.6 : 0.5))
  }

  /** 글자 한 줄이 차지하는 높이 */
  const pitch = furigana ? 100 + RUBY : 100
  // 읽기에만 나오는 가나의 글꼴 파일도 함께 받는다
  const needed = text + (furigana?.groups.map(g => g.reading).join('') ?? '')

  /** (0, 0)이 띠의 왼쪽 위일 때, 걸친 칸의 가운데에 작게 적는다 */
  function drawReading(ctx: CanvasRenderingContext2D, reading: string, span: number, k: number, alpha: number, color = '#333333') {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.font = `${40 * k}px '${family}', sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    // 긴 읽기는 옆 칸을 조금만 넘도록 좁힌다
    ctx.fillText(reading, span * 50 * k, 42 * k, (span * 100 + 20) * k)
    ctx.restore()
  }

  return {
    unit: 'cell',
    left: n => t('아직 판정받지 않은 글자가 {n}개 있어요.', { n }),
    get noJudge() { return t('이 글씨체는 따라 쓰기에서만 판정해요. ✓ 완료 표시도 따라 쓰기에서 받을 수 있어요.') },
    strokeOrder: true,
    traceAlpha: family ? 0.22 : 0.18,
    load: family
      ? async () => {
          await loadFontCss(lang)
          painter = await fontPainter(family, needed, sample)
        }
      : null,
    ready: () => !family || !!painter,
    size: (width, height) => ({ width: Math.max(1, Math.floor(width / 100)) * 100, height: Math.max(2, Math.floor(height / pitch)) * pitch }),
    // 띠에만 쓴 글씨도 그 글자가 있는 쪽까지 남도록 글자 번호로 바꿔 넘긴다
    pages: ({ width, height }, mode, written) => layoutPages(text, width / 100, height / pitch, mode, written.map(charKey))
      .map(cells => (furigana ? furiganaBoxes(cells, furigana)
        : cells.map(({ row, col, ...c }) => ({ ...c, x: col * 100, y: row * 100, w: 100, h: 100, pad: 0 })))),
    background(ctx, boxes, { width, height }, k) {
      ctx.fillStyle = MODEL
      for (const b of boxes) if (b.kind === 'model') ctx.fillRect(b.x * k, b.y * k, b.w * k, b.h * k)
      if (!furigana) return drawPageGrid(ctx, width / 100, height / 100, 100 * k)
      for (let y = RUBY; y < height; y += pitch) {
        ctx.save()
        ctx.translate(0, y * k)
        drawPageGrid(ctx, width / 100, 1, 100 * k)
        ctx.restore()
      }
    },
    text: (ctx, box, k, alpha, color) => (box.furigana
      ? drawReading(ctx, box.char, box.furigana, k, alpha, color)
      : drawChar(ctx, box.char, 100 * k, alpha, color)),
    // 글꼴은 흐린 글자가 있는 따라 쓰기에서만 견준다. 다른 방식은 잘 써도 자리가 달라 틀렸다고 하게 된다
    judges: mode => !family || mode === 'trace',
    judge: (boxes, ink, level) => (family ? tracePage(boxes, ink, level, painter!.mask) : gradePage(boxes, ink, level)),
    unjudged: judged => unjudged(text, judged),
    shown: (pages, page) => shownText(pages as unknown as Cell[][], page, text),
    hide: value => [...value].map(c => (hasGlyph(c) || isJapanese(c) ? '□' : c)).join(''),
  }
}

/** 일본어도 원고지에 쓴다. 획순 데이터가 없어 획순 보기는 없고, 한자를 기준으로 크기를 맞춘다. ruby는 "漢字[かんじ]" 꼴 */
export function japanesePaper(text: string, font: JaFontStyle, ruby?: string): Paper {
  const furigana = ruby ? parseRuby(ruby) : null
  return { ...koreanPaper(text, font, '永', furigana?.groups.length ? furigana : null, 'ja'), strokeOrder: false }
}

export function englishPaper(text: string, font: EnFontStyle): Paper {
  const words = text.split(' ')
  const offscreen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const css = (px: number) => `${px}px '${font.family}'`
  let fit: ReturnType<typeof fitLines> | null = null
  let measure: Measure | null = null

  async function load() {
    await loadFontCss('en')
    await document.fonts.load(css(100), text)
    offscreen.font = css(100)
    fit = fitLines({
      xHeight: offscreen.measureText('x').actualBoundingBoxAscent,
      ascent: offscreen.measureText('bdfhklH').actualBoundingBoxAscent,
      descent: offscreen.measureText('gjpqy').actualBoundingBoxDescent,
    })
    const { size } = fit
    const width = (value: string) => ((offscreen.font = css(size)), offscreen.measureText(value).width)
    // 필기체는 띄어쓰기가 좁아 낱말이 붙어 보이므로 넓혀 둔다
    measure = { measure: width, space: Math.max(20, width(' ')) }
  }

  function draw(ctx: CanvasRenderingContext2D, word: string, x: number, k: number, alpha: number, color = '#333333') {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.font = css(fit!.size * k)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(word, x * k, BASE * k)
    ctx.restore()
  }

  /** 낱말 상자와 같은 크기의 글자 모양. 1픽셀 = 좌표 1 */
  function mask(box: Box, width: number): Uint8Array {
    offscreen.canvas.width = width
    offscreen.canvas.height = ROW
    draw(offscreen, box.char, box.pad, 1, 1)
    const pixels = offscreen.getImageData(0, 0, width, ROW).data
    // 필기체의 가는 획도 남도록 옅은 점까지 센다
    return new Uint8Array(width * ROW).map((_, i) => (pixels[i * 4 + 3] >= 64 ? 1 : 0))
  }

  return {
    unit: 'word',
    left: n => t('아직 판정받지 않은 낱말이 {n}개 있어요.', { n }),
    get noJudge() { return t('영어는 따라 쓰기에서만 판정해요. ✓ 완료 표시도 따라 쓰기에서 받을 수 있어요.') },
    strokeOrder: false,
    traceAlpha: 0.25,
    load,
    ready: () => !!measure,
    size: (width, height) => ({ width: Math.max(300, Math.floor(width)), height: Math.max(2, Math.floor(height / ROW)) * ROW }),
    pages: ({ width, height }, mode, written) => (measure ? layoutLines(words, measure, width, height / ROW, mode, written) : [[]]),
    background(ctx, boxes, { width, height }, k) {
      ctx.fillStyle = MODEL
      for (const b of boxes) if (b.kind === 'model') ctx.fillRect(b.x * k, b.y * k, b.w * k, b.h * k)
      if (!fit) return
      const { top, mid, bottom } = fit
      ctx.save()
      ctx.lineWidth = Math.max(1, k)
      const line = (y: number, color: string, dash: number[] = []) => {
        ctx.strokeStyle = color
        ctx.setLineDash(dash)
        ctx.beginPath()
        ctx.moveTo(0, y * k)
        ctx.lineTo(width * k, y * k)
        ctx.stroke()
      }
      // 4선: 올림선, x 높이(점선), 밑줄(진하게), 내림선
      for (let y = 0; y < height; y += ROW) {
        line(y + top, '#b9c4dd')
        line(y + mid, '#b9c4dd', [4 * k, 4 * k])
        line(y + BASE, '#d98c8c')
        line(y + bottom, '#b9c4dd')
      }
      ctx.restore()
    },
    text(ctx, box, k, alpha, color) {
      if (fit) draw(ctx, box.char, 0, k, alpha, color)
    },
    judges: mode => mode === 'trace',
    judge(boxes, ink, level) {
      const results = new Map<number, Mark>()
      for (const box of boxes) {
        if (box.kind !== 'write' || !box.char || !ink.of(box.key).length) continue
        const width = Math.ceil(box.w)
        // 획은 글자 원점 기준이라 상자 왼쪽 끝 기준으로 옮겨 견준다
        const strokes = ink.of(box.key).map(s => s.map(p => ({ ...p, x: p.x + box.pad })))
        const result = traceMatch(mask(box, width), strokes, level, { width, height: ROW, keepDots: true })
        if (result) results.set(box.key, result)
      }
      return results
    },
    unjudged: judged => unjudgedWords(words.length, judged),
    shown: (pages, page) => (pages.length > 1 ? pages[page].flatMap(b => (b.char ? [b.char] : [])).join(' ') : text),
    hide: value => value.replace(/[A-Za-z]/g, '□'),
  }
}
