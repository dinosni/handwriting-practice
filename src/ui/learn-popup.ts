import { button, h } from './dom.ts'

export type Lesson = { meaning: string; words: [string, string][]; grammar: string }

/** 연습하는 글의 뜻·낱말·문법을 보여주는 창 */
export function learnPopup(text: string, { meaning, words, grammar }: Lesson, onClose: () => void): { node: HTMLElement; stop(): void } {
  const node = h('div', { className: 'popup' },
    h('div', { className: 'panel learn' },
      h('h2', {}, text),
      h('h3', {}, '뜻'), h('p', {}, meaning),
      h('h3', {}, '낱말'), h('ul', {}, ...words.map(([word, note]) => h('li', {}, h('strong', {}, word), ` ${note}`))),
      h('h3', {}, '문법'), h('p', {}, grammar),
      button('닫기', onClose, 'main')))
  node.setAttribute('role', 'dialog')
  node.setAttribute('aria-label', '배우기')
  return { node, stop() {} }
}
