/** 가나와 한자. 문장 부호(。、「」)는 채점하지 않으므로 뺀다 */
export const isJapanese = (char: string) => /[\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Han}ー々]/u.test(char)
