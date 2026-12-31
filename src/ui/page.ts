import { getGlyph } from '../data/glyphs.ts'
import { colorPopup } from './color-popup.ts'
import { k, t } from '../i18n.ts'
import { enFontOf, FONTS, fontOf, jaFontOf } from '../fonts.ts'
import { attach, type Session } from '../ink/input.ts'
import { recolor, selectSlot } from '../ink/palette.ts'
import { drawStroke, PENS, penSize, penStyle, type Look, type PenKind } from '../ink/pens.ts'
import { createVerdicts, passedChars } from '../page/grade-page.ts'
import { createInk, placeInBoxes, touches, type Ink } from '../page/ink.ts'
import type { Mode } from '../page/layout.ts'
import type { Box } from '../page/lines.ts'
import { cellSize, CELL_SIZES, stepCell } from '../page/size.ts'
import { createSpeaker } from '../speech.ts'
import { deviceOf } from '../device.ts'
import { createTwoFingerTap, type TapEvent } from '../ink/tap.ts'
import { pdfName } from '../pdf.ts'
import { pageSummary } from '../page/summary.ts'
import { strictness, type createStore } from '../store.ts'
import { LABELS, type createRecorder, type Label } from '../testmode/records.ts'
import type { Stroke, XY } from '../types.ts'
import { button, h } from './dom.ts'
import { drawTemplate } from './guide.ts'
import { englishPaper, japanesePaper, koreanPaper, type Mark, type Size } from './paper.ts'
import { filterBar } from './filters.ts'
import { learnPopup, type Lesson } from './learn-popup.ts'
import { pdfPopup } from './pdf-popup.ts'
import { practicePdf } from './print-sheet.ts'
import { strokesPopup } from './strokes-popup.ts'
import { widthPopup } from './width-popup.ts'

const MODES: [Mode, string][] = [['trace', k('따라 쓰기')], ['copy', k('보고 쓰기')], ['blank', k('혼자 쓰기')]]
/** 지우개가 닿는 반경(CSS px) */
const ERASER = 10

export type PageOptions = {
  text: string
  lang: 'ko' | 'en' | 'ja'
  /** 글 아래에 덧붙일 말(영어·일본어 문구의 뜻) */
  note?: string
  /** 일본어 읽기. 글을 가렸을 때는 답이 되므로 보이지 않는다 */
  reading?: string
  /** 일본어 한자에 후리가나를 단 글. 원고지에서 따라 쓰되 채점하지 않는다 */
  ruby?: string
  /** 배우기 카드에 보여줄 것. 고른 문구에만 있다 */
  learn?: Lesson
  session: Session
  store: ReturnType<typeof createStore>
  /** 시험 모드에서 획을 모을 때만 */
  testing: { tester: string; recorder: ReturnType<typeof createRecorder>; label: () => Label; setLabel(label: Label): void } | null
  /** 문구를 연습할 때: 완료 표시와 다음 글. 직접 입력과 글자 연습에는 없다 */
  lesson: {
    done: boolean
    complete(): void
    reopen(): void
    next(): void
    /** 그 언어의 모든 글: 테마마다 몇 개인지 센다 */
    phrases: readonly { theme: string; audience: string }[]
    /** 지금 글이 고른 테마와 난이도에 맞는가 */
    fits(): boolean
    /** 난이도가 바뀌었다: 배경을 그 단계에 맞춘다 */
    restyle(): void
  } | null
  onExit(): void
}

/** 화면을 만들어 root에 붙이고, 떠날 때 부를 정리 함수를 돌려준다 */
export function pageScreen(root: HTMLElement, { text, lang, note, reading, ruby, learn, session, store, testing, lesson, onExit }: PageOptions): () => void {
  // 시험 모드는 본보기를 옆에 두고 쓰는 방식만 쓴다
  let mode: Mode = testing ? 'copy' : 'trace'
  const inks: Record<Mode, Ink> = { trace: createInk(), copy: createInk(), blank: createInk() }
  const verdicts: Record<Mode, ReturnType<typeof createVerdicts>> = { trace: createVerdicts(inks.trace), copy: createVerdicts(inks.copy), blank: createVerdicts(inks.blank) }
  // 시험 모드는 획 채점을 재므로 정자만 쓴다
  const makePaper = () => (lang === 'en' ? englishPaper(text, enFontOf(store.settings().fontEn))
    : lang === 'ja' ? japanesePaper(text, jaFontOf(store.settings().fontJa), ruby)
    : koreanPaper(text, testing ? FONTS[0] : fontOf(store.settings().font)))
  let paper = makePaper()
  let closed = false
  const device = deviceOf(store.settings().device)
  // 글 듣기. 음성 읽기가 없는 브라우저와 시험 모드에는 단추가 없다
  const speaker = testing ? null : createSpeaker<SpeechSynthesisUtterance>(window.speechSynthesis, window.SpeechSynthesisUtterance)
  let speaking = false
  // 획마다 쓸 때의 펜, 색, 굵기를 기억한다
  const looks = new WeakMap<Stroke, { pen: PenKind; color: string; width: number }>()
  const excluded = new Set<number>()
  let pages: Box[][] = [[]]
  let page = 0
  let cell = cellSize(store.settings())
  let size: Size = { width: 0, height: 0 }
  let scale = 1 // 칸 하나의 캔버스 px
  let eraser = false
  let results: Map<number, Mark> | null = null
  let summary: string[] = []
  // 이번에 채점하며 글의 모든 글자가 판정받았는가
  let completed = false
  let everDone = lesson?.done ?? false
  let selected: number | null = null
  let notice = ''
  let popup: { node: HTMLElement; stop(): void } | null = null
  let hidden = false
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
  // 연습하는 도중에 테마·난이도·글씨체·채점을 바꾼다. 시험 모드는 조건을 고정한다
  const filters = testing ? null : filterBar({
    lang, store,
    scope: lesson && {
      phrases: lesson.phrases,
      onChange(what) {
        if (what === 'audience') lesson.restyle()
        // 쓰던 글은 빼앗지 않는다. 아무것도 안 썼고 조건에 안 맞을 때만 바로 다음 글로 간다
        if (lesson.fits()) return
        if (!Object.values(inks).some(i => i.written().length)) return lesson.next()
        notice = t('쓰던 글은 그대로 두었어요. "다른 글"을 누르면 바꾼 조건으로 나와요.')
        // 엄격도를 직접 고르지 않았으면 난이도를 따라 바뀐다
        if (results) check()
        else renderMessage()
      },
    },
    onFont: changeFont,
    // 채점 결과를 보고 있으면 같은 글씨를 새 기준으로 다시 채점한다
    onStrict: () => (results ? check() : undefined),
  })

  const ink = () => inks[mode]
  const cells = () => pages[page] ?? []
  const writeCells = () => cells().filter(c => c.kind === 'write')
  /** 획이 남는 곳: 쓰는 칸과 후리가나 띠 */
  const inkCells = () => cells().filter(c => c.kind !== 'model')
  /** 칸 = 100 기준 굵기 1이 화면에서 몇 CSS px인지 */
  const NIB = 1.4
  const lookOf = (color: string, width: number): Look => ({ color, nib: NIB * width * window.devicePixelRatio })

  /** 상자의 글자 원점으로 옮겨 그린다 */
  function at(box: Box, draw: () => void, ctx: CanvasRenderingContext2D) {
    ctx.save()
    ctx.translate(((box.x + box.pad) * scale) / 100, (box.y * scale) / 100)
    draw()
    ctx.restore()
  }

  function paintGuide() {
    const k = scale / 100
    guideCtx.clearRect(0, 0, guide.width, guide.height)
    paper.background(guideCtx, cells(), size, k)
    for (const c of cells()) {
      if (!c.char) continue
      if (c.kind === 'model') at(c, () => paper.text(guideCtx, c, k, 1), guideCtx)
      else if (mode === 'trace') at(c, () => paper.text(guideCtx, c, k, paper.traceAlpha), guideCtx)
    }
  }

  function drawCellStroke(c: Box, s: Stroke) {
    const look = looks.get(s)!
    at(c, () => drawStroke(inkCtx, s, look.pen, scale / 100, 0, { ...lookOf(look.color, look.width), done: true }), inkCtx)
  }

  function paintInk() {
    inkCtx.clearRect(0, 0, inkLayer.width, inkLayer.height)
    for (const c of inkCells()) for (const s of ink().of(c.key)) drawCellStroke(c, s)
  }

  function paintMarks() {
    marksCtx.clearRect(0, 0, marks.width, marks.height)
    if (!results) return
    for (const c of writeCells()) {
      const result = results.get(c.key)
      if (!result) continue
      at(c, () => {
        const k = scale / 100
        const area = [-c.pad * k, 0, c.w * k, c.h * k] as const
        const out = testing && excluded.has(c.key)
        if (!result.passed && !out) {
          marksCtx.fillStyle = 'rgba(198, 40, 40, 0.10)'
          marksCtx.fillRect(...area)
        }
        if (selected === c.key) {
          if (result.layout) drawTemplate(marksCtx, result.layout, scale, 0.45, '#2e7d32')
          else paper.text(marksCtx, c, k, 0.45, '#2e7d32')
          marksCtx.strokeStyle = '#1a2a6c'
          marksCtx.lineWidth = scale / 20
          marksCtx.strokeRect(...area)
        }
        // 색만으로 나타내지 않고 모양을 함께 쓴다
        marksCtx.fillStyle = out ? '#777777' : result.passed ? '#2e7d32' : '#c62828'
        marksCtx.font = `bold ${scale * 0.26}px sans-serif`
        marksCtx.textAlign = 'right'
        marksCtx.textBaseline = 'top'
        marksCtx.fillText(out ? '−' : result.passed ? '○' : '✕', (c.w - c.pad - 3) * k, 3 * k)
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
    const hits = inkCells().flatMap(c => {
      const local = from.map(([x, y]) => [x - c.x - c.pad, y - c.y] as XY)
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
      notice = eraser ? t('지우개로 바꿨어요. 버튼을 한 번 더 누르면 펜이에요.') : t('펜으로 바꿨어요.')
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
      if (!cells().length) continue // 글꼴을 받기 전
      const placed = placeInBoxes(s, cells())
      const target = placed.box
      if (target.kind === 'model') continue // 본보기 칸에 쓴 것은 버린다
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
    const unit = cell / 100
    const next = paper.size(width / unit, (window.innerHeight - top - 12) / unit)
    const nextScale = cell * window.devicePixelRatio
    if (next.width === size.width && next.height === size.height && nextScale === scale) return
    ;[size, scale] = [next, nextScale]
    sheet.style.width = `${size.width * unit}px`
    sheet.style.height = `${size.height * unit}px`
    for (const layer of layers) {
      layer.width = Math.round((size.width * scale) / 100)
      layer.height = Math.round((size.height * scale) / 100)
    }
    drawing = null
    build()
  }

  /** 지금 방식과 종이 크기로 쪽을 다시 나눠 그린다 */
  function build() {
    pages = paper.pages(size, mode, ink().written())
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

  /** 글꼴을 받아야 하면 받은 뒤 다시 그린다. 그사이 글씨체를 또 바꾸면 앞의 것은 버린다 */
  function loadPaper() {
    const mine = paper
    if (!mine.load) return
    notice = t('글꼴을 불러오는 중이에요.')
    renderMessage()
    mine.load().then(() => {
      if (closed || paper !== mine) return
      notice = ''
      build()
    }, () => {
      if (closed || paper !== mine) return
      notice = t('글꼴을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.')
      renderMessage()
    })
  }

  /** 쓰던 글씨는 글자마다 그대로 두고 본보기의 글씨체만 바꾼다 */
  function changeFont() {
    close()
    notice = ''
    paper = makePaper()
    build()
    loadPaper()
  }

  function setMode(next: Mode) {
    close()
    notice = ''
    mode = next
    page = 0
    hidden = false
    build()
  }

  function setCell(step: -1 | 1) {
    cell = stepCell(cell, step)
    store.saveSettings({ ...store.settings(), cell })
    relayout()
  }

  const listen = speaker && button(t('듣기'), () => {
    if (speaking) {
      speaker.stop()
      return setSpeaking(false)
    }
    notice = ''
    renderMessage()
    setSpeaking(true)
    speaker.speak(text, lang, result => {
      setSpeaking(false)
      if (result === 'end') return
      notice = result === 'no-voice' ? t('이 기기에는 이 언어를 읽어 주는 음성이 없어요.') : t('소리를 내지 못했어요. 기기의 음성 설정을 확인해 주세요.')
      renderMessage()
    })
  })
  function setSpeaking(on: boolean) {
    speaking = on
    listen!.textContent = on ? t('멈추기') : t('듣기')
  }

  function openPopup() {
    popup = strokesPopup(text, lang, closePopup)
    root.append(popup.node)
  }
  function closePopup() {
    popup?.node.remove()
    popup = null
  }
  function openLearn() {
    popup = learnPopup(text, learn!, closePopup)
    root.append(popup.node)
  }

  function openPdf() {
    if (!paper.ready()) {
      notice = t('글꼴을 아직 불러오지 못했어요.')
      renderMessage()
      return
    }
    const written = ink()
    popup = pdfPopup({
      name: pdfName(text),
      device,
      written: written.written().length > 0,
      make: withInk => practicePdf(paper, mode, cell, NIB, withInk ? { ink: written, size, pages, look: s => looks.get(s)! } : null),
      onClose: closePopup,
    })
    root.append(popup.node)
  }

  function openWidth() {
    const { width, pen, color } = store.settings()
    popup = widthPopup({
      width, pen, color, nib: NIB, onClose: closePopup,
      onChange: next => {
        eraser = false
        store.saveSettings({ ...store.settings(), width: next })
        render()
      },
    })
    root.append(popup.node)
  }

  function openColors() {
    popup = colorPopup(store.settings().color, color => {
      eraser = false
      store.saveSettings(recolor(store.settings(), color))
      render()
    }, closePopup)
    root.append(popup.node)
  }

  function check() {
    if (!paper.ready()) {
      notice = t('글꼴을 아직 불러오지 못했어요.')
      renderMessage()
      return
    }
    const compared = paper.judges(mode)
    const graded: Map<number, Mark> = compared ? paper.judge(cells(), ink(), strictness(store.settings())) : new Map()
    if (compared ? !graded.size : !writeCells().some(c => ink().of(c.key).length)) {
      notice = t('글자를 써 주세요.')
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
    if (lesson && paper.unjudged(verdicts[mode].keys()) === 0) {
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
        char: c.char, level: strictness(store.settings()), tester: testing!.tester,
        label: testing!.label(), strokes: ink().of(c.key), at: new Date().toISOString(),
      }) && stored
      saved++
    }
    show(() => ink().clear(writeCells().map(c => c.key)))
    notice = stored ? t('{n}칸을 저장했어요 (모두 {total}개)', { n: saved, total: testing!.recorder.all().length }) : t('저장 공간이 가득 찼어요. 목록에서 파일로 저장해 주세요.')
    renderMessage()
  }

  /** 판정과 상관없이 완료 표시를 직접 달거나 뗀다 */
  function toggleDone() {
    if (everDone) {
      lesson!.reopen()
      completed = everDone = false
    } else {
      lesson!.complete()
      everDone = true
    }
    render()
  }

  function renderSource() {
    const value = paper.shown(pages, page)
    const covered = mode === 'blank' && hidden && !results
    source.replaceChildren(
      covered ? h('span', {}, t('글을 가렸어요. "글 보기"를 누르면 다시 보여요.')) : h('span', { lang }, value),
      ...(reading && !covered ? [h('small', {}, reading)] : []),
      ...(note ? [h('small', { lang: 'ko' }, note)] : []))
    source.classList.toggle('done', everDone)
    // 읽기가 있으면 한 줄이 더 든다. 가려도 높이는 그대로라 종이가 움직이지 않는다
    source.classList.toggle('tall', !!reading)
  }

  function renderMessage() {
    const lines: (Node | string)[] = []
    if (notice) lines.push(h('p', {}, notice))
    if (results) {
      const result = selected === null ? undefined : results.get(selected)
      if (result) {
        const target = writeCells().find(c => c.key === selected)!
        lines.push(
          h('strong', { className: result.passed ? 'pass' : 'fail' }, `'${target.char}' ${result.passed ? t('✓ 잘 썼어요') : t('✕ 다시 해 봐요')}`),
          ...result.feedback.map(i => h('p', {}, i.message)))
        if (testing) {
          const out = excluded.has(target.key)
          lines.push(button(out ? t('이 칸 넣기') : t('이 칸 빼기'), () => {
            excluded[out ? 'delete' : 'add'](target.key)
            paintMarks()
            renderMessage()
          }))
        }
      } else {
        const passed = [...results.values()].filter(r => r.passed).length
        const left = lesson ? paper.unjudged(verdicts[mode].keys()) : 0
        if (completed) lines.push(h('strong', { className: 'pass' }, t('✓ 완료! 다시 연습하거나 다음 글로 넘어가세요.')))
        lines.push(
          h('p', {}, !results.size ? paper.noJudge
            : paper.unit === 'cell' ? t('{n}칸 중 {passed}칸을 잘 썼어요. 칸을 누르면 고칠 점이 보여요.', { n: results.size, passed })
            : t('{n}낱말 중 {passed}낱말을 잘 썼어요. 낱말을 누르면 고칠 점이 보여요.', { n: results.size, passed })),
          ...(left > 0 && results.size && !everDone
            ? [h('p', {}, `${paper.left(left)} ${pages.length > 1 ? t('쪽마다 다 쓰고 "다 썼어요"를 누르면 ✓ 완료 표시가 돼요.') : t('다 쓰고 "다 썼어요"를 누르면 ✓ 완료 표시가 돼요.')}`)]
            : []),
          ...summary.map(s => h('p', {}, s)))
      }
    }
    message.replaceChildren(...lines)
  }

  function render() {
    const settings = store.settings()
    live.classList.toggle('closed', !!results)
    modes.replaceChildren(...(testing ? [] : MODES.map(([id, label]) => button(t(label), () => setMode(id), id === mode ? 'on' : ''))))

    if (results) {
      const failed = writeCells().filter(c => results!.get(c.key)?.passed === false)
      tools.replaceChildren(
        ...(testing
          ? [button(t('저장'), save, 'main'), button(t('버리기'), () => show(() => ink().clear(writeCells().map(c => c.key))))]
          : [
              ...(completed
                ? [
                    button(t('다음 글'), () => lesson!.next(), 'main'),
                    button(t('다시 연습'), () => show(() => {
                      ink().clear(ink().written())
                      page = 0
                      build()
                    })),
                  ]
                : []),
              button(t('이어서 쓰기'), () => show(() => {}), completed ? '' : 'main'),
              ...(failed.length ? [button(t('틀린 칸 다시 쓰기'), () => show(() => ink().clear(failed.map(c => c.key))))] : []),
            ]))
    } else {
      const pen = (value: PenKind, label: string) =>
        button(label, () => {
          eraser = false
          store.saveSettings({ ...store.settings(), pen: value })
          render()
        }, !eraser && settings.pen === value ? 'on' : '')
      // 색 칸 다섯 개. 고른 칸을 한 번 더 누르면 그 칸의 색을 스펙트럼에서 바꾼다
      const color = (value: string, i: number) => {
        const chosen = !eraser && settings.slot === i
        const swatch = button('', () => {
          if (chosen) return openColors()
          eraser = false
          store.saveSettings(selectSlot(store.settings(), i))
          render()
        }, `color ${chosen ? 'on' : ''}`)
        swatch.style.background = value
        swatch.setAttribute('aria-label', t('{n}번 색 {value}', { n: i + 1, value }))
        swatch.setAttribute('aria-pressed', String(chosen))
        return swatch
      }
      const size = (label: string, step: -1 | 1) => {
        const control = button(label, () => setCell(step))
        control.disabled = cell === CELL_SIZES[step < 0 ? 0 : CELL_SIZES.length - 1]
        return control
      }
      // 지금 펜·색·굵기로 찍히는 점과 굵기 숫자. 누르면 미리 보면서 바꾼다
      const dot = h('i')
      const nib = button('', openWidth, 'nib')
      nib.append(h('span', {}, dot), t('굵기 {n}', { n: penSize(settings.width) }))
      const style = penStyle(settings.pen, 0.5, 0, settings.color)
      dot.style.width = dot.style.height = `${style.width * NIB * settings.width}px`
      dot.style.background = style.color
      tools.replaceChildren(
        ...(testing
          ? [h('div', { className: 'group' }, ...(Object.keys(LABELS) as Label[]).map(l =>
              button(t(LABELS[l]), () => (testing.setLabel(l), render()), testing.label() === l ? 'on' : '')))]
          : []),
        h('div', { className: 'group' }, ...PENS.map(({ id, name }) => pen(id, t(name))),
          button(t('지우개'), () => ((eraser = !eraser), render()), eraser ? 'on' : '')),
        h('div', { className: 'group' }, ...settings.colors.map(color), button(t('색 바꾸기'), () => ((eraser = false), openColors(), render()))),
        h('div', { className: 'group' }, nib,
          button(t('되돌리기'), () => (ink().undo(), paintInk())),
          button(t('지우기'), () => (ink().clear(inkCells().map(c => c.key)), paintInk()))),
        h('div', { className: 'group' }, size(t('칸 작게'), -1), size(t('칸 크게'), 1)),
        h('div', { className: 'group' },
          // 혼자 쓰기에서는 본보기를 보여주지 않는다
          mode === 'blank' ? button(hidden ? t('글 보기') : t('글 가리기'), () => ((hidden = !hidden), render())) : button(t('획순 보기'), openPopup),
          button(t('다 썼어요'), check, 'main')))
    }

    pager.replaceChildren()
    if (pages.length > 1) {
      const turn = (label: string, to: number) => {
        const control = button(label, () => {
          show(() => (page = to))
        })
        control.disabled = to < 0 || to >= pages.length
        return control
      }
      pager.append(turn('◀', page - 1), h('span', {}, t('{n} / {total}쪽', { n: page + 1, total: pages.length })), turn('▶', page + 1))
    }
    if (!testing) pager.append(button(t('PDF 받기'), openPdf))
    if (listen) pager.append(listen)
    if (learn) pager.append(button(t('배우기'), openLearn))
    if (lesson) pager.append(button(everDone ? t('완료 해제') : t('완료 표시'), toggleDone), button(t('다른 글'), lesson.next))
    renderSource()
    renderMessage()
  }

  root.replaceChildren(
    h('header', {}, button(t('← 목록'), onExit), modes, pager),
    h('div', { className: 'topline' }, filters?.node ?? null, source),
    h('main', { className: `practice ${store.settings().leftHanded ? 'left' : ''}` }, h('aside', {}, tools, message), wrap),
  )
  const detach = attach(live, session, onInput, () => cell)
  // 사파리의 손글씨 입력(스크리블)이 빠르게 이어 쓴 획을 가로채지 않게 한다
  sheet.addEventListener('touchmove', e => e.preventDefault(), { passive: false })
  if (device === 'ipad') {
    // 애플펜슬에는 지우는 버튼이 없어, 두 손가락으로 톡 치면 되돌린다
    const tap = createTwoFingerTap(() => {
      if (results) return
      ink().undo()
      paintInk()
      notice = t('두 손가락 치기로 되돌렸어요.')
      renderMessage()
    })
    const tapEvent = (e: PointerEvent): TapEvent => ({ id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, t: e.timeStamp })
    sheet.addEventListener('pointerdown', e => tap.down(tapEvent(e)))
    sheet.addEventListener('pointermove', e => tap.move(tapEvent(e)))
    sheet.addEventListener('pointerup', e => tap.up(tapEvent(e)))
    sheet.addEventListener('pointercancel', e => tap.cancel(tapEvent(e)))
  }
  sheet.onclick = e => {
    if (!results) return
    const rect = sheet.getBoundingClientRect()
    const x = ((e.clientX - rect.left) * 100) / cell
    const y = ((e.clientY - rect.top) * 100) / cell
    const target = writeCells().find(c => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h)
    selected = target && results.has(target.key) ? target.key : null
    paintMarks()
    renderMessage()
  }
  const observer = new ResizeObserver(relayout)
  observer.observe(wrap)
  window.addEventListener('resize', relayout)
  session.clear()
  render()
  relayout()
  loadPaper()
  // 자모·글자 하나를 고르면 획순부터 보여준다
  if (!testing && [...text].length === 1) openPopup()

  return () => {
    closed = true
    detach()
    observer.disconnect()
    window.removeEventListener('resize', relayout)
    filters?.stop()
    popup?.stop()
    speaker?.stop()
    session.clear()
  }
}
