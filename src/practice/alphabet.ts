import { k } from '../i18n.ts'

/** 영어 알파벳 칸. 글자 하나를 골라 4선 노트에 연습한다 */
export const ALPHABET = [
  [k('대문자'), [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']],
  [k('소문자'), [...'abcdefghijklmnopqrstuvwxyz']],
] as const
