import { expect, test } from 'vitest'
import { createSpeaker, pieces } from '../src/speech.ts'

type Voice = { name: string; lang: string; localService: boolean }

/** 브라우저 음성 읽기를 흉내 낸다. 소리는 내지 않고 받은 것만 모은다 */
function fake(voices: Voice[] = []) {
  class Utterance {
    lang = ''
    rate = 1
    voice: Voice | null = null
    onend: (() => void) | null = null
    onerror: ((event: { error: string }) => void) | null = null
    text: string
    constructor(text: string) {
      this.text = text
    }
  }
  const spoken: Utterance[] = []
  const calls: string[] = []
  const synth = {
    speak: (u: Utterance) => (spoken.push(u), calls.push('speak')),
    cancel: () => calls.push('cancel'),
    getVoices: () => voices,
  }
  const results: string[] = []
  return { speaker: createSpeaker<Utterance>(synth, Utterance)!, spoken, calls, results, done: (r: string) => results.push(r) }
}

test('음성 읽기가 없는 브라우저에서는 만들지 않는다', () => {
  expect(createSpeaker(undefined, undefined)).toBeNull()
})

test('고른 언어로 글을 읽고, 앞서 읽던 것은 끊는다', () => {
  for (const [lang, code] of [['ko', 'ko-KR'], ['en', 'en-US'], ['ja', 'ja-JP']] as const) {
    const { speaker, spoken, calls, done } = fake()
    speaker.speak('가', lang, done)
    expect(spoken.map(u => [u.text, u.lang])).toEqual([['가', code]])
    expect(calls).toEqual(['cancel', 'speak'])
  }
})

test('그 언어의 음성 가운데 기기에 든 것을 먼저 쓴다', () => {
  const { speaker, spoken, done } = fake([
    { name: 'en', lang: 'en-US', localService: true },
    { name: '망', lang: 'ko-KR', localService: false },
    { name: '기기', lang: 'ko_KR', localService: true },
  ])
  speaker.speak('가', 'ko', done)
  expect(spoken[0].voice!.name).toBe('기기')
})

test('음성 목록은 있는데 그 언어가 없으면 알려주고 읽지 않는다', () => {
  const { speaker, spoken, results, done } = fake([{ name: 'en', lang: 'en-US', localService: true }])
  speaker.speak('あ', 'ja', done)
  expect(spoken).toEqual([])
  expect(results).toEqual(['no-voice'])
})

test('마지막 조각까지 읽어야 끝난다', () => {
  const { speaker, spoken, results, done } = fake()
  speaker.speak('하나. 둘.', 'ko', done)
  expect(spoken.map(u => u.text)).toEqual(['하나.', '둘.'])
  spoken[0].onend!()
  expect(results).toEqual([])
  spoken[1].onend!()
  expect(results).toEqual(['end'])
})

test('멈춘 뒤에 늦게 온 끝 신호는 버린다', () => {
  const { speaker, spoken, calls, results, done } = fake()
  speaker.speak('하나', 'ko', done)
  speaker.stop()
  spoken[0].onerror!({ error: 'canceled' })
  spoken[0].onend!()
  expect(calls.at(-1)).toBe('cancel')
  expect(results).toEqual([])
})

test('읽다가 실패하면 한 번만 알려준다', () => {
  const { speaker, spoken, results, done } = fake()
  speaker.speak('하나. 둘.', 'ko', done)
  spoken[0].onerror!({ error: 'synthesis-failed' })
  spoken[1].onerror!({ error: 'synthesis-failed' })
  expect(results).toEqual(['failed'])
})

test('긴 글은 문장마다 끊는다(크롬은 긴 말을 중간에 끊는다)', () => {
  expect(pieces('하나. 둘! 셋? 넷')).toEqual(['하나.', '둘!', '셋?', '넷'])
  expect(pieces('あさ。「いく。」よる。')).toEqual(['あさ。', '「いく。」', 'よる。'])
  expect(pieces('Pi is 3.14 today.\nSay "no." Then go.')).toEqual(['Pi is 3.14 today.', 'Say "no."', 'Then go.'])
  expect(pieces('  ')).toEqual([])
})

test('문장 부호 없이 긴 글도 120자를 넘지 않게, 되도록 빈칸이나 쉼표에서 끊는다', () => {
  const words = Array(60).fill('abcd').join(' ')
  const cut = pieces(words)
  expect(cut.every(p => p.length <= 120)).toBe(true)
  expect(cut.join(' ')).toBe(words)
  expect(pieces('가'.repeat(250)).map(p => p.length)).toEqual([120, 120, 10])
})
