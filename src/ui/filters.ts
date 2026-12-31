import { AUDIENCES, STRICTNESS } from '../audience.ts'
import { loadFontCss } from '../font-css.ts'
import { EN_FONTS, EN_GROUPS, enFontOf, FONTS, fontOf, JA_FONTS, JA_GROUPS, jaFontOf, KO_GROUPS } from '../fonts.ts'
import { t } from '../i18n.ts'
import { CATEGORIES, inCategories, type Category } from '../practice/themes.ts'
import { strictness, type createStore } from '../store.ts'
import { button, h } from './dom.ts'

type Lang = 'ko' | 'en' | 'ja'
type Choice = { id: string; name: string; family: string | null; group: string }

/** 그 언어에서 고를 수 있는 글씨체와 지금 글씨체 */
export function fontChoices(lang: Lang, store: ReturnType<typeof createStore>) {
  const { font, fontEn, fontJa } = store.settings()
  const all: Record<Lang, { fonts: readonly Choice[]; groups: readonly { id: string; name: string }[]; current: Choice; sample: string; pick(id: string): object }> = {
    ko: { fonts: FONTS, groups: KO_GROUPS, current: fontOf(font), sample: '가나다', pick: id => ({ font: fontOf(id).id }) },
    en: { fonts: EN_FONTS, groups: EN_GROUPS, current: enFontOf(fontEn), sample: 'Happy day', pick: id => ({ fontEn: enFontOf(id).id }) },
    ja: { fonts: JA_FONTS, groups: JA_GROUPS, current: jaFontOf(fontJa), sample: 'あア永', pick: id => ({ fontJa: jaFontOf(id).id }) },
  }
  const { pick, ...rest } = all[lang]
  return { ...rest, save: (id: string) => store.saveSettings({ ...store.settings(), ...pick(id) }) }
}

/** 견본 글씨가 보이는 글씨체 단추들. 묶음마다 제목이 붙는다 */
export function fontButtons(lang: Lang, store: ReturnType<typeof createStore>, onPick: () => void): HTMLElement[] {
  // 견본 글씨가 그 글꼴로 보이도록 선언을 받는다
  void loadFontCss(lang)
  const { fonts, groups, current, sample, save } = fontChoices(lang, store)
  return groups.flatMap(g => [
    h('h3', {}, t(g.name)),
    h('div', { className: 'group fonts' }, ...fonts.filter(f => f.group === g.id).map(({ id, name, family }) => {
      const text = h('span', { lang }, sample)
      if (family) text.style.fontFamily = `'${family}', 'Gowun Dodum', sans-serif`
      const control = button('', () => (save(id), onPick()), id === current.id ? 'on' : '')
      // 글꼴 이름은 고유 이름이라 번역표에 없으면 그대로 보인다
      control.append(text, h('small', {}, t(name)))
      control.setAttribute('aria-pressed', String(id === current.id))
      return control
    })),
  ])
}

/** 고른 테마를 짧게: 모두, 하나면 그 이름, 여럿이면 개수 */
export function themeLabel(themes: Category[]): string {
  if (!themes.length) return t('모두')
  const first = t(CATEGORIES.find(c => c.id === themes[0])!.name)
  return themes.length === 1 ? first : t('{first} 외 {n}', { first, n: themes.length - 1 })
}

/**
 * 연습하는 도중에 조건을 바꾸는 줄. 엑셀의 필터처럼 이름을 누르면 아래로 펼쳐진다.
 * scope는 문구를 연습할 때만 있다. 직접 입력한 글은 테마와 난이도가 없다.
 */
export function filterBar({ lang, store, scope, onFont, onStrict }: {
  lang: Lang
  store: ReturnType<typeof createStore>
  scope: { phrases: readonly { theme: string; audience: string }[]; onChange(what: 'theme' | 'audience'): void } | null
  onFont(): void
  onStrict(): void
}): { node: HTMLElement; stop(): void } {
  const node = h('div', { className: 'filters' })
  let open = ''

  const close = () => {
    open = ''
    render()
  }
  const outside = (e: Event) => {
    if (open && !node.contains(e.target as Node)) close()
  }
  const escape = (e: KeyboardEvent) => {
    if (open && e.key === 'Escape') close()
  }

  function menu(id: string, title: string, value: string, content: () => (Node | string)[]): HTMLElement {
    const head = button(`${title}: ${value} ▾`, () => {
      open = open === id ? '' : id
      render()
    }, open === id ? 'on' : '')
    head.setAttribute('aria-expanded', String(open === id))
    return h('div', { className: 'filter' }, head, open === id ? h('div', { className: `menu ${id}` }, ...content()) : null)
  }

  /** 하나만 고르는 목록 */
  const single = <T extends string>(items: readonly { id: T; name: string }[], current: T, pick: (id: T) => void) =>
    items.map(item => {
      const control = button(`${item.id === current ? '✓ ' : ''}${t(item.name)}`, () => (pick(item.id), close()), item.id === current ? 'on' : '')
      control.setAttribute('aria-pressed', String(item.id === current))
      return control
    })

  /** 테마는 여러 개를 고른 뒤 '적용'을 누른다 */
  function themes(phrases: readonly { theme: string; audience: string }[], onChange: () => void): Node[] {
    const settings = store.settings()
    const pool = phrases.filter(p => p.audience === settings.audience)
    const row = (label: string, checked: boolean) => {
      const box = h('input', { type: 'checkbox', checked })
      return { box, line: h('label', {}, box, label) }
    }
    const all = row(t('모두 고르기'), !settings.themes.length)
    const rows = CATEGORIES.map(c => ({
      id: c.id,
      ...row(`${t(c.name)} (${inCategories(pool, [c.id]).length})`, !settings.themes.length || settings.themes.includes(c.id)),
    }))
    const apply = button(t('적용'), () => {
      const chosen = rows.filter(r => r.box.checked).map(r => r.id)
      store.saveSettings({ ...store.settings(), themes: chosen.length === rows.length ? [] : chosen })
      close()
      onChange()
    }, 'main')
    const sync = () => {
      all.box.checked = rows.every(r => r.box.checked)
      apply.disabled = rows.every(r => !r.box.checked)
    }
    all.box.onchange = () => {
      for (const r of rows) r.box.checked = all.box.checked
      sync()
    }
    for (const r of rows) r.box.onchange = sync
    return [all.line, ...rows.map(r => r.line), h('div', { className: 'group' }, button(t('닫기'), close), apply)]
  }

  function render() {
    const settings = store.settings()
    const level = strictness(settings)
    node.replaceChildren(
      ...(scope ? [
        menu('themes', t('테마'), themeLabel(settings.themes), () => themes(scope.phrases, () => scope.onChange('theme'))),
        menu('audience', t('난이도'), t(AUDIENCES.find(a => a.id === settings.audience)!.name), () => single(AUDIENCES, settings.audience, id => {
          if (id === store.settings().audience) return
          // 칸 크기도 그 단계의 기본값으로 돌아간다
          store.saveSettings({ ...store.settings(), audience: id, cell: null })
          scope.onChange('audience')
        })),
      ] : []),
      menu('font', t('글씨체'), t(fontChoices(lang, store).current.name), () => fontButtons(lang, store, () => (close(), onFont()))),
      menu('strict', t('채점'), t(STRICTNESS.find(s => s.id === level)!.name), () => single(STRICTNESS, level, id => {
        store.saveSettings({ ...store.settings(), strict: id })
        onStrict()
      })))
  }

  render()
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('keydown', escape)
  return {
    node,
    stop() {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape)
    },
  }
}
