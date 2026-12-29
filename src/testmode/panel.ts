import type { createRecorder } from './records.ts'

/** 목록 화면 위의 시험 모드 도구 */
export function testPanel(
  recorder: ReturnType<typeof createRecorder>,
  tester: string,
  setTester: (name: string) => void,
  refresh: () => void,
): HTMLElement {
  const panel = document.createElement('section')
  panel.className = 'test'

  const name = document.createElement('input')
  name.placeholder = '시험자 별명'
  name.value = tester
  name.oninput = () => setTester(name.value.trim())

  const count = recorder.all().length
  const make = (label: string, onclick: () => void) =>
    Object.assign(document.createElement('button'), { type: 'button', textContent: label, onclick, disabled: count === 0 })

  const save = make(`파일로 저장 (${count}개)`, () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(recorder.all())], { type: 'application/json' }))
    const link = Object.assign(document.createElement('a'), {
      href: url,
      download: `handwriting-${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
    })
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  })
  const clear = make('기록 비우기', () => {
    if (window.confirm(`기록 ${count}개를 지울까요? 파일로 저장하지 않은 것은 되돌릴 수 없어요.`)) {
      recorder.clear()
      refresh()
    }
  })

  const notice = document.createElement('p')
  notice.textContent = '시험 모드: 쓴 획은 이 기기에만 저장돼요. 파일로 저장해 전달할 때만 밖으로 나갑니다.'
  panel.append(notice, name, save, clear)
  return panel
}
