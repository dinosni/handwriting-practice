export type Rgb = [number, number, number]

const byte = (v: number) => Math.min(255, Math.max(0, Math.round(v) || 0))

export const rgbToHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map(v => byte(v).toString(16).padStart(2, '0')).join('')}`

export const hexToRgb = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb

export const isHex = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value)

/** h는 0~360, s와 v는 0~1 */
export function hsvToRgb(h: number, s: number, v: number): Rgb {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6
    return byte(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))))
  }
  return [channel(5), channel(3), channel(1)]
}

export function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b)
  const span = max - Math.min(r, g, b)
  let h = 0
  if (span) {
    h = max === r ? (g - b) / span : max === g ? (b - r) / span + 2 : (r - g) / span + 4
    h = (h * 60 + 360) % 360
  }
  return [h, max ? span / max : 0, max / 255]
}
