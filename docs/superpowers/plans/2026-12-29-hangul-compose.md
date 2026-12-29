# 2단계 ① 한글 조합과 낱말 연습 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 어떤 한글 음절이든 연습할 수 있게 하고, 1단계 낱말 7개와 직접 입력한 말을 글자별로 연습한다.

**Architecture:** 음절을 첫소리·가운뎃소리·받침으로 나눠, 가운뎃소리 모양(세로·가로·섞임)과 받침 유무로 정한 6가지 상자에 자모 획을 배치한다. 쌍자음과 겹받침은 자모 두 개를 좌우로 붙여 만든다. 채점·입력·단계 진행은 그대로 쓴다.

**Tech Stack:** 1단계와 같다 (Vite, TypeScript, Vitest, Canvas 2D). 새 의존성 없음.

**Spec:** `설계서.md` (§13의 2단계 중 "자모 조합으로 글자 확대")

## 2단계 전체 순서

| 순서 | 내용 | 앞 순서가 필요한 이유 |
|---|---|---|
| ① 이 계획 | 한글 조합, 낱말 연습 | 문구에 쓰이는 글자를 만들어야 함 |
| ② | 문구 3단계와 문장 채점 | ① 필요 |
| ③ | 진단과 전후 비교 | ②의 문장 쓰기 필요 |
| ④ | 사인펜·붓펜 | 없음 |
| ⑤ | 프로필, 기록 내보내기, 홈 화면 추가·오프라인 | 없음 |

②~⑤는 앞 순서를 마친 뒤 각각 계획을 세운다.

## Global Constraints

- 1단계 계획의 Global Constraints를 그대로 따른다(`docs/superpowers/plans/2026-12-29-prototype-hangul.md`).
- 작업 브랜치는 `feat/prototype-hangul`에서 새로 만든 `feat/hangul-compose`.
- 1단계의 32자는 모양이 바뀌지 않아야 한다(이미 모은 시험 기록을 다시 채점하기 때문).
- `src/grade/thresholds.ts`의 값은 바꾸지 않는다.

## Review Focus

1. 직접 입력에 영문·숫자·공백·낱자가 섞임 → 한글 음절만 남기고, 하나도 없으면 알려준다. (Task 3)
2. 아주 긴 말을 입력 → 앞 20글자만 연습한다. (Task 3)
3. 획이 20개인 글자 채점 → 1초 안에 끝난다. (Task 2)
4. 획이 많은 글자의 획순 보기 → 번호가 글자를 덮지 않는다. (Task 3)
5. 업데이트 뒤에도 익힌 ★과 시험 기록이 그대로 쓰인다. (Task 2)

---

### Task 1: 자모 모양 확장

**Files:**
- Modify: `src/data/jamo.ts`
- Test: `tests/jamo.test.ts`

**Interfaces:**
- Consumes: `JAMO`, `ALTERNATES`, `XY`
- Produces:

```ts
export function pair(left: XY[][], right: XY[][]): XY[][]   // 왼쪽을 [0,0,48,100]에, 오른쪽을 [52,0,48,100]에. 순서는 왼쪽 전부 → 오른쪽 전부
export type Variant = 'side' | 'top' | 'mixed'
export function jamoStrokes(jamo: string, variant?: Variant, alternate?: boolean): XY[][]
```

`jamoStrokes`는 `jamo.variant`가 있으면 그것을, 없으면 기본 모양을 준다. 아래 쌍 자모는 `pair`로 만들며 `variant`와 `alternate`를 두 쪽에 그대로 넘긴다.

ㄲ=ㄱㄱ ㄸ=ㄷㄷ ㅃ=ㅂㅂ ㅆ=ㅅㅅ ㅉ=ㅈㅈ ㄳ=ㄱㅅ ㄵ=ㄴㅈ ㄶ=ㄴㅎ ㄺ=ㄹㄱ ㄻ=ㄹㅁ ㄼ=ㄹㅂ ㄽ=ㄹㅅ ㄾ=ㄹㅌ ㄿ=ㄹㅍ ㅀ=ㄹㅎ ㅄ=ㅂㅅ

**새 자모 데이터** (1단계와 같은 표기: 상자 안 0~100, 배열 순서가 획순)

| 키 | 획 |
|---|---|
| ㅋ.side | `[10,12 90,12 85,45 60,75 25,100]` `[14,48 84,48]` |
| ㅋ.top | `[12,15 85,15 85,90]` `[14,50 85,50]` |
| ㅐ | `[30,5 30,95]` `[30,50 70,50]` `[70,0 70,100]` |
| ㅒ | `[30,5 30,95]` `[30,35 70,35]` `[30,65 70,65]` `[70,0 70,100]` |
| ㅔ | `[10,50 40,50]` `[40,5 40,95]` `[70,0 70,100]` |
| ㅖ | `[10,35 40,35]` `[10,65 40,65]` `[40,5 40,95]` `[70,0 70,100]` |
| ㅐ.mixed | `[40,5 40,95]` `[40,50 70,50]` `[70,0 70,100]` |
| ㅓ.mixed (짧은 획이 ㅜ 아래) | `[25,82 60,82]` `[60,0 60,100]` |
| ㅔ.mixed | `[5,82 40,82]` `[40,5 40,95]` `[70,0 70,100]` |

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
const count = (j: string) => jamoStrokes(j).length
test('겹자모와 겹모음의 획수', () => {
  const COUNTS = { ㄲ:2,ㄸ:4,ㅃ:8,ㅆ:4,ㅉ:4, ㄳ:3,ㄵ:3,ㄶ:4,ㄺ:4,ㄻ:6,ㄼ:7,ㄽ:5,ㄾ:6,ㄿ:7,ㅀ:6,ㅄ:6, ㅐ:3,ㅒ:4,ㅔ:3,ㅖ:4 }
  for (const [j, n] of Object.entries(COUNTS)) expect([j, count(j)]).toEqual([j, n])
})
test('쌍 자모는 왼쪽을 다 쓰고 오른쪽을 쓴다', () => {
  const s = jamoStrokes('ㄺ')
  expect(Math.max(...s.slice(0, 3).flat().map(p => p[0]))).toBeLessThanOrEqual(48)
  expect(Math.min(...s[3].map(p => p[0]))).toBeGreaterThanOrEqual(52)
})
test('위치에 맞는 모양', () => {
  expect(jamoStrokes('ㄱ', 'side')).toEqual(JAMO['ㄱ.side'])
  expect(jamoStrokes('ㄴ', 'side')).toEqual(JAMO['ㄴ'])   // 변형이 없으면 기본
  expect(jamoStrokes('ㄲ', 'top')[0][2]).not.toEqual(jamoStrokes('ㄲ', 'side')[0][2])
})
test('대체 필순은 쌍 자모에도 적용', () => {
  expect(jamoStrokes('ㅉ', undefined, true)).toHaveLength(6)
})
```

- [ ] **Step 2: `npm test -- jamo`** — Expected: FAIL (`jamoStrokes` 없음)
- [ ] **Step 3: 구현**
- [ ] **Step 4: `npm test`** — Expected: PASS
- [ ] **Step 5: Commit** — `feat: add jamo shapes for every Hangul letter`

### Task 2: 음절 조합

**Files:**
- Create: `src/data/compose.ts`
- Modify: `src/data/glyphs.ts`, `tests/glyphs.test.ts`
- Test: `tests/compose.test.ts`

**Interfaces:**
- Consumes: `jamoStrokes`, `Variant`, `Layout`, `Glyph`
- Produces:

```ts
export function isSyllable(char: string): boolean                 // U+AC00~U+D7A3
export function decompose(char: string): { cho: string; jung: string; jong: string }  // 받침 없으면 ''
export type Piece = { label: Part['label']; jamo: string; variant?: Variant; box: [number, number, number, number] }
export function pieces(char: string): Piece[]
```

`getGlyph(char)`: 1단계의 8음절은 지금 상자를 그대로 쓰고, 그 밖의 음절은 `pieces`, 홑자모 24자는 지금과 같다. `GLYPH_CHARS`는 그대로 32자다.

**자모 순서**
- 첫소리: ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ
- 가운뎃소리: ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ
- 받침: (없음) ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ

**가운뎃소리 분류**
- 세로: ㅏㅐㅑㅒㅓㅔㅕㅖㅣ
- 가로: ㅗㅛㅜㅠㅡ
- 섞임(가로 부분 + 세로 부분, 이 순서로 씀): ㅘ=ㅗㅏ ㅙ=ㅗㅐ ㅚ=ㅗㅣ ㅝ=ㅜㅓ ㅞ=ㅜㅔ ㅟ=ㅜㅣ ㅢ=ㅡㅣ. `Part`는 하나이고 `jamo`는 겹모음 글자(ㅘ 등)다.

**상자** `[x,y,w,h]`

| 분류 | 받침 | 첫소리 | 가운뎃소리 | 받침 |
|---|---|---|---|---|
| 세로 | 없음 | `[12,18,44,58]` | `[46,10,48,80]` | |
| 가로 | 없음 | `[20,10,60,44]` | `[10,40,80,56]` | |
| 섞임 | 없음 | `[10,14,46,40]` | 가로 `[6,44,60,40]` 세로 `[48,10,46,80]` | |
| 세로 | 있음 | `[10,8,46,48]` | `[46,6,48,54]` | `[18,62,68,30]` |
| 가로 | 있음 | `[22,6,56,32]` | `[8,30,84,34]` | `[20,64,60,30]` |
| 섞임 | 있음 | `[10,6,44,34]` | 가로 `[6,32,60,32]` 세로 `[48,4,46,58]` | `[18,66,66,28]` |

**모양 선택:** 첫소리는 세로 분류면 `side`, 가로·섞임이면 `top`. 받침은 `top`. 섞임의 세로 부분은 `mixed`. 변형이 없는 자모는 기본 모양이 된다.

**대체 필순:** 지금처럼, 대체 필순이 있는 자모가 하나라도 있으면 그 자모를 모두 대체로 바꾼 `layouts[1]`을 더한다.

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/glyphs.test.ts`의 '없는 글자는 오류'에서 `'뷁'`(이제 조합 가능)을 `'A'`로 바꾼다.

```ts
const ALL = Array.from({ length: 11172 }, (_, i) => String.fromCharCode(0xac00 + i))
test('분해', () => {
  expect(decompose('닭')).toEqual({ cho:'ㄷ', jung:'ㅏ', jong:'ㄺ' })
  expect(decompose('의')).toEqual({ cho:'ㅇ', jung:'ㅢ', jong:'' })
})
test('획수', () => {
  for (const [c, n] of Object.entries({ 닭:8, 꽃:7, 훨:10, 값:9, 왜:6, 빼:11 }))
    expect([c, getGlyph(c).layouts[0].strokes.length]).toEqual([c, n])
})
test('모든 음절이 칸 안에 있고 parts가 획 전체를 덮는다', () => {
  for (const c of ALL) for (const l of getGlyph(c).layouts) {
    expect(l.strokes.flat().every(([x, y]) => x >= 0 && x <= 100 && y >= 0 && y <= 100)).toBe(true)
    expect(l.parts.at(-1)!.to).toBe(l.strokes.length)
  }
})
test('1단계 글자의 모양은 그대로', () => {
  const first = (c: string) => getGlyph(c).layouts[0].strokes[0][0]
  expect(first('가')[0]).toBeCloseTo(16.4); expect(first('가')[1]).toBeCloseTo(24.96)
  expect(first('몸')[0]).toBeCloseTo(33.36); expect(first('몸')[1]).toBeCloseTo(10.5)
})
test('본보기 그대로 쓰면 문제 없음 (음절 37개마다 하나)', () => {
  for (const c of ALL.filter((_, i) => i % 37 === 0))
    expect([c, grade(write(getGlyph(c).layouts[0].strokes), getGlyph(c), 'general').issues]).toEqual([c, []])
})
test('획이 가장 많은 글자도 1초 안에 채점', () => {
  const c = ALL.reduce((a, b) => getGlyph(b).layouts[0].strokes.length > getGlyph(a).layouts[0].strokes.length ? b : a)
  expect(getGlyph(c).layouts[0].strokes).toHaveLength(20)
  const strokes = write(getGlyph(c).layouts[0].strokes)
  const start = performance.now()
  grade(strokes, getGlyph(c), 'general')
  expect(performance.now() - start).toBeLessThan(1000)
})
test('익힌 ★과 시험 기록이 쓰는 32자는 그대로', () => expect(GLYPH_CHARS).toHaveLength(32))
```

- [ ] **Step 2: `npm test -- compose`** — Expected: FAIL
- [ ] **Step 3: `compose.ts` 구현, `glyphs.ts`가 사용**

`glyphs.ts`의 1단계 8음절 표는 `Piece` 형식으로 옮기고 값은 바꾸지 않는다. `compose.ts`와 `glyphs.ts`는 타입만 서로 참조한다(순환 실행 의존 없음).

- [ ] **Step 4: `npm test`** — Expected: PASS. 채점 테스트에서 문제가 나오는 음절이 있으면 상자나 자모 좌표를 고친다(채점 값은 바꾸지 않는다). 시간 테스트가 넘으면 `match.ts`의 비교 계산을 줄인다.
- [ ] **Step 5: Commit** — `feat: compose every Hangul syllable from jamo`

### Task 3: 낱말 연습과 직접 입력

**Files:**
- Create: `src/data/words.ts`, `src/practice/input-text.ts`
- Modify: `src/ui/app.ts`, `src/ui/guide.ts`, `src/ui/style.css`, `README.md`
- Test: `tests/words.test.ts`

**Interfaces:**
- Consumes: `getGlyph`, `isSyllable`
- Produces:

```ts
export type Word = { id: string; theme: string; text: string }
export const WORDS: Word[]
export function syllables(text: string): string[]   // 한글 음절만, 앞에서부터 최대 20개
```

**낱말** (`문구모음.md`의 1단계 한글)

| id | theme | text |
|---|---|---|
| K001 | 속담·명언 | 티끌 모아 태산 |
| K005 | 문학 | 별 하나에 사랑 |
| K012 | 연설 | 높은 문화의 힘 |
| K015 | 일상 | 아침 햇살 |
| K018 | 학교 | 우리 교실 |
| K021 | 편지 | 고맙습니다 |
| K024 | 업무 | 회의 일정 |

**화면**
- 목록: "자모와 글자"(지금의 32자) 위에 "낱말"(7개 버튼: 테마와 낱말)과 "직접 입력"(입력칸 + 연습하기).
- 연습은 글자 목록(queue)을 받는다. 상단에 말 전체를 보이고 지금 글자를 강조한다. "다음 글자"는 queue의 다음 글자, 마지막이면 "목록으로". 32자에서 시작하면 지금처럼 32자를 순서대로 돈다.
- 낱말 버튼에는 그 말의 글자를 모두 익히면 ★.
- 직접 입력에 한글 음절이 없으면 "한글 글자를 적어 주세요."
- 시험 모드의 낱말·직접 입력도 같은 방식으로 기록한다.
- 획순 보기에서 획이 8개를 넘으면 지금 쓰는 획의 번호만 보인다.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
test('한글 음절만 남긴다', () => {
  expect(syllables('티끌 모아, abc 12!')).toEqual(['티','끌','모','아'])
  expect(syllables('ㅋㅋ ㅘ')).toEqual([])
})
test('앞 20글자까지', () => expect(syllables('가'.repeat(30))).toHaveLength(20))
test('낱말 7개는 모두 연습할 수 있다', () => {
  expect(WORDS).toHaveLength(7)
  for (const w of WORDS) for (const c of syllables(w.text)) expect(() => getGlyph(c)).not.toThrow()
})
```

- [ ] **Step 2: `npm test -- words`** — Expected: FAIL
- [ ] **Step 3: 구현** — 직접 입력한 글은 화면에 `textContent`로만 넣고 저장하지 않는다.
- [ ] **Step 4: `npm test && npm run build`** — Expected: PASS, 빌드 성공
- [ ] **Step 5: 브라우저에서 확인** (1280×800, 800×1150)
  - "아침 햇살"을 골라 첫 글자를 끝내면 "다음 글자"로 "침"이 열린다.
  - "값 꿇 왜"를 직접 입력해 획순 보기의 모양이 읽을 만하다.
  - 낱말 버튼과 직접 입력칸이 두 화면 크기에서 잘리지 않고, 콘솔 오류가 없다.
- [ ] **Step 6: Commit** — `feat: practise words and typed text syllable by syllable`
- [ ] **Step 7: 사용자 확인 요청** — 갤럭시탭에서 낱말 7개와 받침·겹모음 글자의 모양, 필순을 확인받는다.

---

## 이 계획에 넣지 않는 것

문장 채점과 2·3단계 문구(②), 진단과 전후 비교(③), 사인펜·붓펜(④), 프로필·기록 보존(⑤), 영어·일본어.
