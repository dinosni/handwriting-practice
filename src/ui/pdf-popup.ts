import type { Device } from '../device.ts'
import { t } from '../i18n.ts'
import { button, h } from './dom.ts'

function download(file: File) {
  const url = URL.createObjectURL(file)
  const link = h('a', { href: url, download: file.name })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** 아이패드는 공유 창의 '파일에 저장'이 가장 쉽다. 공유 창은 누른 직후에만 열린다 */
async function share(file: File) {
  if (!navigator.canShare?.({ files: [file] })) return download(file)
  try {
    await navigator.share({ files: [file] })
  } catch (e) {
    // 공유 창을 그냥 닫은 것은 그대로 두고, 열지 못했으면 내려받는다
    if ((e as Error).name !== 'AbortError') download(file)
  }
}

/** 연습지를 PDF로 받는 창. 쓴 글씨가 있으면 넣을지 고른다 */
export function pdfPopup({ name, device, written, make, onClose }: { name: string; device: Device; written: boolean; make(withInk: boolean): Promise<Blob>; onClose(): void }): { node: HTMLElement; stop(): void } {
  let closed = false
  const body = h('div', { className: 'choices' })
  const show = (...nodes: Node[]) => body.replaceChildren(...nodes)
  const message = (text: string) => h('p', {}, text)

  async function run(withInk: boolean) {
    show(message(t('PDF를 만드는 중이에요.')))
    try {
      const file = new File([await make(withInk)], name, { type: 'application/pdf' })
      if (closed) return
      if (device === 'ipad') return show(message(t('PDF가 준비됐어요.')), button(t('저장하기'), () => void share(file), 'main'))
      download(file)
      show(message(t('PDF를 저장했어요. 다운로드 폴더를 확인해 주세요.')))
    } catch {
      if (!closed) show(message(t('PDF를 만들지 못했어요.')))
    }
  }

  const node = h('div', { className: 'popup' },
    h('div', { className: 'panel' }, h('strong', {}, t('PDF 연습지')), body, button(t('닫기'), onClose)))
  node.setAttribute('role', 'dialog')
  node.setAttribute('aria-label', t('PDF 연습지'))
  if (written) show(button(t('빈 연습지'), () => void run(false), 'main'), button(t('내가 쓴 글씨 포함'), () => void run(true)))
  else void run(false)
  return { node, stop: () => void (closed = true) }
}
