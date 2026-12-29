import { expect, test } from 'vitest'
import { detectDevice } from '../src/device.ts'

const IPAD_DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'

test('아이패드는 사파리가 맥이라고 해도 터치 화면으로 알아본다', () => {
  expect(detectDevice({ userAgent: IPAD_DESKTOP, maxTouchPoints: 5 })).toBe('ipad')
  expect(detectDevice({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', maxTouchPoints: 5 })).toBe('ipad')
})

test('맥과 안드로이드 태블릿, 윈도우는 갤럭시탭 모드로 연다', () => {
  expect(detectDevice({ userAgent: IPAD_DESKTOP, maxTouchPoints: 0 })).toBe('galaxy')
  expect(detectDevice({ userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-X710)', maxTouchPoints: 5 })).toBe('galaxy')
  expect(detectDevice({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 0 })).toBe('galaxy')
})
