import { PHRASES, type PhraseLevel } from '../data/phrases.ts'
import { GLYPH_CHARS } from '../data/glyphs.ts'
import { createSession } from '../ink/input.ts'
import { phrase, syllables } from '../practice/input-text.ts'
import { createStore } from '../store.ts'
import { testPanel } from '../testmode/panel.ts'
import { createRecorder, type Label } from '../testmode/records.ts'
import type { Level } from '../types.ts'
import { button, h } from './dom.ts'
import { pageScreen } from './page.ts'

const LENGTHS: [PhraseLevel, string][] = [['word', '낱말'], ['sentence', '문장'], ['passage', '짧은 글']]

function safeStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function startApp(root: HTMLElement) {
  const store = createStore(safeStorage())
  // 세션은 하나만 만든다: 펜을 쓰는 사람이라는 사실이 화면을 바꿔도 유지된다
  const session = createSession()
  let leave = () => {}
  // 주소에 ?test=1이 있으면 획을 모으는 시험 모드
  const testing = new URLSearchParams(location.search).has('test')
  const recorder = createRecorder(testing ? safeStorage() : null)
  let tester = ''
  let label: Label = 'good'
  // 직접 입력한 말은 저장하지 않고 이 화면에만 남긴다
  let typed = ''

  function settingsBar(): HTMLElement {
    const settings = store.settings()
    const level = (value: Level, label: string) =>
      // 수준을 바꾸면 칸 크기도 그 수준의 기본값으로 돌아간다
      button(label, () => (store.saveSettings({ ...store.settings(), level: value, cell: null }), list()), settings.level === value ? 'on' : '')
    const hand = (value: boolean, label: string) =>
      button(label, () => (store.saveSettings({ ...store.settings(), leftHanded: value }), list()), settings.leftHanded === value ? 'on' : '')
    return h('div', { className: 'settings' },
      h('div', { className: 'group' }, level('child', '아동'), level('teen', '청소년'), level('general', '성인')),
      h('div', { className: 'group' }, hand(false, '오른손잡이'), hand(true, '왼손잡이')))
  }

  function list() {
    leave()
    leave = () => {}
    const mastered = new Set(store.mastered())
    const star = (text: string) => syllables(text).every(c => mastered.has(c)) ? ' ★' : ''
    root.replaceChildren(
      h('header', {}, h('h1', {}, '손글씨 연습'), settingsBar()),
      ...(testing ? [testPanel(recorder, tester, name => (tester = name), list)] : []),
      h('p', {}, '쓸 글을 고르면 원고지 한 페이지가 열려요. ★는 혼자 쓰기까지 통과했다는 뜻이에요.'),
      ...LENGTHS.flatMap(([length, title]) => [
        h('h2', {}, title),
        h('div', { className: `phrases ${length}` },
          ...PHRASES.filter(p => p.level === length).map(p =>
            h('button', { type: 'button', onclick: () => open(p.text) },
              h('small', {}, p.theme), h('span', {}, p.text + star(p.text))))),
      ]),
      h('h2', {}, '직접 입력'),
      textForm(),
      h('h2', {}, '자모와 글자'),
      h('div', { className: 'chars' },
        ...GLYPH_CHARS.map(c => button(mastered.has(c) ? `${c} ★` : c, () => open(c)))),
    )
  }

  function textForm(): HTMLElement {
    // autocomplete 타입이 너무 커서 h()의 속성으로 넘기지 않는다
    const input = document.createElement('textarea')
    input.rows = 2
    input.maxLength = 200
    input.value = typed
    input.placeholder = '쓰고 싶은 글 (200자까지)'
    input.setAttribute('aria-label', '연습할 글')
    input.oninput = () => (typed = input.value)
    const error = h('p', { className: 'error' })
    error.setAttribute('role', 'alert')
    return h('form', {
      className: 'text',
      onsubmit: (e: SubmitEvent) => {
        e.preventDefault()
        if (syllables(input.value).length) open(phrase(input.value))
        else error.textContent = '한글 글자를 적어 주세요.'
      },
    }, input, h('button', { type: 'submit' }, '연습하기'), error)
  }

  function open(text: string) {
    if (testing && !tester) {
      window.alert('시험자 별명을 먼저 적어 주세요.')
      return
    }
    leave()
    window.scrollTo(0, 0)
    leave = pageScreen(root, {
      text,
      session,
      store,
      testing: testing ? { tester, recorder, label: () => label, setLabel: next => (label = next) } : null,
      onExit: list,
    })
  }

  list()
}
