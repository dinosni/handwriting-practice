import { k } from './i18n.ts'

export type Device = 'galaxy' | 'ipad'

export const DEVICES: { id: Device; name: string }[] = [{ id: 'galaxy', name: k('갤럭시탭') }, { id: 'ipad', name: k('아이패드') }]

/** 아이패드의 사파리는 스스로를 맥이라고 하므로 터치 화면인지 함께 본다 */
export function detectDevice({ userAgent, maxTouchPoints }: { userAgent: string; maxTouchPoints: number }): Device {
  return /iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1) ? 'ipad' : 'galaxy'
}

/** 직접 고른 것이 없으면(null) 기기를 보고 정한다 */
export const deviceOf = (chosen: Device | null): Device => chosen ?? detectDevice(navigator)
