// 연습할 글을 소리로 읽는다. 브라우저에 든 음성 읽기를 쓰며, 음성은 기기마다 다르다

const CODES = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP' }
const LONGEST = 120

/** 읽을 조각: 문장마다 끊고, 긴 것은 빈칸이나 쉼표에서 다시 끊는다 */
export function pieces(text: string): string[] {
  return text.split(/(?<=[。！？])(?![」』。！？])|(?<=[。！？][」』])|(?<=[.!?…]["'”’」』)]*)\s+|\n+/)
    .flatMap(sentence => {
      const cut: string[] = []
      let rest = sentence.trim()
      while (rest.length > LONGEST) {
        const head = rest.slice(0, LONGEST + 1)
        const at = Math.max(head.lastIndexOf(' '), head.lastIndexOf('、') + 1, head.lastIndexOf(',') + 1)
        const end = at > 0 && at <= LONGEST ? at : LONGEST
        cut.push(rest.slice(0, end).trim())
        rest = rest.slice(end).trim()
      }
      return rest ? [...cut, rest] : cut
    })
}

type Voice = { lang: string; localService: boolean }
type Utterance = {
  lang: string
  rate: number
  voice: unknown
  onend: ((event: never) => void) | null
  onerror: ((event: never) => void) | null
}
export type Spoken = 'end' | 'failed' | 'no-voice'

/** 음성 읽기가 없는 브라우저에서는 null */
export function createSpeaker<U extends Utterance>(
  synth: { speak(u: U): void; cancel(): void; getVoices(): Voice[] } | undefined,
  Make: (new (text: string) => U) | undefined,
) {
  if (!synth || !Make) return null
  // 지금 읽는 차례. 끊은 뒤에 늦게 온 신호를 가려낸다
  let turn = 0
  // 읽는 동안 조각을 붙들어 둔다. 놓으면 끝 신호가 오지 않는 브라우저가 있다
  let queue: U[] = []
  const stop = () => {
    turn++
    queue = []
    synth.cancel()
  }
  return {
    stop,
    speak(text: string, lang: keyof typeof CODES, done: (result: Spoken) => void) {
      stop()
      const mine = turn
      const voices = synth.getVoices()
      const fits = voices.filter(v => v.lang.toLowerCase().replace('_', '-').split('-')[0] === lang)
      // 목록이 아직 비어 있으면 브라우저에 맡긴다
      if (voices.length && !fits.length) return done('no-voice')
      // 기기에 든 음성은 글을 밖으로 보내지 않는다
      const voice = fits.find(v => v.localService) ?? fits[0]
      queue = pieces(text).map((piece, i, all) => {
        const u = new Make(piece)
        u.lang = CODES[lang]
        u.rate = 0.9
        if (voice) u.voice = voice
        u.onend = () => {
          if (mine === turn && i === all.length - 1) done('end')
        }
        u.onerror = () => {
          if (mine !== turn) return
          stop()
          done('failed')
        }
        return u
      })
      for (const u of queue) synth.speak(u)
    },
  }
}
