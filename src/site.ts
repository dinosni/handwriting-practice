import { k } from './i18n.ts'

/** 검색과 광고 심사에서도 읽히도록 앱과 따로 둔 설명 페이지(public/) */
export const INFO_PAGES = [
  { file: 'about.html', name: k('사이트 소개') },
  { file: 'guide.html', name: k('글씨 교정 안내') },
  { file: 'privacy.html', name: k('개인정보처리방침') },
  { file: 'contact.html', name: k('문의') },
]
