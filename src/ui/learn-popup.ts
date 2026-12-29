import { t } from '../i18n.ts'
import { parseStructure } from '../practice/structure.ts'
import { button, h } from './dom.ts'

export type Lesson = { reading?: string; meaning: string; words: [string, string][]; grammar: string; structure?: string }

/** 연습하는 글의 뜻·낱말·문법을 보여주는 창 */
export function learnPopup(text: string, { reading, meaning, words, grammar, structure }: Lesson, onClose: () => void): { node: HTMLElement; stop(): void } {
  const node = h('div', { className: 'popup' },
    h('div', { className: 'panel learn' },
      // 한자가 일본 글자 모양으로 보이게 언어를 알려준다
      h('h2', reading ? { lang: 'ja' } : {}, text),
      reading ? h('h3', {}, t('읽기')) : null,
      reading ? h('p', {}, reading) : null,
      h('h3', {}, t('뜻')), h('p', { lang: 'ko' }, meaning),
      h('h3', {}, t('낱말')), h('ul', { lang: 'ko' }, ...words.map(([word, note]) => h('li', {}, h('strong', {}, word), ` ${note}`))),
      structure ? h('h3', {}, t('문장 구조')) : null,
      // 문장마다 한 줄: 조각 위에 글, 아래에 성분 이름
      ...parseStructure(structure ?? '').filter(s => s.chunks.length).map(({ chunks, note }) => h('div', { className: 'sentence' },
        ...chunks.map(([role, chunk]) => h('span', { className: 'chunk' },
          h('span', reading ? { lang: 'ja' } : {}, chunk), h('small', {}, role))),
        note ? h('small', { className: 'note' }, note) : null)),
      h('h3', {}, t('문법')), h('p', { lang: 'ko' }, grammar),
      button(t('닫기'), onClose, 'main')))
  node.setAttribute('role', 'dialog')
  node.setAttribute('aria-label', t('배우기'))
  return { node, stop() {} }
}
