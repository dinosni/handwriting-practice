# 원고지 한 페이지 연습 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 낱말·문장·짧은 글을 작은 원고지 칸 한 페이지에 이어 쓰고, 아동·청소년·성인 수준, 지우개, 글씨 색을 고른다.

**Architecture:** 배치(`src/page/`)는 화면을 모르는 순수 함수로, 잉크는 "글의 몇 번째 자리"를 열쇠로 저장해 화면을 돌리거나 칸 크기를 바꿔도 남는다. 채점은 칸마다 기존 `grade()`를 쓴다. 한 글자 화면은 페이지 화면으로 바꾸고 시험 모드도 페이지에서 칸 단위로 저장한다.

**Spec:** `설계서.md` §18

## Global Constraints
- `THRESHOLDS`의 `child`·`general` 값은 바꾸지 않는다. 저장된 설정·★·시험 기록은 그대로 읽힌다(수준 코드 `child`, `general` 유지, `teen` 추가).
- 칸 기본 크기(CSS px): 아동 80, 청소년 65, 성인 55. 선택지 45·55·65·80·100.
- 청소년 기준: shape 10, size 0.7~1.3, center 15, tilt 10, part 0.7.
- 입력한 글은 `textContent`로만 넣고, 200자까지.
- 새 의존성 없음.

## Review Focus
1. 화면을 돌리거나 칸 크기를 바꿈 → 쓴 글씨가 같은 글자 칸에 남는다. (Task 2)
2. 띄어쓰기가 줄 맨 앞에 옴, 화면보다 긴 글 → 빈칸은 건너뛰고 여러 쪽으로 나눈다. (Task 2)
3. 지우개를 쓰고 되돌리기 → 한 번에 지운 획이 한 번에 돌아온다. (Task 2)
4. 손바닥이 도구에 닿음 → 도구는 글씨 칸 위쪽에 있고, 지우기는 되돌릴 수 있다. (Task 5)
5. 아무것도 안 쓴 칸·부호 칸에 낙서 → 채점하지 않는다. (Task 2)

---

### Task 1: 수준과 설정
**Files:** Modify `src/types.ts`, `src/grade/thresholds.ts`, `src/store.ts`, `src/ink/pens.ts` · Create `src/page/size.ts` · Test `tests/store.test.ts`, `tests/size.test.ts`
**Produces:** `Level = 'child'|'teen'|'general'`; `Settings = {level, leftHanded, pen, color: string, cell: number|null}`; `INK_COLORS: {name, value}[]` (검정 #222222 기본, 파랑 #1a3fa0, 빨강 #c62828, 초록 #2e7d32, 보라 #6a1b9a); `CELL_SIZES`, `DEFAULT_CELL`, `cellSize(s: {level, cell}): number`, `stepCell(current: number, step: -1|1): number`; `EVEN = {size: 0.12, line: 6, min: 4}`
- [ ] 실패하는 테스트: teen 저장·복원, 모르는 색·칸 크기는 기본값, 기본 칸 80/65/55, 끝에서 더 누르면 그대로
- [ ] 구현, `npm test`, Commit

### Task 2: 배치·잉크·페이지 채점
**Files:** Create `src/page/layout.ts`, `src/page/ink.ts`, `src/page/grade-page.ts`, `src/page/summary.ts` · Modify `src/data/glyphs.ts` · Test `tests/page.test.ts`
**Produces:**
- `hasGlyph(char: string): boolean`
- `type Mode = 'trace'|'copy'|'blank'`; `type Cell = {row, col, char: string, kind: 'write'|'model', key: number}`; `layoutPages(text, cols, rows, mode): Cell[][]` — 한 글자면 모든 칸에 반복, 한 쪽에 들어가면 통째로 반복해 채움, 넘치면 한 번만 쓰고 여러 쪽. 빈칸은 `char: ''`. 보고 쓰기는 본보기 줄과 쓰는 줄이 번갈아 온다.
- `placeStroke(s: Stroke, cols, rows): {row, col, stroke: Stroke}` (가운데가 있는 칸, 칸 좌표로 옮김); `touches(s: Stroke, path: XY[], radius: number): boolean`; `createInk()` → `add(key, s)`, `of(key)`, `erase(items: {key, stroke}[], gesture: number)`, `clear(keys)`, `undo()`
- `gradePage(cells, ink, level): Map<number, GradeResult>` (글자가 있고 획이 있는 쓰기 칸만); `passedChars(cells, results): string[]`
- `pageSummary(items: {user: XY[][], template: XY[][]}[]): string[]`
- [ ] 실패하는 테스트(Review Focus 1·2·3·5 포함), 구현, `npm test`, Commit

### Task 3: 지우개 입력과 글씨 색
**Files:** Modify `src/ink/input.ts`, `src/ink/pens.ts` · Test `tests/ink.test.ts`
**Produces:** `isEraser({pointerType, button, buttons}): boolean` (펜의 옆 버튼·지우개 끝); `PenEvent.erase?`; `session.erasing()`; `attach(canvas, session, onChange, cellPx?: () => number)`; `drawStroke(ctx, s, kind, pxPerUnit, from?, look?: {color?: string, nib?: number})` — `nib`는 칸 크기와 상관없는 펜 굵기 배율
- [ ] 실패하는 테스트, 구현, `npm test`, Commit

### Task 4: 문장·짧은 글 문구
**Files:** Create `src/data/phrases.ts` · Delete `src/data/words.ts`, `tests/words.test.ts` · Modify `src/practice/input-text.ts` · Test `tests/phrases.test.ts`
**Produces:** `PHRASES: {id, level: 'word'|'sentence'|'passage', theme, text}[]` (문구모음 한글 26개, K010의 `/`는 빈칸, K014의 `(중략)`은 뺌); `phrase(text): string` (NFC, 빈칸 정리, 200자); `syllables(text): string[]`
- [ ] 실패하는 테스트: 문구모음.md와 한 글자도 다르지 않음, 부호는 남음, 200자 제한
- [ ] 구현, `npm test`, Commit

### Task 5: 원고지 화면
**Files:** Create `src/ui/page.ts` · Modify `src/ui/app.ts`, `src/ui/guide.ts`, `src/ui/style.css`, `README.md` · Delete `src/practice/stages.ts`, `tests/stages.test.ts`
- 위(가로 화면은 옆)에 도구: 방식, 연필·볼펜, 색 5개, 지우개, 되돌리기, 지우기, 칸 작게·크게, 획순 보기, 다 썼어요, 쪽 넘기기
- 채점 뒤: 칸마다 ○/✕, 누르면 고칠 점과 초록 본보기, `이어서 쓰기`·`틀린 칸 다시 쓰기`, 페이지 요약
- 획순 보기는 크게 띄우고 글자를 골라 본다. 한 글자 연습은 열 때 먼저 띄운다. 혼자 쓰기에서는 숨긴다.
- 혼자 쓰기: 글을 5초 보여주고 □로 가림, `문장 보기`로 다시 5초. 통과한 글자에 ★.
- 시험 모드: 방식을 고르고 채점한 뒤 `저장`하면 쓴 칸마다 기록. 눌러서 뺄 수 있다. 획이 하나인 글자는 `획순 틀리게`에서 뺀다.
- [ ] 구현, `npm test && npm run build`, 브라우저 확인(800×1150, 1280×800), Commit
- [ ] 갤럭시탭 확인 요청: 칸 크기, S펜 옆 버튼 지우개, 글씨 색
