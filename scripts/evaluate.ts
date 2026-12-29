import { readFileSync } from 'node:fs'
import { evaluate, LABELS, type Attempt, type Label } from '../src/testmode/records.ts'

const files = process.argv.slice(2)
if (!files.length) {
  console.error('사용법: npm run evaluate -- test-data/파일.json [파일2.json ...]')
  process.exit(1)
}
const attempts = files.flatMap(file => JSON.parse(readFileSync(file, 'utf8')) as Attempt[])
const summary = evaluate(attempts)

console.log(`시험자 ${summary.testers}명 (3명 이상 필요), 기록 ${attempts.length}개`)
for (const [label, row] of Object.entries(summary.rows)) {
  console.log(`${LABELS[label as Label]}: ${row.hit}/${row.total} (${Math.round(row.rate * 100)}%)`)
}
console.log(summary.passed ? '✓ 1단계 통과' : '✕ 아직 통과가 아닙니다')
