/** 애드센스에 가입해 받은 게시자 번호와 광고 단위 번호. 비어 있으면 광고를 싣지 않는다 */
export const ADS = { client: '', slot: '' }

type View = { adsbygoogle?: unknown[] }

/**
 * 목록 화면 아래의 광고 칸 하나. 화면을 다시 그릴 때마다 광고를 새로 청하지 않도록
 * #app 밖에 한 번만 만들고, 쓰기 화면에서는 감춘다.
 */
export function createAdBox(config: typeof ADS = ADS, doc: Document = document, view: View = window as unknown as View) {
  let loaded = false
  let box: HTMLElement | null = null

  function load() {
    loaded = true
    const script = doc.createElement('script')
    script.async = true
    script.crossOrigin = 'anonymous'
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${config.client}`
    doc.head.append(script)
    // 심사를 받기 전에는 게시자 번호만 있고 광고 단위는 없다
    if (!config.slot) return
    const unit = doc.createElement('ins')
    unit.className = 'adsbygoogle'
    unit.setAttribute('style', 'display:block')
    unit.setAttribute('data-ad-client', config.client)
    unit.setAttribute('data-ad-slot', config.slot)
    unit.setAttribute('data-ad-format', 'auto')
    unit.setAttribute('data-full-width-responsive', 'true')
    // 어린이도 쓰므로 관심 기반 광고를 끈다
    unit.setAttribute('data-tag-for-age-treatment', '1')
    box = doc.createElement('div')
    box.className = 'ad'
    box.append(unit)
    doc.body.append(box)
    ;(view.adsbygoogle ??= []).push({})
  }

  return {
    show() {
      if (!config.client) return
      if (!loaded) load()
      if (box) box.hidden = false
    },
    hide() {
      if (box) box.hidden = true
    },
  }
}
