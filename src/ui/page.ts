import { getGlyph, hasGlyph, type Layout } from '../data/glyphs.ts'
import { FONTS, fontOf } from '../fonts.ts'
import { attach, type Session } from '../ink/input.ts'
import { drawStroke, INK_COLORS, PEN_WIDTHS, PENS, penStyle, stepWidth, type Look, type PenKind } from '../ink/pens.ts'
import { createVerdicts, gradePage, passedChars } from '../page/grade-page.ts'
import { createInk, placeStroke, touches, type Ink } from '../page/ink.ts'
import { layoutPages, shownText, unjudged, type Cell, type Mode } from '../page/layout.ts'
import { cellSize, CELL_SIZES, stepCell } from '../page/size.ts'
import { pageSummary } from '../page/summary.ts'
import { tracePage } from '../page/trace.ts'
import type { createStore } from '../store.ts'
import { LABELS, type createRecorder, type Label } from '../testmode/records.ts'
import type { Stroke, XY } from '../types.ts'
import { button, h } from './dom.ts'
import { fontPainter, type Painter } from './font-painter.ts'
import { drawPageGrid, drawTemplate } from './guide.ts'
import { strokesPopup } from './strokes-popup.ts'

const MODES: [Mode, string][] = [['trace', '따라 쓰기'], ['copy', '보고 쓰기'], ['blank', '혼자 쓰기']]
/** 지우개가 닿는 반경(CSS px) */
const ERASER = 10

/** 칸 하나의 채점. layout은 획 데이터로 채점했을 때의 본보기 */
type Mark = { passed: boolean; feedback: { message: string }[]; layout?: Layout }

export type PageOptions = {
  text: string
  session: Session
  store: ReturnType<typeof createStore>
  /** 시험 모드에서 획을 모을 때만 */
  testing: { tester: string; recorder: ReturnType<typeof createRecorder>; label: () => Label; setLabel(label: Label): void } | null
  /** 문구를 연습할 때: 완료 표시와 다음 글. 직접 입력과 글자 연습에는 없다 */
  lesson: { done: boolean; complete(): void; next(): void } | null
  onExit(): void
}

/** 화면을 만들어 root에 붙이고, 떠날 때 부를 정리 함수를 돌려준다 */
export function pageScreen(root: HTMLElement, { text, session, store, testing, lesson, onExit }: PageOptions): () => void {
  // 시험 모드는 본보기를 옆에 두고 쓰는 방식만 쓴다
  let mode: Mode = testing ? 'copy' : 'trace'
  const inks: Record<Mode, Ink> = { trace: createInk(), copy: createInk(), blank: createInk() }
  const verdicts: Record<Mode, ReturnType<typeof createVerdicts>> = { trace: createVerdicts(inks.trace), copy: createVerdicts(inks.copy), blank: createVerdicts(inks.blank) }
  // 시험 모드는 획 채점을 재므로 정자만 쓴다
  const font = testing ? FONTS[0] : fontOf(store.settings().font)
  let painter: Painter | null = null
  let closed = false
  // 획마다 쓸 때의 펜, 색, 굵기를 기억한다
  const looks = new WeakMap<Stroke, { pen: PenKind; color: string; width: number }>()
  const excluded = new Set<number>()
  let pages: Cell[][] = [[]]
  let page = 0
  let cell = cellSize(store.settings())
  let cols = 0
  let rows = 0
  let scale = 1 // 칸 하나의 캔버스 px
  let eraser = false
  let results: Map<number, Mark> | null = null
  let summary: string[] = []
  // 이번에 채점하며 글의 모든 글자가 판정받았는가
  let completed = false
  let everDone = lesson?.done ?? false
  let selected: number | null = null
  let notice = ''
  let popup: ReturnType<typeof strokesPopup> | null = null
  let hidden = false
  let peek = 0
  let gesture = 0
  let erased = 0 // 지우개 길에서 이미 살펴본 점의 수
  let drawing: Stroke | null = null
  let drawn = 0

  const layers = [h('canvas'), h('canvas'), h('canvas', { className: 'marks' }), h('canvas', { className: 'live' })]
  const [guide, inkLayer, marks, live] = layers
  const [guideCtx, inkCtx, marksCtx, liveCtx] = layers.map(c => c.getContext('2d')!)
  const sheet = h('div', { className: 'sheet' }, ...layers)
  const wrap = h('div', { className: 'sheet-wrap' }, sheet)
  const modes = h('div', { className: 'group modes' })
  const source = h('div', { className: 'source' })
  const tools = h('div', { className: 'tools' })
  const message = h('div', { className: 'message' })
  message.setAttribute('aria-live', 'polite')
  const pager = h('div', { className: 'pager' })

  const ink = () => inks[mode]
  const cells = () => pages[page] ?? []
  const writeCells = () => cells().filter(c => c.kind === 'write')
  /** 칸 = 100 기준 굵기 1이 화면에서 몇 CSS px인지 */
  const NIB = 1.4
  const lookOf = (color: string, width: number): Look => ({ color, nib: NIB * width * window.devicePixelRatio })

  function at(cellAt: Cell, draw: () => void, ctx: CanvasRenderingContext2D) {
    ctx.save()
    ctx.translate(cellAt.col * scale, cellAt.row * scale)
    draw()
    ctx.restore()
  }

  /** 고른 글꼴로, 정자는 획 데이터로 그린다. 획 데이터가 없는 부호·숫자·영어는 안내 글꼴로 */
  function drawChar(ctx: CanvasRenderingContext2D, char: string, alpha: number, color = '#333333') {
    if (font.family) {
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

  function paintGuide() {
    guideCtx.clearRect(0, 0, guide.width, guide.height)
    for (const c of cells()) {
      if (c.kind === 'model') at(c, () => ((guideCtx.fillStyle = '#f6f1e7'), guideCtx.fillRect(0, 0, scale, scale)), guideCtx)
    }
    drawPageGrid(guideCtx, cols, rows, scale)
    for (const c of cells()) {
      if (!c.char) continue
      if (c.kind === 'model') at(c, () => drawChar(guideCtx, c.char, 1), guideCtx)
      else if (mode === 'trace') at(c, () => drawChar(guideCtx, c.char, font.family ? 0.22 : 0.18), guideCtx)
    }
  }

  function drawCellStroke(c: Cell, s: Stroke) {
    const look = looks.get(s)!
    at(c, () => drawStroke(inkCtx, s, look.pen, scale / 100, 0, { ...lookOf(look.color, look.width), done: true }), inkCtx)
  }

  function paintInk() {
    inkCtx.clearRect(0, 0, inkLayer.width, inkLayer.height)
    for (const c of writeCells()) for (const s of ink().of(c.key)) drawCellStroke(c, s)
  }

  function paintMarks() {
    marksCtx.clearRect(0, 0, marks.width, marks.height)
    if (!results) return
    for (const c of writeCells()) {
      const result = results.get(c.key)
      if (!result) continue
      at(c, () => {
        const out = testing && excluded.has(c.key)
        if (!result.passed && !out) {
          marksCtx.fillStyle = 'rgba(198, 40, 40, 0.10)'
          marksCtx.fillRect(0, 0, scale, scale)
        }
        if (selected === c.key) {
          if (result.layout) drawTemplate(marksCtx, result.layout, scale, 0.45, '#2e7d32')
          else drawChar(marksCtx, c.char, 0.45, '#2e7d32')
          marksCtx.strokeStyle = '#1a2a6c'
          marksCtx.lineWidth = scale / 20
          marksCtx.strokeRect(0, 0, scale, scale)
        }
        // 색만으로 나타내지 않고 모양을 함께 쓴다
        marksCtx.fillStyle = out ? '#777777' : result.passed ? '#2e7d32' : '#c62828'
        marksCtx.font = `bold ${scale * 0.26}px sans-serif`
        marksCtx.textAlign = 'right'
        marksCtx.textBaseline = 'top'
        marksCtx.fillText(out ? '−' : result.passed ? '○' : '✕', scale * 0.97, scale * 0.03)
      }, marksCtx)
    }
  }

  function paintLive() {
    const current = session.current()
    const rubbing = !!current && (eraser || session.erasing())
    if (rubbing || current !== drawing) {
      liveCtx.clearRect(0, 0, live.width, live.height)
      drawing = current
      drawn = 0
    }
    if (!current) return
    if (rubbing) {
      const last = current[current.length - 1]
      liveCtx.strokeStyle = '#555555'
      liveCtx.lineWidth = window.devicePixelRatio
      liveCtx.beginPath()
      liveCtx.arc((last.x * scale) / 100, (last.y * scale) / 100, ERASER * window.devicePixelRatio, 0, Math.PI * 2)
      liveCtx.stroke()
      return
    }
    const { pen, color, width } = store.settings()
    drawStroke(liveCtx, current, pen, scale / 100, drawn, lookOf(color, width))
    drawn = current.length
  }

  /** 지우개가 지나간 획을 지운다. path는 페이지 좌표 */
  function rub(path: Stroke) {
    const from = path.slice(Math.max(0, erased - 1)).map(p => [p.x, p.y] as XY)
    erased = path.length
    const radius = (ERASER * 100) / cell
    const hits = writeCells().flatMap(c => {
      const local = from.map(([x, y]) => [x - c.col * 100, y - c.row * 100] as XY)
      return ink().of(c.key).filter(s => touches(s, local, radius)).map(stroke => ({ key: c.key, stroke }))
    })
    if (!hits.length) return
    ink().erase(hits, gesture)
    paintInk()
  }

  function onInput() {
    // 펜을 띄운 채 옆 버튼을 누르면 지우개와 펜을 바꾼다
    if (session.takeClick()) {
      eraser = !eraser
      notice = eraser ? '지우개로 바꿨어요. 버튼을 한 번 더 누르면 펜이에요.' : '펜으로 바꿨어요.'
      render()
    }
    const rubbing = eraser || session.erasing()
    const current = session.current()
    if (current && rubbing) rub(current)
    const done = session.strokes()
    for (const s of done) {
      if (rubbing) {
        rub(s)
        continue
      }
      const placed = placeStroke(s, cols, rows)
      const target = writeCells().find(c => c.row === placed.row && c.col === placed.col)
      if (!target) continue // 본보기 칸에 쓴 것은 버린다
      const { pen, color, width } = store.settings()
      looks.set(placed.stroke, { pen, color, width })
      ink().add(target.key, placed.stroke)
      drawCellStroke(target, placed.stroke)
    }
    if (done.length) session.clear()
    paintLive()
    if (!session.current()) {
      gesture++
      erased = 0
    }
    if (notice && session.current()) {
      notice = ''
      renderMessage()
    }
  }

  function relayout() {
    const width = wrap.clientWidth
    if (!width) return
    const top = wrap.getBoundingClientRect().top + window.scrollY
    const nextCols = Math.max(1, Math.floor(width / cell))
    const nextRows = Math.max(2, Math.floor((window.innerHeight - top - 12) / cell))
    const nextScale = cell * window.devicePixelRatio
    if (nextCols === cols && nextRows === rows && nextScale === scale) return
    ;[cols, rows, scale] = [nextCols, nextRows, nextScale]
    sheet.style.width = `${cols * cell}px`
    sheet.style.height = `${rows * cell}px`
    for (const layer of layers) {
      layer.width = Math.round(cols * scale)
      layer.height = Math.round(rows * scale)
    }
    drawing = null
    build()
  }

  /** 지금 방식과 칸 수로 쪽을 다시 나눠 그린다 */
  function build() {
    pages = layoutPages(text, cols, rows, mode, ink().written())
    page = Math.min(page, pages.length - 1)
    paint()
  }

  function paint() {
    paintGuide()
    paintInk()
    paintMarks()
    render()
  }

  function close() {
    completed = false
    results = null
    selected = null
    excluded.clear()
  }

  function show(next: () => void) {
    close()
    notice = ''
    next()
    paint()
  }

  /** 혼자 쓰기: 글을 잠깐 보여주고 가린다 */
  function reveal() {
    clearTimeout(peek)
    hidden = false
    renderSource()
    if (mode !== 'blank') return
    const seconds = Math.max(5, [...shownText(pages, page, text)].length * 0.3)
    peek = window.setTimeout(() => {
      hidden = true
      renderSource()
    }, seconds * 1000)
  }

  function setMode(next: Mode) {
    close()
    notice = ''
    mode = next
    page = 0
    build()
    reveal()
  }

  function setCell(step: -1 | 1) {
    cell = stepCell(cell, step)
    store.saveSettings({ ...store.settings(), cell })
    relayout()
  }

  function openPopup() {
    popup = strokesPopup(text, () => {
      popup?.node.remove()
      popup = null
    })
    root.append(popup.node)
  }

  function check() {
    if (font.family && !painter) {
      notice = '글꼴을 아직 불러오지 못했어요.'
      renderMessage()
      return
    }
    const level = store.settings().level
    // 글꼴은 흐린 글자가 있는 따라 쓰기에서만 견준다. 다른 방식은 잘 써도 자리가 달라 틀렸다고 하게 된다
    const compared = !font.family || mode === 'trace'
    const graded: Map<number, Mark> = !font.family ? gradePage(cells(), ink(), level)
      : compared ? tracePage(cells(), ink(), level, painter!.mask)
      : new Map()
    if (compared ? !graded.size : !writeCells().some(c => ink().of(c.key).length)) {
      notice = '글자를 써 주세요.'
      renderMessage()
      return
    }
    results = graded
    verdicts[mode].add(graded.keys())
    selected = null
    excluded.clear()
    summary = pageSummary([...graded].flatMap(([key, result]) => (result.layout
      ? [{ user: ink().of(key).map(s => s.map(p => [p.x, p.y] as XY)), template: result.layout.strokes }]
      : [])))
    if (mode === 'blank' && !testing) passedChars(cells(), graded).forEach(store.markMastered)
    if (lesson && unjudged(text, verdicts[mode].keys()) === 0) {
      completed = everDone = true
      lesson.complete()
    }
    paintMarks()
    render()
  }

  function save() {
    let saved = 0
    let stored = true
    for (const c of writeCells()) {
      if (!results!.has(c.key) || excluded.has(c.key)) continue
      // 획이 하나인 글자는 획순을 틀릴 수 없다
      if (testing!.label() === 'order' && getGlyph(c.char).layouts[0].strokes.length < 2) continue
      stored = testing!.recorder.add({
        char: c.char, level: store.settings().level, tester: testing!.tester,
        label: testing!.label(), strokes: ink().of(c.key), at: new Date().toISOString(),
      }) && stored
      saved++
    }
    show(() => ink().clear(writeCells().map(c => c.key)))
    notice = stored ? `${saved}칸을 저장했어요 (모두 ${testing!.recorder.all().length}개)` : '저장 공간이 가득 찼어요. 목록에서 파일로 저장해 주세요.'
    renderMessage()
  }

  function renderSource() {
    const value = shownText(pages, page, text)
    source.textContent = mode === 'blank' && hidden && !results ? [...value].map(c => (hasGlyph(c) ? '□' : c)).join('') : value
    source.classList.toggle('done', everDone)
  }

  function renderMessage() {
    const lines: (Node | string)[] = []
    if (notice) lines.push(h('p', {}, notice))
    if (results) {
      const result = selected === null ? undefined : results.get(selected)
      if (result) {
        const target = writeCells().find(c => c.key === selected)!
        lines.push(
          h('strong', { className: result.passed ? 'pass' : 'fail' }, `'${target.char}' ${result.passed ? '✓ 잘 썼어요' : '✕ 다시 해 봐요'}`),
          ...result.feedback.map(i => h('p', {}, i.message)))
        if (testing) {
          const out = excluded.has(target.key)
          lines.push(button(out ? '이 칸 넣기' : '이 칸 빼기', () => {
            excluded[out ? 'delete' : 'add'](target.key)
            paintMarks()
            renderMessage()
          }))
        }
      } else {
        const passed = [...results.values()].filter(r => r.passed).length
        const left = lesson ? unjudged(text, verdicts[mode].keys()) : 0
        if (completed) lines.push(h('strong', { className: 'pass' }, '✓ 완료! 다시 연습하거나 다음 글로 넘어가세요.'))
        lines.push(
          h('p', {}, results.size
            ? `${results.size}칸 중 ${passed}칸을 잘 썼어요. 칸을 누르면 고칠 점이 보여요.`
            : '이 글씨체는 따라 쓰기에서만 판정해요. ✓ 완료 표시도 따라 쓰기에서 받을 수 있어요.'),
          ...(left > 0 && results.size
            ? [h('p', {}, `아직 판정받지 않은 글자가 ${left}개 있어요. ${pages.length > 1 ? '쪽마다 ' : ''}다 쓰고 '다 썼어요'를 누르면 ✓ 완료 표시가 돼요.`)]
            : []),
          ...summary.map(s => h('p', {}, s)))
      }
    }
    message.replaceChildren(...lines)
  }

  function render() {
    const settings = store.settings()
    live.classList.toggle('closed', !!results)
    modes.replaceChildren(...(testing ? [] : MODES.map(([id, label]) => button(label, () => setMode(id), id === mode ? 'on' : ''))))

    if (results) {
      const failed = writeCells().filter(c => results!.get(c.key)?.passed === false)
      tools.replaceChildren(
        ...(testing
          ? [button('저장', save, 'main'), button('버리기', () => show(() => ink().clear(writeCells().map(c => c.key))))]
          : [
              ...(completed
                ? [
                    button('다음 글', () => lesson!.next(), 'main'),
                    button('다시 연습', () => show(() => {
                      ink().clear(ink().written())
                      page = 0
                      build()
                      reveal()
                    })),
                  ]
                : []),
              button('이어서 쓰기', () => show(() => {}), completed ? '' : 'main'),
              ...(failed.length ? [button('틀린 칸 다시 쓰기', () => show(() => ink().clear(failed.map(c => c.key))))] : []),
            ]))
    } else {
      const pen = (value: PenKind, label: string) =>
        button(label, () => {
          eraser = false
          store.saveSettings({ ...store.settings(), pen: value })
          render()
        }, !eraser && settings.pen === value ? 'on' : '')
      const color = ({ name, value }: (typeof INK_COLORS)[number]) => {
        const swatch = button('', () => {
          eraser = false
          store.saveSettings({ ...store.settings(), color: value })
          render()
        }, `color ${!eraser && settings.color === value ? 'on' : ''}`)
        swatch.style.background = value
        swatch.setAttribute('aria-label', name)
        return swatch
      }
      const size = (label: string, step: -1 | 1) => {
        const control = button(label, () => setCell(step))
        control.disabled = cell === CELL_SIZES[step < 0 ? 0 : CELL_SIZES.length - 1]
        return control
      }
      const thickness = (label: string, step: -1 | 1) => {
        const control = button(label, () => {
          store.saveSettings({ ...store.settings(), width: stepWidth(store.settings().width, step) })
          render()
        })
        control.disabled = settings.width === PEN_WIDTHS[step < 0 ? 0 : PEN_WIDTHS.length - 1]
        return control
      }
      // 지금 펜·색·굵기로 찍히는 점
      const dot = h('i')
      const nib = h('span', { className: 'nib' }, dot)
      const style = penStyle(settings.pen, 0.5, 0, settings.color)
      dot.style.width = dot.style.height = `${style.width * NIB * settings.width}px`
      dot.style.background = style.color
      nib.setAttribute('role', 'img')
      nib.setAttribute('aria-label', `펜 굵기 ${PEN_WIDTHS.indexOf(settings.width) + 1}단계`)
      tools.replaceChildren(
        ...(testing
          ? [h('div', { className: 'group' }, ...(Object.keys(LABELS) as Label[]).map(l =>
              button(LABELS[l], () => (testing.setLabel(l), render()), testing.label() === l ? 'on' : '')))]
          : []),
        h('div', { className: 'group' }, ...PENS.map(({ id, name }) => pen(id, name)),
          button('지우개', () => ((eraser = !eraser), render()), eraser ? 'on' : '')),
        h('div', { className: 'group' }, ...INK_COLORS.map(color)),
        h('div', { className: 'group' }, thickness('펜 가늘게', -1), nib, thickness('펜 굵게', 1)),
        h('div', { className: 'group' },
          button('되돌리기', () => (ink().undo(), paintInk())),
          button('지우기', () => (ink().clear(writeCells().map(c => c.key)), paintInk()))),
        h('div', { className: 'group' }, size('칸 작게', -1), size('칸 크게', 1)),
        h('div', { className: 'group' },
          // 혼자 쓰기에서는 본보기를 보여주지 않는다
          mode === 'blank' ? button('문장 보기', reveal) : button('획순 보기', openPopup),
          button('다 썼어요', check, 'main')))
    }

    pager.replaceChildren()
    if (pages.length > 1) {
      const turn = (label: string, to: number) => {
        const control = button(label, () => {
          show(() => (page = to))
          reveal()
        })
        control.disabled = to < 0 || to >= pages.length
        return control
      }
      pager.append(turn('◀', page - 1), h('span', {}, `${page + 1} / ${pages.length}쪽`), turn('▶', page + 1))
    }
    if (lesson) pager.append(button('다른 글', lesson.next))
    renderSource()
    renderMessage()
  }

  root.replaceChildren(
    h('header', {}, button('← 목록', onExit), modes, pager),
    source,
    h('main', { className: `practice ${store.settings().leftHanded ? 'left' : ''}` }, h('aside', {}, tools, message), wrap),
  )
  const detach = attach(live, session, onInput, () => cell)
  sheet.onclick = e => {
    if (!results) return
    const rect = sheet.getBoundingClientRect()
    const col = Math.floor((e.clientX - rect.left) / cell)
    const row = Math.floor((e.clientY - rect.top) / cell)
    const target = writeCells().find(c => c.row === row && c.col === col)
    selected = target && results.has(target.key) ? target.key : null
    paintMarks()
    renderMessage()
  }
  const observer = new ResizeObserver(relayout)
  observer.observe(wrap)
  window.addEventListener('resize', relayout)
  session.clear()
  if (font.family) notice = '글꼴을 불러오는 중이에요.'
  render()
  relayout()
  reveal()
  if (font.family) {
    fontPainter(font.family, text).then(loaded => {
      if (closed) return
      painter = loaded
      notice = ''
      paint()
    }, () => {
      if (closed) return
      notice = '글꼴을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.'
      renderMessage()
    })
  }
  // 자모·글자 하나를 고르면 획순부터 보여준다
  if (!testing && [...text].length === 1) openPopup()

  return () => {
    closed = true
    detach()
    observer.disconnect()
    window.removeEventListener('resize', relayout)
    clearTimeout(peek)
    popup?.stop()
    session.clear()
  }
}
