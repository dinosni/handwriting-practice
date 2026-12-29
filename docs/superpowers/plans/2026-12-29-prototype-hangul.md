# 1단계 한글 시험판 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 갤럭시탭에서 S펜으로 한글 32자를 네 단계로 연습하고 고칠 점을 알려주는 시험판을 만든다.

**Architecture:** 서버 없는 정적 웹페이지. 획 데이터와 채점은 화면과 분리한 순수 함수로 두어 태블릿 없이 테스트한다. 시험 모드에서 모은 실제 획을 PC에서 다시 채점해 1단계 통과 기준을 잰다.

**Tech Stack:** Vite 8, TypeScript 7, Vitest 5, Canvas 2D, Node 24. UI 프레임워크 없음.

**Spec:** `설계서.md` (§13의 1단계)

## Global Constraints

- 시험 기기는 갤럭시탭 + S펜. 기준 브라우저는 Chrome, 삼성 인터넷은 확인만 한다.
- 설치 없이 브라우저에서 실행한다. 서버와 회원가입이 없다. 글씨와 기록은 기기 밖으로 보내지 않는다.
- 좌표는 모두 **칸 = 0~100** 단위다. 화면 픽셀로 저장하지 않는다.
- 펜은 연필과 볼펜 두 가지. 펜은 보이는 모양만 바꾸고 채점에 영향을 주지 않는다.
- 질감보다 반응 속도를 우선한다.
- 획순·방향이 다른 것은 `advice`(권장 안내)이며 실패가 아니다.
- 결과 화면은 고칠 점을 최대 2개 보여준다. 맞고 틀림은 색만으로 나타내지 않고 ✓/✕ 모양과 글을 함께 쓴다.
- 화면 안내는 한국어. 글꼴은 OFL인 Gowun Dodum을 npm(`@fontsource/gowun-dodum`)으로 함께 배포한다.
- `scripts/`를 Node로 바로 실행하므로 상대 import에는 `.ts` 확장자를 붙이고, `tsconfig`에 `strict`, `noEmit`, `allowImportingTsExtensions`, `erasableSyntaxOnly`를 켠다.

## Review Focus

1. 쓰는 중 손바닥이나 손가락이 닿음 → 무시하고 획이 끊기지 않는다. (Task 5)
2. 쓰는 중 화면 회전·크기 변경 → 쓴 획이 칸의 같은 자리에 다시 그려진다. (Task 5)
3. 화면 가장자리 제스처 등으로 펜 입력이 취소됨 → 그리던 획만 버린다. (Task 5)
4. 실수로 점이 찍힘 → 채점에서 무시한다. (Task 4)
5. 두 획을 이어 씀(악필에 흔함) → "획을 나눠 쓰기"를 알려주고 획순 안내는 하지 않는다. (Task 4)

## 파일 구조

| 파일 | 책임 |
|---|---|
| `src/types.ts` | 공용 타입 |
| `src/data/jamo.ts`, `src/data/glyphs.ts` | 자모 획 모양, 32자 조합 |
| `src/grade/geometry.ts`, `match.ts`, `grade.ts`, `thresholds.ts` | 채점 (순수 함수) |
| `src/ink/input.ts`, `pens.ts` | 펜 입력, 펜 모양 |
| `src/practice/stages.ts`, `src/store.ts` | 네 단계 진행, 설정·기록 |
| `src/ui/app.ts`, `guide.ts`, `style.css`, `src/main.ts`, `index.html` | 화면 |
| `src/testmode/records.ts`, `scripts/evaluate.ts` | 시험 기록과 통과율 계산 |

---

### Task 1: 프로젝트 뼈대와 기하 함수

**Files:**
- Create: `package.json`, `tsconfig.json`, `.gitignore`, `index.html`, `src/main.ts`, `src/types.ts`, `src/grade/geometry.ts`
- Test: `tests/geometry.test.ts`

**Interfaces:**
- Produces (`src/types.ts`):

```ts
export type XY = [number, number]
export type Point = { x: number; y: number; p: number; tilt: number; t: number } // p 0..1, tilt 도, t ms
export type Stroke = Point[]
export type Level = 'child' | 'general'
```

- Produces (`geometry.ts`): `pathLength(s: XY[]): number`, `resample(s: XY[], n: number): XY[]`, `bbox(ss: XY[][]): { x, y, w, h, cx, cy }`, `meanDistance(a: XY[], b: XY[]): number` (같은 길이의 배열, 점끼리 거리의 평균)

- [ ] **Step 1: 뼈대 만들기**

`git init` 후 `npm init -y`, `npm i -D vite@^8 vitest@^5 typescript@^7`. `package.json`에 `"type": "module"`과 scripts: `dev: vite`, `build: tsc && vite build`, `test: vitest run`, `evaluate: node scripts/evaluate.ts`. `.gitignore`는 `node_modules`, `dist`, `test-data`.

- [ ] **Step 2: 실패하는 테스트 작성**

```ts
test('resample은 등간격 n개 점을 만든다', () => {
  expect(resample([[0,0],[10,0]], 3)).toEqual([[0,0],[5,0],[10,0]])
})
test('길이 0인 획도 n개 점이 된다', () => {
  expect(resample([[4,4]], 3)).toEqual([[4,4],[4,4],[4,4]])
})
test('bbox는 중심을 준다', () => {
  expect(bbox([[[0,0]], [[10,20]]])).toMatchObject({ w: 10, h: 20, cx: 5, cy: 10 })
})
```

- [ ] **Step 3: `npm test` 실행** — Expected: FAIL (모듈 없음)
- [ ] **Step 4: `geometry.ts`의 네 함수 구현**
- [ ] **Step 5: `npm test`, `npm run build`** — Expected: 둘 다 성공
- [ ] **Step 6: Commit** — 설계서, 문구 모음, 이 계획서를 포함해 `chore: scaffold prototype`

### Task 2: 획 데이터 32자

**Files:**
- Create: `src/data/jamo.ts`, `src/data/glyphs.ts`
- Test: `tests/glyphs.test.ts`

**Interfaces:**
- Consumes: `XY`
- Produces:

```ts
export type Part = { label: '첫소리' | '가운뎃소리' | '받침' | '자모'; jamo: string; from: number; to: number } // to는 제외
export type Layout = { strokes: XY[][]; parts: Part[] }
export type Glyph = { char: string; layouts: Layout[] } // layouts[0]이 권장 필순
export const GLYPH_CHARS: string[]
export function getGlyph(char: string): Glyph
```

**자모 데이터** (`jamo.ts`): 자모 상자 안 0~100 좌표. 배열 순서가 획순, 점 순서가 방향이다. `O(cx,cy,r)`은 맨 위에서 시작해 화면상 반시계 방향으로 도는 닫힌 원(점 33개)이다.

| 자모 | 획 |
|---|---|
| ㄱ | `[10,15 85,15 80,85]` |
| ㄱ.side (세로모음 왼쪽) | `[10,12 90,12 85,45 60,75 25,100]` |
| ㄱ.top (가로모음 위) | `[10,15 85,15 85,90]` |
| ㄴ | `[15,10 15,85 90,85]` |
| ㄷ | `[18,15 85,15]` `[18,15 18,85 90,85]` |
| ㄹ | `[15,10 85,10 85,50]` `[15,50 85,50]` `[15,50 15,90 90,90]` |
| ㅁ | `[18,15 18,85]` `[18,15 82,15 82,85]` `[18,85 82,85]` |
| ㅂ | `[20,10 20,90]` `[80,10 80,90]` `[20,50 80,50]` `[20,90 80,90]` |
| ㅅ | `[50,10 38,50 10,90]` `[43,40 65,68 90,90]` |
| ㅇ | `O(50,50,40)` |
| ㅈ | `[15,15 85,15 55,50 10,90]` `[52,53 90,90]` |
| ㅊ | `[38,2 62,2]` `[15,22 85,22 55,55 10,92]` `[52,58 90,92]` |
| ㅋ | `[12,15 85,15 75,90]` `[14,50 80,50]` |
| ㅌ | `[18,12 85,12]` `[18,48 80,48]` `[18,12 18,88 90,88]` |
| ㅍ | `[12,15 88,15]` `[35,15 35,85]` `[65,15 65,85]` `[8,85 92,85]` |
| ㅎ | `[40,5 60,5]` `[15,27 85,27]` `O(50,69,25)` |
| ㅏ | `[40,0 40,100]` `[40,50 75,50]` |
| ㅑ | `[40,0 40,100]` `[40,35 75,35]` `[40,65 75,65]` |
| ㅓ | `[25,50 60,50]` `[60,0 60,100]` |
| ㅕ | `[25,35 60,35]` `[25,65 60,65]` `[60,0 60,100]` |
| ㅗ | `[50,25 50,60]` `[0,60 100,60]` |
| ㅛ | `[35,25 35,60]` `[65,25 65,60]` `[0,60 100,60]` |
| ㅜ | `[0,40 100,40]` `[50,40 50,90]` |
| ㅠ | `[0,40 100,40]` `[35,40 35,90]` `[65,40 65,90]` |
| ㅡ | `[0,50 100,50]` |
| ㅣ | `[50,0 50,100]` |

**함께 인정하는 필순** (`layouts[1]`):
- ㅈ: `[15,15 85,15]` `[50,15 40,55 10,90]` `[48,45 90,90]`
- ㅊ: `[38,2 62,2]` `[15,22 85,22]` `[50,22 40,60 10,92]` `[48,52 90,92]`

**조합** (`glyphs.ts`): `자모 [x,y,w,h]`는 자모 좌표 `(u,v)`를 `(x+u*w/100, y+v*h/100)`로 옮긴다. 홑자모 24자는 모두 상자 `[20,20,60,60]`.

| 글자 | 첫소리 | 가운뎃소리 | 받침 |
|---|---|---|---|
| 가 | ㄱ.side `[12,18,44,58]` | ㅏ `[46,10,48,80]` | |
| 나 | ㄴ `[12,22,42,52]` | ㅏ `[46,10,48,80]` | |
| 다 | ㄷ `[12,22,42,52]` | ㅏ `[46,10,48,80]` | |
| 소 | ㅅ `[22,10,56,44]` | ㅗ `[10,40,80,60]` | |
| 우 | ㅇ `[24,8,52,46]` | ㅜ `[10,38,80,56]` | |
| 한 | ㅎ `[10,8,46,52]` | ㅏ `[46,6,48,58]` | ㄴ `[18,62,68,30]` |
| 글 | ㄱ.top `[18,8,64,34]` | ㅡ `[8,36,84,20]` | ㄹ `[18,58,64,36]` |
| 몸 | ㅁ `[24,6,52,30]` | ㅗ `[8,30,84,34]` | ㅁ `[24,62,52,32]` |

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
const COUNTS = { ㄱ:1,ㄴ:1,ㄷ:2,ㄹ:3,ㅁ:3,ㅂ:4,ㅅ:2,ㅇ:1,ㅈ:2,ㅊ:3,ㅋ:2,ㅌ:3,ㅍ:4,ㅎ:3,
  ㅏ:2,ㅑ:3,ㅓ:2,ㅕ:3,ㅗ:2,ㅛ:3,ㅜ:2,ㅠ:3,ㅡ:1,ㅣ:1, 가:3,나:3,다:4,소:4,우:3,한:6,글:5,몸:8 }
test('32자의 권장 획수', () => {
  expect(GLYPH_CHARS).toHaveLength(32)
  for (const [c, n] of Object.entries(COUNTS)) expect(getGlyph(c).layouts[0].strokes).toHaveLength(n)
})
test('모든 점이 칸 안에 있고 parts가 획 전체를 덮는다', () => {
  for (const c of GLYPH_CHARS) for (const l of getGlyph(c).layouts) {
    for (const [x,y] of l.strokes.flat()) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(100); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(100) }
    expect(l.parts.flatMap(p => Array.from({length: p.to - p.from}, (_, i) => p.from + i))).toEqual(l.strokes.map((_, i) => i))
  }
})
test('ㅇ은 위에서 왼쪽으로 돈다', () => {
  const s = getGlyph('ㅇ').layouts[0].strokes[0]
  expect(s[8][0]).toBeLessThan(s[0][0])
})
test('ㅈ·ㅊ은 대체 필순이 있다', () => {
  expect(getGlyph('ㅈ').layouts[1].strokes).toHaveLength(3)
  expect(getGlyph('ㅊ').layouts[1].strokes).toHaveLength(4)
})
```

- [ ] **Step 2: `npm test -- glyphs`** — Expected: FAIL
- [ ] **Step 3: 두 파일 구현**
- [ ] **Step 4: `npm test`** — Expected: PASS
- [ ] **Step 5: Commit** — `feat: add stroke data for 32 Hangul glyphs`

글자 모양과 필순은 Task 7에서 화면의 "획순 보기"로 사람이 확인한다.

### Task 3: 획 짝짓기

**Files:**
- Create: `src/grade/match.ts`
- Test: `tests/match.test.ts`

**Interfaces:**
- Consumes: `resample`, `meanDistance`
- Produces: `matchStrokes(user: XY[][], template: XY[][]): { order: number[]; reversed: boolean[]; dist: number[] }` — 두 배열의 길이는 같다. `order[i]`는 본보기 i번 획에 짝지은 사용자 획 번호.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
const T: XY[][] = [[[0,0],[0,50]], [[0,25],[30,25]]]
test('같으면 그대로', () => expect(matchStrokes(T, T)).toMatchObject({ order:[0,1], reversed:[false,false], dist:[0,0] }))
test('순서를 바꿔 써도 짝을 찾는다', () => expect(matchStrokes([T[1], T[0]], T).order).toEqual([1,0]))
test('거꾸로 쓴 획을 표시한다', () => expect(matchStrokes([[[0,50],[0,0]], T[1]], T).reversed).toEqual([true,false]))
test('원은 다른 점에서 시작해도 같은 방향이면 reversed가 아니다', () => {
  const c = getGlyph('ㅇ').layouts[0].strokes[0]
  const shifted = [...c.slice(8, -1), ...c.slice(0, 9)]
  const r = matchStrokes([shifted], [c])
  expect(r.reversed).toEqual([false]); expect(r.dist[0]).toBeLessThan(2)
})
test('시계 방향 원은 reversed', () => {
  const c = getGlyph('ㅇ').layouts[0].strokes[0]
  expect(matchStrokes([[...c].reverse()], [c]).reversed).toEqual([true])
})
```

- [ ] **Step 2: `npm test -- match`** — Expected: FAIL
- [ ] **Step 3: `matchStrokes` 구현**

획마다 32점으로 다시 나눠 `meanDistance`를 비용으로 쓴다. 비용은 정방향과 역방향 중 작은 값이며, 역방향이 정방향의 0.7배보다 작을 때만 `reversed`. 본보기 획이 닫혀 있으면(시작과 끝 거리 < 1) 시작점을 32칸 돌려 가며 최솟값을 쓴다. 전체 비용이 최소인 짝은 비트마스크 DP로 찾는다(최대 8획).

- [ ] **Step 4: `npm test`** — Expected: PASS
- [ ] **Step 5: Commit** — `feat: match user strokes to template strokes`

### Task 4: 채점

**Files:**
- Create: `src/grade/thresholds.ts`, `src/grade/grade.ts`, `tests/helpers.ts`
- Test: `tests/grade.test.ts`

**Interfaces:**
- Consumes: `Glyph`, `getGlyph`, `matchStrokes`, `geometry.ts`, `Stroke`, `Level`
- Produces:

```ts
export type IssueCode = 'empty'|'strokeCount'|'proportion'|'shape'|'size'|'position'|'tilt'|'strokeOrder'|'strokeDirection'
export type Issue = { code: IssueCode; kind: 'fix'|'advice'; message: string }
export type GradeResult = { passed: boolean; issues: Issue[]; feedback: Issue[]; layout: Layout }
export function grade(strokes: Stroke[], glyph: Glyph, level: Level): GradeResult
```

`passed`는 `fix`가 하나도 없을 때. `issues`는 위 `IssueCode` 선언 순서로 정렬하고 `feedback`은 앞의 2개.

**`thresholds.ts`** (시험 후 조정할 값은 여기에만 둔다):

| 항목 | general | child |
|---|---|---|
| 모양: 획 평균 거리 | 8 | 12 |
| 크기: 긴 변 비율 허용 범위 | 0.75~1.25 | 0.65~1.35 |
| 위치: 중심 거리 | 12 | 18 |
| 기울기(도) | 8 | 12 |
| 부분 비율 (`r`보다 작거나 `1/r`보다 크면) | 0.75 | 0.65 |

공통: 길이 2 미만인 획은 버린다.

**판정 순서**
1. 버릴 획을 버린다. 남은 획이 없으면 `empty`.
2. 획수가 같은 layout 중 짝짓기 비용 합이 가장 작은 것을 고른다. 없으면 `strokeCount`이고 `layouts[0]`을 쓴다.
3. 크기와 위치는 **원래 좌표**의 bbox를 본보기 bbox와 비교한다.
4. 모양 비교용으로 사용자 글자를 정규화한다. 배율 `max(Tw,Th)/max(Uw,Uh)`(가로세로 같은 배율), 중심 맞춤.
5. 기울기: 점이 2개인 수평·수직 본보기 획에 짝지은 획의 시작–끝 각도 차(역방향은 뒤집어 계산)의 평균. 한계를 넘으면 `tilt`를 내고 그만큼 되돌린 뒤 아래를 비교한다.
6. 부분(`parts`가 2개 이상일 때): 부분별 bbox 긴 변의 비율로 `proportion`.
7. `shape`: `proportion`으로 걸린 부분을 뺀 획의 평균 거리가 한계를 넘거나, 한 획이라도 한계의 1.6배를 넘을 때.
8. 획수가 다를 때는 5~7 대신 전체 점구름의 양방향 평균 최근접 거리로 `shape`를 본다. `strokeOrder`, `strokeDirection`은 내지 않는다.

**안내 문구** (`kind: 'advice'`는 마지막 두 개)

| code | message |
|---|---|
| empty | 글자를 써 주세요. |
| strokeCount | {n}획으로 나눠 써 보세요. |
| proportion | {첫소리·가운뎃소리·받침} {자모}이(가) 작아요. / 커요. |
| shape | {부분} {자모}의 모양을 본보기와 비교해 보세요. (홑자모는 "모양을 본보기와 비교해 보세요.") |
| size | 글자가 작아요. 칸을 더 채워 보세요. / 글자가 커요. 칸에 여유를 두세요. |
| position | 글자가 {왼쪽·오른쪽·위·아래}으로/로 치우쳤어요. (더 많이 벗어난 축) |
| tilt | 획이 기울었어요. 가로는 수평, 세로는 수직으로 그어 보세요. |
| strokeOrder | 권장 순서가 있어요. 획순 보기를 눌러 확인해 보세요. |
| strokeDirection | {k}번째 획은 반대쪽에서 시작해 보세요. |

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/helpers.ts`: `write(strokes: XY[][]): Stroke[]` (점 사이를 채우고 `p:0.5, tilt:0, t` 증가), `scale(ss, k)`, `shift(ss, dx, dy)`, `rotate(ss, deg)` — 배율과 회전은 bbox 중심 기준.

```ts
const t = (c: string) => getGlyph(c).layouts[0].strokes
const codes = (c: string, ss: XY[][], level: Level = 'general') => grade(write(ss), getGlyph(c), level).issues.map(i => i.code)
test('본보기 그대로면 32자 모두 문제 없음', () => {
  for (const c of GLYPH_CHARS) for (const l of ['general','child'] as const) expect([c, codes(c, t(c), l)]).toEqual([c, []])
})
test('방향이 반대면 통과하되 안내', () => {
  const r = grade(write([[...t('ㅣ')[0]].reverse()]), getGlyph('ㅣ'), 'general')
  expect(r.passed).toBe(true); expect(r.issues.map(i => i.code)).toEqual(['strokeDirection'])
})
test('획순이 다르면 통과하되 안내', () => {
  const [a,b,c] = t('가'); const r = grade(write([b,c,a]), getGlyph('가'), 'general')
  expect(r.passed).toBe(true); expect(r.issues.map(i => i.code)).toContain('strokeOrder')
})
test('크기', () => {
  expect(codes('가', scale(t('가'), 0.5))).toContain('size')
  expect(codes('가', scale(t('가'), 1.5))).toContain('size')
  expect(codes('가', scale(t('가'), 0.7))).toContain('size')
  expect(codes('가', scale(t('가'), 0.7), 'child')).toEqual([])
})
test('위치', () => {
  const r = grade(write(shift(t('가'), 20, 0)), getGlyph('가'), 'general')
  expect(r.issues.find(i => i.code === 'position')?.message).toContain('오른쪽')
})
test('기울기만 틀리면 모양은 지적하지 않는다', () => {
  expect(codes('가', rotate(t('가'), 15))).toContain('tilt')
  expect(codes('가', rotate(t('가'), 15))).not.toContain('shape')
})
test('작은 받침', () => {
  const s = t('한'); const r = grade(write([...s.slice(0,5), ...scale(s.slice(5), 0.5)]), getGlyph('한'), 'general')
  expect(r.issues.find(i => i.code === 'proportion')?.message).toContain('받침')
})
test('다른 글자는 실패', () => {
  expect(grade(write(t('ㅓ')), getGlyph('ㅏ'), 'general').passed).toBe(false)
  expect(codes('ㄱ', t('ㄴ'))).toContain('shape')
})
test('이어 쓰면 획수를 알려주고 획순 안내는 없다', () => {
  const [a,b] = t('ㄷ'); const c = codes('ㄷ', [[...a, ...b]])
  expect(c).toContain('strokeCount'); expect(c).not.toContain('strokeOrder')
})
test('실수로 찍은 점은 무시', () => expect(codes('ㄱ', [...t('ㄱ'), [[90,90],[90.5,90]]])).toEqual([]))
test('빈 입력', () => expect(codes('ㄱ', [])).toEqual(['empty']))
test('대체 필순도 통과', () => expect(codes('ㅊ', getGlyph('ㅊ').layouts[1].strokes)).toEqual([]))
```

- [ ] **Step 2: `npm test -- grade`** — Expected: FAIL
- [ ] **Step 3: `thresholds.ts`, `grade.ts` 구현**
- [ ] **Step 4: `npm test`** — Expected: PASS. 표의 값으로 통과하지 않는 테스트가 있으면 테스트를 지우거나 느슨하게 하지 말고, 원인과 바꾸려는 값을 사용자에게 알린다.
- [ ] **Step 5: Commit** — `feat: grade handwriting and explain what to fix`

### Task 5: 펜 입력과 펜 모양

**Files:**
- Create: `src/ink/input.ts`, `src/ink/pens.ts`
- Test: `tests/ink.test.ts`

**Interfaces:**
- Produces:

```ts
// input.ts
export function createSession(): {
  down(e: PenEvent): void; move(e: PenEvent): void; up(e: PenEvent): void; cancel(e: PenEvent): void
  undo(): void; clear(): void
  strokes(): Stroke[]; current(): Stroke | null
}
export type PenEvent = { id: number; type: 'pen'|'touch'|'mouse'; x: number; y: number; pressure: number; tiltX: number; tiltY: number; t: number } // x,y는 칸 좌표
export function toCell(clientX: number, clientY: number, rect: { left: number; top: number; width: number }): XY
export function attach(canvas: HTMLCanvasElement, session: ReturnType<typeof createSession>, onChange: () => void): () => void
// pens.ts
export type PenKind = 'pencil' | 'ballpoint'
export function penStyle(kind: PenKind, p: number, tilt: number): { width: number; alpha: number; color: string }
export function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, kind: PenKind, pxPerUnit: number): void
```

- [ ] **Step 1: 실패하는 테스트 작성** (`ev(id, type, x, y, pressure = 0.5)` 도우미 포함)

```ts
test('펜을 한 번이라도 쓰면 손가락은 무시', () => {
  const s = createSession()
  s.down(ev(1,'pen',0,0)); s.down(ev(2,'touch',50,50)); s.move(ev(2,'touch',60,60)); s.move(ev(1,'pen',10,0)); s.up(ev(1,'pen',10,0))
  s.down(ev(3,'touch',5,5)); s.up(ev(3,'touch',5,5))
  expect(s.strokes()).toHaveLength(1); expect(s.strokes()[0].at(-1)!.x).toBe(10)
})
test('펜 전에는 손가락으로 쓸 수 있다', () => { /* touch down·up 1획 */ })
test('먼저 닿은 손바닥은 펜이 닿으면 버린다', () => {
  const s = createSession(); s.down(ev(1,'touch',80,90)); s.down(ev(2,'pen',0,0)); s.up(ev(2,'pen',5,5)); s.up(ev(1,'touch',80,90))
  expect(s.strokes()).toHaveLength(1); expect(s.strokes()[0][0].x).toBe(0)
})
test('cancel은 그리던 획만 버린다', () => { /* 1획 완료 후 2번째 down → cancel → 길이 1 */ })
test('undo, clear', () => { /* 2획 → undo → 1 → clear → 0 */ })
test('칸 크기가 바뀌어도 같은 칸 좌표', () => {
  expect(toCell(150,150,{left:100,top:100,width:200})).toEqual([25,25])
  expect(toCell(200,200,{left:100,top:100,width:400})).toEqual([25,25])
})
test('볼펜 굵기는 일정, 연필은 필압과 기울기에 반응', () => {
  expect(penStyle('ballpoint',0.1,0).width).toBe(penStyle('ballpoint',0.9,60).width)
  expect(penStyle('pencil',0.9,0).alpha).toBeGreaterThan(penStyle('pencil',0.1,0).alpha)
  expect(penStyle('pencil',0.5,60).width).toBeGreaterThan(penStyle('pencil',0.5,0).width)
})
```

- [ ] **Step 2: `npm test -- ink`** — Expected: FAIL
- [ ] **Step 3: 구현**

`penStyle` 값: 볼펜 `width 1.2, alpha 1, #1a2a6c`. 연필 `width (1.4 + 0.8p) × (1 + min(tilt,60)/60), alpha 0.45 + 0.45p, #333333`, 입자감은 `drawStroke`에서 점을 흩뿌려 만든다. `tilt = max(|tiltX|, |tiltY|)`. 펜이 아니거나 `pressure`가 0이면 속도(칸/ms)로 `p = clamp(0.8 - 2×속도, 0.2, 0.8)`.

`attach`: `setPointerCapture`, `preventDefault`, `contextmenu` 차단. `getCoalescedEvents`는 있을 때만 쓴다(보안 연결이 아니면 없음). `pointercancel` → `cancel`. 그리는 중인 획은 `requestAnimationFrame`마다 늘어난 구간만 그린다.

- [ ] **Step 4: `npm test`** — Expected: PASS
- [ ] **Step 5: Commit** — `feat: add pen input with palm rejection and two pens`

### Task 6: 네 단계 진행과 저장

**Files:**
- Create: `src/practice/stages.ts`, `src/store.ts`
- Test: `tests/stages.test.ts`

**Interfaces:**
- Produces:

```ts
export type Stage = 'watch'|'trace'|'copy'|'blank'|'done'
export function advance(stage: Stage, passed: boolean): Stage // watch는 passed와 무관하게 trace
export type Settings = { level: Level; leftHanded: boolean; pen: PenKind }
export function createStore(storage: Storage | null): {
  settings(): Settings; saveSettings(s: Settings): void
  mastered(): string[]; markMastered(char: string): void
}
```

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
test('통과하면 다음 단계, 실패하면 그대로', () => {
  expect(advance('watch', false)).toBe('trace')
  expect(advance('trace', true)).toBe('copy'); expect(advance('copy', false)).toBe('copy')
  expect(advance('blank', true)).toBe('done'); expect(advance('done', true)).toBe('done')
})
test('기본 설정', () => expect(createStore(null).settings()).toEqual({ level:'general', leftHanded:false, pen:'pencil' }))
test('깨진 저장값이나 저장 실패에도 동작', () => {
  const bad = { getItem: () => '{', setItem: () => { throw new Error('quota') } } as unknown as Storage
  const s = createStore(bad); expect(s.mastered()).toEqual([])
  expect(() => s.markMastered('가')).not.toThrow(); expect(s.mastered()).toEqual(['가'])
})
```

- [ ] **Step 2: `npm test -- stages`** — Expected: FAIL
- [ ] **Step 3: 구현** (`markMastered`는 중복 없이, 메모리에도 보관)
- [ ] **Step 4: `npm test`** — Expected: PASS
- [ ] **Step 5: Commit** — `feat: add four practice stages and local store`

### Task 7: 화면

**Files:**
- Create: `src/ui/app.ts`, `src/ui/guide.ts`, `src/ui/style.css`
- Modify: `index.html`, `src/main.ts`, `package.json` (`@fontsource/gowun-dodum`)

**Interfaces:**
- Consumes: Task 2, 4, 5, 6의 모든 함수
- Produces: `startApp(root: HTMLElement): void`, `drawGrid(ctx, size)`, `drawTemplate(ctx, layout, size, alpha)`, `animate(ctx, layout, size): { done: Promise<void>; stop(): void }`

**화면 구성**
- **고르기:** 32자 버튼. 익힌 글자는 ★.
- **연습:** 가운데 정사각 원고지 칸(점선 십자). 캔버스는 안내선, 먹, 그리는 중 3겹. 도구: 연필/볼펜, 되돌리기, 지우기, 획순 보기, 다 썼어요. 설정: 어린이/일반, 왼손잡이.
- **단계별 칸:** `watch` 획순 애니메이션(획 번호와 시작점 표시) 후 "따라 쓰기"로 넘어감 · `trace` 흐린 본보기(alpha 0.2) · `copy` 빈칸 + 옆에 작은 본보기 · `blank` 빈칸, 위에 글자 이름만 잠깐(2초) 표시.
- **결과:** ✓ 잘 썼어요 / ✕ 다시 해 봐요, `feedback` 문장, 내 획과 본보기 겹쳐 보기, "다시 쓰기" 또는 "다음 단계". `blank` 통과 시 `markMastered`.
- **왼손잡이:** 도구와 `copy` 본보기를 오른쪽으로 옮긴다. (기본은 도구·본보기 왼쪽)

**갤럭시탭 처리:** 칸에 `touch-action: none; user-select: none`, `<meta name="color-scheme" content="light">`(강제 다크 모드 방지), `devicePixelRatio`로 캔버스 배율, 크기·방향이 바뀌면 저장된 칸 좌표로 전부 다시 그린다. 칸 한 변은 가로·세로 화면 모두에서 도구와 겹치지 않는 최댓값.

- [ ] **Step 1: 구현**
- [ ] **Step 2: `npm test && npm run build`** — Expected: 성공
- [ ] **Step 3: 브라우저에서 확인** (`npm run dev`, 창 크기 1280×800과 800×1280)
  - ㄱ을 골라 `watch → trace → copy → blank → ★`까지 마우스로 통과한다.
  - 일부러 작게 쓰면 "글자가 작아요"가 나온다.
  - 쓰는 중 창 크기를 바꿔도 획이 칸의 같은 자리에 있다.
  - 콘솔 오류가 없다.
- [ ] **Step 4: Commit** — `feat: add practice screen`
- [ ] **Step 5: 사용자 확인 요청** — 32자의 모양과 획순을 "획순 보기"로 봐 달라고 한다. 고칠 글자는 Task 2의 표와 코드를 함께 고친다.

### Task 8: 시험 모드와 태블릿 시험

**Files:**
- Create: `src/testmode/records.ts`, `scripts/evaluate.ts`, `README.md`
- Modify: `src/ui/app.ts`
- Test: `tests/records.test.ts`

**Interfaces:**
- Produces:

```ts
export type Label = 'good' | 'order' | 'direction' | 'size'
export type Attempt = { char: string; level: Level; tester: string; label: Label; strokes: Stroke[]; at: string }
export type Summary = { testers: number; rows: Record<Label, { total: number; hit: number; rate: number }>; passed: boolean }
export function evaluate(attempts: Attempt[]): Summary
```

`hit`: `good`은 `passed`, 나머지는 `issues`에 각각 `strokeOrder` / `strokeDirection` / `size`가 있을 때. `passed`는 `testers >= 3`이고 네 항목 모두 `total > 0`이며 `rate >= 0.9`.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
const at = (tester: string, label: Label, strokes: XY[][]): Attempt => ({ char:'가', level:'general', tester, label, strokes: write(strokes), at:'' })
test('통과 기준', () => {
  const [a,b,c] = getGlyph('가').layouts[0].strokes
  const all = ['A','B','C'].flatMap(n => [at(n,'good',[a,b,c]), at(n,'order',[b,c,a]), at(n,'direction',[a,[...b].reverse(),c]), at(n,'size',scale([a,b,c],0.5))])
  expect(evaluate(all)).toMatchObject({ testers: 3, passed: true })
  expect(evaluate(all.filter(x => x.tester !== 'C')).passed).toBe(false)
  expect(evaluate([...all, at('A','good',scale([a,b,c],0.5))]).rows.good).toMatchObject({ total: 4, hit: 3 })
})
```

- [ ] **Step 2: `npm test -- records`** — Expected: FAIL
- [ ] **Step 3: `evaluate` 구현** (`npm i -D @types/node@^24`), `scripts/evaluate.ts`는 인자로 받은 JSON 파일들을 읽어 표와 통과 여부를 출력한다.
- [ ] **Step 4: 시험 모드 화면** — 주소에 `?test=1`이 있으면: 시험자 별명 입력, 쓰기 **전에** 방식 선택(바르게 / 획순 틀리게 / 방향 틀리게 / 작게·크게), 채점 후 "저장" 또는 "버리기", "파일로 저장"(JSON 내려받기). 기록은 저장 전까지 `localStorage`에도 둔다. 화면에 획이 기기에만 남는다는 안내를 쓴다.
- [ ] **Step 5: `README.md`** — 실행법과 태블릿 접속법:
  - `npm run dev -- --host` 후 같은 Wi-Fi의 태블릿에서 `http://<PC의 IP>:5173/?test=1`
  - Windows 방화벽 창이 뜨면 허용 여부는 사용자가 정한다.
  - (선택) USB 디버깅과 `chrome://inspect` 포트 전달로 `localhost`로 열면 펜 좌표가 더 촘촘해진다.
  - 받은 파일을 `test-data/`에 넣고 `npm run evaluate -- test-data/<파일>.json`
- [ ] **Step 6: `npm test && npm run build`** — Expected: 성공. **Commit** — `feat: add test mode and pass-rate script`
- [ ] **Step 7: 태블릿 시험 (사용자)** — 갤럭시탭에서 확인: S펜 필압, 손바닥 무시, 화면이 밀리지 않음, 선이 늦지 않게 따라옴. 어른과 어린이를 포함해 3명 이상이 시험 모드로 쓰고 파일을 전달한다. `npm run evaluate`가 통과하지 않으면 `thresholds.ts`를 조정해 같은 파일로 다시 계산한다.

---

## 1단계에 넣지 않는 것 (2단계 이후)

자모 조합의 일반화, 문구 3단계와 문장 채점, 진단과 전후 비교, 사인펜·붓펜, 프로필, 기록 내보내기, 홈 화면 추가·오프라인, 영어·일본어, 연습지 인쇄, 쥐는 법 안내.
