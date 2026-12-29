import { GLYPH_CHARS, getGlyph, type Layout } from '../data/glyphs.ts'
import { grade, type GradeResult } from '../grade/grade.ts'
import { attach, createSession } from '../ink/input.ts'
import { drawStroke, type PenKind } from '../ink/pens.ts'
import { advance, type Stage } from '../practice/stages.ts'
import { createStore } from '../store.ts'
import { testPanel } from '../testmode/panel.ts'
import { createRecorder, LABELS, type Label } from '../testmode/records.ts'
import type { Level, Stroke } from '../types.ts'
import { animate, drawGrid, drawTemplate } from './guide.ts'

type Child = Node | string | null

function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]) {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children.filter(c => c !== null))
  return node
}

const button = (label: string, onclick: () => void, className = '') => h('button', { type: 'button', onclick, className }, label)

const STAGE_NAMES: [Stage, string][] = [['watch', '획순 보기'], ['trace', '따라 쓰기'], ['copy', '보고 쓰기'], ['blank', '혼자 쓰기']]

function safeStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function startApp(root: HTMLElement) {
  const store = createStore(safeStorage())
  // 세션은 하나만 만든다: 펜을 쓰는 사람이라는 사실이 글자를 바꿔도 유지된다
  const session = createSession()
  let leave = () => {}
  // 주소에 ?test=1이 있으면 획을 모으는 시험 모드
  const testing = new URLSearchParams(location.search).has('test')
  const recorder = createRecorder(testing ? safeStorage() : null)
  let tester = ''
  let label: Label = 'good'

  function show(...nodes: Node[]) {
    leave()
    leave = () => {}
    root.replaceChildren(...nodes)
  }

  function settingsBar(): HTMLElement {
    const settings = store.settings()
    const level = (value: Level, label: string) =>
      button(label, () => (store.saveSettings({ ...store.settings(), level: value }), list()), settings.level === value ? 'on' : '')
    const hand = (value: boolean, label: string) =>
      button(label, () => (store.saveSettings({ ...store.settings(), leftHanded: value }), list()), settings.leftHanded === value ? 'on' : '')
    return h('div', { className: 'settings' },
      h('div', { className: 'group' }, level('child', '어린이'), level('general', '일반')),
      h('div', { className: 'group' }, hand(false, '오른손잡이'), hand(true, '왼손잡이')))
  }

  function list() {
    const mastered = new Set(store.mastered())
    show(
      h('header', {}, h('h1', {}, '손글씨 연습'), settingsBar()),
      ...(testing ? [testPanel(recorder, tester, name => (tester = name), list)] : []),
      h('p', {}, '연습할 글자를 고르세요. ★는 혼자 쓰기까지 통과한 글자예요.'),
      h('div', { className: 'chars' },
        ...GLYPH_CHARS.map(c => button(mastered.has(c) ? `${c} ★` : c, () => open(c)))),
    )
  }

  function open(char: string) {
    if (testing && !tester) {
      window.alert('시험자 별명을 먼저 적어 주세요.')
      return
    }
    practice(char)
  }

  function practice(char: string) {
    const glyph = getGlyph(char)
    const settings = store.settings()
    // 시험 모드는 본보기를 옆에 두고 쓰는 단계에 머문다
    let stage: Stage = testing ? 'copy' : 'watch'
    // 획이 하나인 글자는 획순을 틀릴 수 없다
    const labels = (Object.keys(LABELS) as Label[]).filter(l => l !== 'order' || glyph.layouts[0].strokes.length > 1)
    if (!labels.includes(label)) label = 'good'
    let result: GradeResult | null = null
    let animation: ReturnType<typeof animate> | null = null
    let hideName = 0

    const layers = [h('canvas'), h('canvas'), h('canvas', { className: 'live' })]
    const [guide, ink, live] = layers
    const [guideCtx, inkCtx, liveCtx] = layers.map(c => c.getContext('2d')!)
    const board = h('div', { className: 'board' }, ...layers)
    const model = h('canvas', { className: 'model' })
    const name = h('div', { className: 'name' })
    const stages = h('ol', { className: 'stages' })
    const tools = h('div', { className: 'tools' })
    const message = h('div', { className: 'message' })
    message.setAttribute('aria-live', 'polite')

    // 지금까지 ink 층에 그린 획, live 층에 그리는 중인 획
    let inked: Stroke[] = []
    let drawing: Stroke | null = null
    let drawn = 0
    let frame = 0

    function paintInk(force = false) {
      const scale = ink.width / 100
      const strokes = session.strokes()
      if (force || strokes.length !== inked.length || strokes.some((s, i) => s !== inked[i])) {
        inkCtx.clearRect(0, 0, ink.width, ink.height)
        for (const s of strokes) drawStroke(inkCtx, s, currentPen(), scale)
        inked = strokes
      }
      const current = session.current()
      if (force || current !== drawing) {
        liveCtx.clearRect(0, 0, live.width, live.height)
        drawing = current
        drawn = 0
      }
      if (current) {
        drawStroke(liveCtx, current, currentPen(), scale, drawn)
        drawn = current.length
      }
    }
    const currentPen = (): PenKind => store.settings().pen
    const schedule = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0
        paintInk()
      })
    }

    function stopAnimation() {
      animation?.stop()
      animation = null
    }

    function paintGuide() {
      stopAnimation()
      drawGrid(guideCtx, guide.width)
      if (result) drawTemplate(guideCtx, result.layout, guide.width, 0.45, '#2e7d32')
      else if (stage === 'trace') drawTemplate(guideCtx, glyph.layouts[0], guide.width, 0.2)
    }

    function playOrder() {
      stopAnimation()
      const mine = animate(guideCtx, glyph.layouts[0], guide.width)
      animation = mine
      void mine.done.then(() => {
        // 따라 쓰기 중에 다시 본 경우에는 흐린 본보기로 돌아간다
        if (animation === mine && stage !== 'watch') paintGuide()
      })
    }

    function resize() {
      const side = Math.round(board.clientWidth * window.devicePixelRatio)
      if (!side) return
      for (const layer of layers) layer.width = layer.height = side
      model.width = model.height = Math.round(model.clientWidth * window.devicePixelRatio) || 1
      paintModel()
      paintGuide()
      if (stage === 'watch') playOrder()
      paintInk(true)
    }

    function paintModel() {
      drawGrid(model.getContext('2d')!, model.width)
      drawTemplate(model.getContext('2d')!, glyph.layouts[0] as Layout, model.width, 1)
    }

    function render() {
      stages.replaceChildren(...STAGE_NAMES.map(([id, label]) => h('li', { className: id === stage ? 'on' : '' }, label)))
      model.style.visibility = stage === 'copy' && !result ? 'visible' : 'hidden'
      live.classList.toggle('closed', stage === 'watch' || !!result)

      clearTimeout(hideName)
      name.textContent = stage === 'blank' ? char : stage === 'copy' ? '' : `'${char}'`
      if (stage === 'blank' && !result) hideName = window.setTimeout(() => (name.textContent = '?'), 2000)

      const pen = (value: PenKind, label: string) =>
        button(label, () => {
          store.saveSettings({ ...store.settings(), pen: value })
          paintInk(true)
          render()
        }, currentPen() === value ? 'on' : '')

      if (testing) {
        const next = GLYPH_CHARS[(GLYPH_CHARS.indexOf(char) + 1) % GLYPH_CHARS.length]
        tools.replaceChildren(
          h('div', { className: 'group' }, ...labels.map(l => {
            const choice = button(LABELS[l], () => ((label = l), render()), label === l ? 'on' : '')
            // 채점한 뒤에는 방식을 바꿀 수 없다
            choice.disabled = !!result
            return choice
          })),
          ...(result
            ? [button('저장', save, 'main'), button('버리기', () => go('copy'))]
            : [
                button('지우기', () => (session.clear(), paintInk())),
                button('다 썼어요', check, 'main'),
                button(`다음 글자 (${next})`, () => practice(next)),
              ]),
        )
      } else if (stage === 'done') {
        const next = GLYPH_CHARS[(GLYPH_CHARS.indexOf(char) + 1) % GLYPH_CHARS.length]
        tools.replaceChildren(button(`다음 글자 (${next})`, () => practice(next), 'main'))
      } else if (stage === 'watch') {
        tools.replaceChildren(button('다시 보기', playOrder), button('따라 쓰기', () => go('trace'), 'main'))
      } else if (result) {
        tools.replaceChildren(result.passed
          ? button('다음 단계', () => go(advance(stage, true)), 'main')
          : button('다시 쓰기', () => go(stage), 'main'))
      } else {
        tools.replaceChildren(
          h('div', { className: 'group' }, pen('pencil', '연필'), pen('ballpoint', '볼펜')),
          button('되돌리기', () => (session.undo(), paintInk())),
          button('지우기', () => (session.clear(), paintInk())),
          // 혼자 쓰기에서는 본보기를 보여주지 않는다
          ...(stage === 'blank' ? [] : [button('획순 보기', playOrder)]),
          button('다 썼어요', check, 'main'),
        )
      }
    }

    function say(title: string, lines: string[] = [], kind = '') {
      message.className = `message ${kind}`
      message.replaceChildren(h('strong', {}, title), ...lines.map(line => h('p', {}, line)))
    }

    function go(next: Stage) {
      stage = next
      result = null
      session.clear()
      say('')
      if (stage === 'done') say(`★ '${char}' 혼자 쓰기까지 통과했어요!`, [], 'pass')
      paintGuide()
      paintInk(true)
      render()
      if (stage === 'watch') playOrder()
    }

    function save() {
      const stored = recorder.add({ char, level: store.settings().level, tester, label, strokes: session.strokes(), at: new Date().toISOString() })
      go('copy')
      say(stored ? `저장했어요 (${recorder.all().length}개)` : '저장 공간이 가득 찼어요. 목록에서 파일로 저장해 주세요.')
    }

    function check() {
      stopAnimation()
      const graded = grade(session.strokes(), glyph, store.settings().level)
      if (graded.issues.some(i => i.code === 'empty')) {
        paintGuide()
        say(graded.feedback[0].message)
        return
      }
      result = graded
      if (graded.passed && stage === 'blank' && !testing) store.markMastered(char)
      say(graded.passed ? '✓ 잘 썼어요' : '✕ 다시 해 봐요', graded.feedback.map(i => i.message), graded.passed ? 'pass' : 'fail')
      paintGuide()
      render()
    }

    show(
      h('header', {}, button('← 목록', list), stages),
      h('main', { className: `practice ${settings.leftHanded ? 'left' : ''}` },
        h('aside', {}, name, model, message, tools),
        board),
    )
    const detach = attach(live, session, () => {
      // 쓰기 시작하면 다시 보던 획순은 멈춘다
      if (animation && session.current()) paintGuide()
      schedule()
    })
    const observer = new ResizeObserver(resize)
    observer.observe(board)
    session.clear()
    render()
    leave = () => {
      detach()
      observer.disconnect()
      stopAnimation()
      cancelAnimationFrame(frame)
      clearTimeout(hideName)
      session.clear()
    }
  }

  list()
}
