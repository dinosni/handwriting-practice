import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { INFO_PAGES } from '../src/site.ts'

const root = new URL('../', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8')
/** 태그를 걷어 낸 글 */
const words = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

test('설명 페이지는 소개·글씨 교정 안내·개인정보처리방침·문의 네 쪽이다', () => {
  expect(INFO_PAGES.map(p => p.file)).toEqual(['about.html', 'guide.html', 'privacy.html', 'contact.html'])
})

test('설명 페이지는 스크립트 없이 읽히고, 서로와 첫 화면으로 이어진다', () => {
  for (const { file } of INFO_PAGES) {
    const html = read(`public/${file}`)
    expect(html, file).toMatch(/<html lang="ko">/)
    expect(html, file).toMatch(/<meta name="viewport"/)
    expect(html, file).toMatch(/<title>[^<]+손글씨 연습<\/title>/)
    expect(html, file).toMatch(/<meta name="description" content="[^"]{20,}"/)
    expect(html, file).toContain('href="pages.css"')
    expect(html, file).toContain('href="./"')
    for (const other of INFO_PAGES) expect(html, `${file} → ${other.file}`).toContain(`href="${other.file}"`)
    expect(html, file).not.toMatch(/<script|src="http|<link[^>]+href="http/)
  }
})

test('글씨 교정 안내와 소개에는 읽을 만한 분량의 글이 있다', () => {
  const guide = read('public/guide.html')
  expect(words(guide).length).toBeGreaterThan(2500)
  expect(guide.match(/<h2/g)!.length).toBeGreaterThanOrEqual(5)
  expect(words(read('public/about.html')).length).toBeGreaterThan(600)
})

test('개인정보처리방침은 애드센스가 요구하는 내용과 저장하는 것을 밝힌다', () => {
  const html = read('public/privacy.html')
  for (const needed of [
    'href="https://www.google.com/settings/ads"', 'href="https://www.aboutads.info/choices/"',
    '제3자', '쿠키', '이전 방문', '아동', '만 14세', '브라우저에만', '접속 기록', '시행일',
  ]) expect(html, needed).toContain(needed)
})

test('개인 메일 주소를 싣지 않는다', () => {
  for (const file of ['index.html', ...readdirSync(new URL('public/', root)).map(f => `public/${f}`)])
    expect(read(file), file).not.toMatch(/@gmail\.com|@naver\.com|@daum\.net/)
})

test('첫 문서에는 스크립트가 돌기 전에도 소개 글과 설명 페이지 링크가 있다', () => {
  const html = read('index.html')
  expect(html).toMatch(/<meta name="description" content="[^"]{20,}"/)
  const app = html.slice(html.indexOf('<div id="app">'), html.indexOf('<script'))
  expect(words(app).length).toBeGreaterThan(80)
  for (const { file } of INFO_PAGES) expect(app).toContain(`href="${file}"`)
})

test('화면 코드는 밖으로 아무것도 보내지 않는다(방침에 적은 대로)', () => {
  const files = readdirSync(new URL('src/', root), { recursive: true, encoding: 'utf8' })
    .filter(f => f.endsWith('.ts') && !f.startsWith('data'))
  expect(files.length).toBeGreaterThan(20)
  for (const file of files) expect(read(`src/${file.replaceAll('\\', '/')}`), file).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/)
  expect(existsSync(new URL('public/pages.css', root))).toBe(true)
})

test('사이트 이름은 필사, 손글씨 연습이다', () => {
  expect(read('index.html')).toContain('<title>필사, 손글씨 연습</title>')
  expect(read('index.html')).toContain('<h1>필사, 손글씨 연습</h1>')
  expect(read('src/ui/app.ts')).toContain("h('h1', {}, t('필사, 손글씨 연습'))")
  for (const { file } of INFO_PAGES) expect(read(`public/${file}`), file).toMatch(/<title>[^<]+\| 필사, 손글씨 연습<\/title>/)
})

test('개인정보처리방침은 넣어 둔 글이 브라우저에 저장된다고 밝힌다', () => {
  expect(read('public/privacy.html')).toContain('넣어 두기')
})

test('공개하는 파일의 저장소·사이트 주소는 dinosni 계정이다', () => {
  for (const file of ['README.md', ...INFO_PAGES.map(p => `public/${p.file}`)]) for (const [, user] of read(file).matchAll(/(?:github\.com\/|https:\/\/)([\w-]+)(?=\/handwriting-practice|\.github\.io)/g)) expect(user, file).toBe('dinosni')
  expect(read('public/contact.html')).toContain('https://github.com/dinosni/handwriting-practice/issues')
})

test('아이패드 홈 화면에 넣으면 앱처럼 열린다', () => {
  const html = read('index.html')
  expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes">')
  expect(html).toContain('<link rel="manifest" href="manifest.webmanifest">')
  const manifest = JSON.parse(read('public/manifest.webmanifest'))
  expect(manifest).toMatchObject({ name: '필사, 손글씨 연습', display: 'standalone', start_url: './' })
})

test('글씨 칸은 사파리의 손글씨 입력(스크리블)이 획을 가로채지 않게 한다', () => {
  expect(read('src/ui/page.ts')).toMatch(/addEventListener\('touchmove', [^)]*preventDefault\(\), \{ passive: false \}\)/)
  expect(read('src/ui/style.css')).toMatch(/button \{[^}]*touch-action: manipulation/)
})
