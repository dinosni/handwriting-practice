/**
 * 영어·일본어 글씨체가 많아 그 선언(CSS)이 크다. 그 언어를 쓸 때만 받는다.
 * 처음부터 있던 글씨체는 main.ts에 있다.
 */
export function loadFontCss(lang: 'ko' | 'en' | 'ja'): Promise<unknown> {
  if (lang === 'en') return import('./fonts-en.ts')
  if (lang === 'ja') return import('./fonts-ja.ts')
  return Promise.resolve()
}
