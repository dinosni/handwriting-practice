import { createAdBox } from '../ads.ts'
import { ENGLISH, JAPANESE, PHRASES, type Phrase, type PhraseLevel } from '../data/phrases.ts'
import { GLYPH_CHARS } from '../data/glyphs.ts'
import { createSession } from '../ink/input.ts'
import { DEVICES, deviceOf } from '../device.ts'
import { isJapanese } from '../page/chars.ts'
import { k, setUiLang, t, type UiLang } from '../i18n.ts'
import { ALPHABET } from '../practice/alphabet.ts'
import { LIMIT, phrase, syllables } from '../practice/input-text.ts'
import { pickNext, sample } from '../practice/pick.ts'
import { CATEGORIES, inCategories, type Category } from '../practice/themes.ts'
import { createStore, strictness, KEPT } from '../store.ts'
import { testPanel } from '../testmode/panel.ts'
import { createRecorder, type Label } from '../testmode/records.ts'
import { AUDIENCES, STRICTNESS } from '../audience.ts'
import { INFO_PAGES } from '../site.ts'
import { button, h } from './dom.ts'
import { fontButtons, fontChoices } from './filters.ts'
import { pageScreen } from './page.ts'
import { penCheckScreen } from './pen-check.ts'

/** 五十音 표의 줄 */
const KANA = [
  [k('히라가나'), ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'やゆよ', 'らりるれろ', 'わをん']],
  [k('가타카나'), ['アイウエオ', 'カキクケコ', 'サシスセソ', 'タチツテト', 'ナニヌネノ', 'ハヒフヘホ', 'マミムメモ', 'ヤユヨ', 'ラリルレロ', 'ワヲン']],
] as const

const LENGTHS: [PhraseLevel, string][] = [['word', k('낱말')], ['sentence', k('문장')], ['passage', k('짧은 글')]]

const UI_LANGS: [UiLang, string][] = [['ko', '한국어'], ['en', 'English'], ['ja', '日本語']]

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
  // 광고는 목록 화면에만 둔다
  const ads = createAdBox()
  let leave = () => {}
  // 주소에 ?test=1이 있으면 획을 모으는 시험 모드
  const testing = new URLSearchParams(location.search).has('test')
  const recorder = createRecorder(testing ? safeStorage() : null)
  let tester = ''
  let label: Label = 'good'
  // 입력 칸에 쓰던 말은 이 화면에만 남긴다. '넣어 두기'를 누른 글만 저장한다
  const typed = { ko: '', en: '', ja: '' }
  // 시험 모드는 한글 획 채점만 잰다
  const lang = () => (testing ? 'ko' : store.settings().lang)
  const every = () => ({ ko: PHRASES, en: ENGLISH, ja: JAPANESE })[lang()]
  /** 고른 난이도와 테마의 글 */
  const phrases = () => inCategories(every().filter(p => p.audience === store.settings().audience), store.settings().themes)
  // 요즘 연습한 글. 무작위로 고를 때 되풀이되지 않게 한다
  const recent: string[] = []
  /** 배경을 단계에 맞춘다: 어릴수록 귀엽게, 나이가 들수록 차분하게 */
  const dress = () => (document.body.dataset.audience = store.settings().audience)
  // 글 직접 고르기를 펼쳐 두었는가, 목록에 한 번 보여줄 말
  let browsing = false
  const openLengths = new Set<PhraseLevel>()
  let notice = ''

  function settingsBar(): HTMLElement {
    const settings = store.settings()
    // 단계를 바꾸면 칸 크기도 그 단계의 기본값으로 돌아간다. 직접 고른 채점 엄격도는 남는다
    const audiences = AUDIENCES.map(a =>
      button(t(a.name), () => (store.saveSettings({ ...store.settings(), audience: a.id, cell: null }), list()), settings.audience === a.id ? 'on' : ''))
    const strict = STRICTNESS.map(s =>
      button(t(s.name), () => (store.saveSettings({ ...store.settings(), strict: s.id }), list()), strictness(settings) === s.id ? 'on' : ''))
    const hand = (value: boolean, label: string) =>
      button(label, () => (store.saveSettings({ ...store.settings(), leftHanded: value }), list()), settings.leftHanded === value ? 'on' : '')
    const language = (value: 'ko' | 'en' | 'ja', label: string) =>
      button(label, () => (store.saveSettings({ ...store.settings(), lang: value }), list()), settings.lang === value ? 'on' : '')
    return h('div', { className: 'settings' },
      ...(testing ? [] : [
        // 화면 언어를 모르는 사람도 찾을 수 있게 지구 그림을 붙인다
        h('div', { className: 'group' }, h('span', { className: 'label', title: t('메뉴 언어') }, '🌐'),
          ...UI_LANGS.map(([value, label]) =>
            h('button', { type: 'button', lang: value, className: settings.ui === value ? 'on' : '', onclick: () => (store.saveSettings({ ...store.settings(), ui: value }), list()) }, label))),
        h('div', { className: 'group' }, h('span', { className: 'label' }, t('연습할 글')), language('ko', '한글'), language('en', 'English'), language('ja', '日本語')),
      ]),
      h('div', { className: 'group' }, h('span', { className: 'label' }, t('난이도')), ...audiences),
      h('div', { className: 'group' }, h('span', { className: 'label' }, t('채점')), ...strict),
      h('div', { className: 'group' }, hand(false, t('오른손잡이')), hand(true, t('왼손잡이'))),
      h('div', { className: 'group' }, h('span', { className: 'label' }, t('기기')),
        ...DEVICES.map(d => button(t(d.name), () => (store.saveSettings({ ...store.settings(), device: d.id }), list()), deviceOf(settings.device) === d.id ? 'on' : ''))))
  }

  function list() {
    leave()
    leave = () => {}
    const ui = testing ? 'ko' : store.settings().ui
    setUiLang(ui)
    document.documentElement.lang = ui
    document.title = t('필사, 손글씨 연습')
    dress()
    const mastered = new Set(store.mastered())
    const star = (text: string) => syllables(text).every(c => mastered.has(c)) ? ' ★' : ''
    const done = new Set(store.done())
    const message = notice
    notice = ''
    const ipad = deviceOf(store.settings().device) === 'ipad'
    // 홈 화면에 넣어 연 것이면 추가하라고 다시 말하지 않는다
    const installed = window.matchMedia('(display-mode: standalone)').matches
    root.replaceChildren(
      h('header', {}, h('h1', {}, t('필사, 손글씨 연습')), settingsBar()),
      ...(testing ? [testPanel(recorder, tester, name => (tester = name), list)] : []),
      ...(ipad && !installed ? [h('p', { className: 'tip' }, t('아이패드: Safari의 공유 단추에서 "홈 화면에 추가"를 하면 화면이 넓어지고, 오래 안 써도 저장한 내용이 남아요. 글씨를 쓰다가 두 손가락으로 종이를 톡 치면 되돌려요.'))] : []),
      ...(testing ? [] : [fontPicker()]),
      h('h2', {}, t('직접 입력')),
      textForm(),
      ...keptTexts(),
      ...(testing ? [] : [themePicker()]),
      h('p', {}, t('길이를 고르면 글이 하나씩 무작위로 나와요. 한 번 다 쓰면 ✓ 완료 표시가 돼요.')),
      ...(message ? [h('p', { className: 'notice' }, message)] : []),
      h('div', { className: 'lengths' }, ...LENGTHS.map(([length, title]) => lengthCard(length, t(title), done))),
      repeatToggle(),
      randomTexts(done),
      browse(done, star),
      ...(lang() === 'ko' ? [
        h('h2', {}, t('자모와 글자')),
        h('div', { className: 'chars' },
          ...GLYPH_CHARS.map(c => button(mastered.has(c) ? `${c} ★` : c, () => open(c)))),
      ] : []),
      ...(lang() === 'en' ? [
        h('h2', {}, t('알파벳')),
        ...ALPHABET.flatMap(([name, letters]) => [
          h('h3', {}, t(name)),
          h('div', { className: 'chars' }, ...letters.map(c => h('button', { type: 'button', lang: 'en', onclick: () => open(c) }, c))),
        ]),
      ] : []),
      ...(lang() === 'ja' ? [
        h('h2', {}, t('가나')),
        ...KANA.map(([name, rows]) => h('div', { className: 'group kana' },
          h('span', { className: 'label' }, t(name)),
          ...rows.map(row => h('button', { type: 'button', lang: 'ja', onclick: () => open(row) }, row)))),
      ] : []),
      // 애플펜슬에는 옆 버튼이 없다
      ipad ? '' : h('p', {}, button(t('S펜 버튼 확인'), () => {
        leave()
        ads.hide()
        window.scrollTo(0, 0)
        leave = penCheckScreen(root, list)
      })),
      h('p', { className: 'info' },
        ...INFO_PAGES.map(p => h('a', { href: p.file }, t(p.name))),
        h('a', { href: 'font-licenses.txt', target: '_blank' }, t('글꼴 라이선스'))),
    )
    if (!testing) ads.show()
  }

  function fontPicker(): HTMLElement {
    const language = lang()
    return h('section', {},
      h('h2', {}, t('글씨체')),
      ...fontButtons(language, store, list),
      h('p', {}, language === 'en'
        ? t('4선 노트의 흐린 낱말을 따라 쓰면 겹친 정도와 벗어난 정도를 알려드려요.')
        : fontChoices(language, store).current.family
          ? t('흐린 글자를 따라 쓰면 겹친 정도와 벗어난 정도를 알려드려요. 획순과 모양 채점은 정자에서만 해요.')
          : t('정자는 획순과 모양까지 채점해요.')))
  }

  /** 테마 고르기. 여러 개를 켤 수 있고, 하나도 안 켜면 모두 나온다 */
  function themePicker(): HTMLElement {
    const { themes, audience } = store.settings()
    const pool = every().filter(p => p.audience === audience)
    const chip = (label: string, on: boolean, next: Category[]) => {
      const control = button(label, () => (store.saveSettings({ ...store.settings(), themes: next }), list()), on ? 'on' : '')
      control.setAttribute('aria-pressed', String(on))
      return control
    }
    return h('section', {},
      h('h2', {}, t('테마')),
      h('div', { className: 'group' },
        chip(t('모두'), !themes.length, []),
        ...CATEGORIES.map(c => chip(`${t(c.name)} (${inCategories(pool, [c.id]).length})`, themes.includes(c.id),
          themes.includes(c.id) ? themes.filter(id => id !== c.id) : [...themes, c.id]))),
      h('p', {}, t('여러 개를 함께 고를 수 있어요. 아동·초등·중고등·성인은 글의 난이도예요.')))
  }

  /** 고른 테마와 난이도에서 무작위로 뽑은 글 몇 개. 누르면 바로 연습한다 */
  function randomTexts(done: Set<string>): HTMLElement {
    const node = h('div', { className: 'phrases random' })
    const shuffle = () => {
      const fresh = phrases().filter(p => store.settings().includeDone || !done.has(p.id))
      node.replaceChildren(...sample(fresh, 6).map(p => phraseButton(p, done)))
    }
    shuffle()
    return h('section', {},
      h('div', { className: 'group' }, h('h2', {}, t('무작위 글')), button(t('다시 섞기'), shuffle)),
      node)
  }

  function phraseButton(p: Phrase, done: Set<string>, star = ''): HTMLElement {
    return h('button', { type: 'button', onclick: () => open(p.text, p), className: done.has(p.id) ? 'done' : '' },
      h('small', {}, done.has(p.id) ? t('✓ 완료 · {theme}', { theme: t(p.theme) }) : t(p.theme)),
      h('span', { lang: lang() }, p.text + star),
      lang() === 'ko' ? null : h('small', { lang: 'ko' }, p.meaning))
  }

  function lengthCard(length: PhraseLevel, title: string, done: Set<string>): HTMLElement {
    const pool = phrases().filter(p => p.level === length)
    const count = pool.filter(p => done.has(p.id)).length
    const finished = pool.length > 0 && count === pool.length && !store.settings().includeDone
    const again = () => {
      if (!window.confirm(t('{title} {n}개의 완료 표시를 지우고 처음부터 다시 할까요?', { title, n: pool.length }))) return
      store.clearDone(pool.map(p => p.id))
      start(length)
    }
    return h('button', { type: 'button', disabled: !pool.length, onclick: finished ? again : () => start(length) },
      h('strong', {}, title),
      h('small', {}, !pool.length ? t('이 테마에는 없어요') : finished ? t('✓ 모두 완료 · 눌러서 처음부터 다시') : t('완료 {count} / {total}', { count, total: pool.length })))
  }

  function repeatToggle(): HTMLElement {
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = store.settings().includeDone
    box.onchange = () => {
      store.saveSettings({ ...store.settings(), includeDone: box.checked })
      list()
    }
    return h('label', { className: 'repeat' }, box, ` ${t('완료한 글도 다시 나오기')}`)
  }

  function browse(done: Set<string>, star: (text: string) => string): HTMLElement {
    const details = h('details', { open: browsing },
      h('summary', {}, t('글 직접 고르기')),
      // 글이 많아서 길이별로 따로 펼친다
      ...LENGTHS.map(([length, title]) => {
        const pool = phrases().filter(p => p.level === length)
        const group = h('details', { open: openLengths.has(length) },
          h('summary', {}, t('{title} {n}개', { title: t(title), n: pool.length })),
          h('div', { className: `phrases ${length}` },
            ...pool.map(p => phraseButton(p, done, lang() === 'ko' ? star(p.text) : ''))))
        group.ontoggle = () => (group.open ? openLengths.add(length) : openLengths.delete(length))
        return group
      }))
    details.ontoggle = () => (browsing = details.open)
    return details
  }

  /** 그 길이에서 다음 글을 무작위로 연다. 고른 테마에 그 길이가 없으면 다른 길이에서, 남은 글이 없으면 목록으로 */
  function start(length: PhraseLevel) {
    const same = phrases().filter(p => p.level === length)
    const next = pickNext(same.length ? same : phrases(), new Set(store.done()), store.settings().includeDone, recent)
    if (next) {
      open(next.text, next)
      return
    }
    notice = t('{title}을 모두 완료했어요.', { title: t(LENGTHS.find(([id]) => id === length)![1]) })
    list()
  }

  /** 넣어 둔 글: 눌러서 연습하고, 지울 수 있다 */
  function keptTexts(): HTMLElement[] {
    const language = lang()
    const texts = store.texts(language)
    if (!texts.length) return []
    return [
      h('h3', {}, t('넣어 둔 글 ({n}/{total})', { n: texts.length, total: KEPT })),
      h('ul', { className: 'kept' }, ...texts.map(text =>
        h('li', {},
          h('button', { type: 'button', className: 'open', lang: language, onclick: () => open(text) }, h('span', {}, text)),
          button(t('지우기'), () => {
            if (!window.confirm(t('넣어 둔 글을 지울까요?'))) return
            store.removeText(language, text)
            list()
          })))),
    ]
  }

  function textForm(): HTMLElement {
    // autocomplete 타입이 너무 커서 h()의 속성으로 넘기지 않는다
    const input = document.createElement('textarea')
    input.rows = 4
    input.maxLength = LIMIT
    const language = lang()
    input.value = typed[language]
    input.placeholder = { ko: t('쓰고 싶은 글 (1000자까지)'), en: t('쓰고 싶은 영어 (1000자까지)'), ja: t('쓰고 싶은 일본어 (1000자까지)') }[language]
    input.lang = language
    input.setAttribute('aria-label', t('연습할 글'))
    input.oninput = () => (typed[language] = input.value)
    const error = h('p', { className: 'error' })
    error.setAttribute('role', 'alert')
    // 그 언어의 글자가 있어야 연습할 수 있다. 없으면 알려준다
    const written = () => {
      const writable = { ko: () => syllables(input.value).length > 0, en: () => /[A-Za-z]/.test(input.value), ja: () => [...input.value].some(isJapanese) }[language]()
      error.textContent = writable ? '' : { ko: t('한글 글자를 적어 주세요.'), en: t('영어 글자를 적어 주세요.'), ja: t('가나나 한자를 적어 주세요.') }[language]
      return writable ? phrase(input.value) : null
    }
    const keep = () => {
      const text = written()
      if (text === null) return
      const result = store.saveText(language, text)
      if (result === 'saved') {
        typed[language] = ''
        list()
      } else error.textContent = result === 'same' ? t('이미 넣어 둔 글이에요.') : t('{total}개까지 넣어 둘 수 있어요. 하나를 지우고 다시 넣어 주세요.', { total: KEPT })
    }
    return h('form', {
      className: 'text',
      onsubmit: (e: SubmitEvent) => {
        e.preventDefault()
        const text = written()
        if (text !== null) open(text)
      },
    }, input, h('button', { type: 'submit' }, t('연습하기')), button(t('넣어 두기'), keep), error)
  }

  function open(text: string, source?: Phrase) {
    if (testing && !tester) {
      window.alert(t('시험자 별명을 먼저 적어 주세요.'))
      return
    }
    if (source) recent.push(source.id)
    leave()
    ads.hide()
    window.scrollTo(0, 0)
    leave = pageScreen(root, {
      text,
      lang: lang(),
      note: lang() === 'ko' ? undefined : source?.meaning,
      reading: source?.reading,
      ruby: source?.ruby,
      learn: testing ? undefined : source,
      session,
      store,
      testing: testing ? { tester, recorder, label: () => label, setLabel: next => (label = next) } : null,
      lesson: source && !testing
        ? {
            done: store.done().includes(source.id),
            complete: () => store.markDone(source.id),
            reopen: () => store.clearDone([source.id]),
            next: () => start(source.level),
            phrases: every(),
            fits: () => phrases().includes(source),
            restyle: dress,
          }
        : null,
      onExit: list,
    })
  }

  list()
}
