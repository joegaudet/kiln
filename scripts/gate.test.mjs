import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STEPS, stepsFrom, NODE_MAJOR } from './gate.mjs'

test('the gate runs format, build, lint, typecheck, unit and ember, in that order', () => {
  assert.deepEqual(
    STEPS.map(([name]) => name),
    ['format', 'build', 'lint', 'typecheck', 'unit', 'ember'],
  )
})

test('--from starts at the named step', () => {
  assert.deepEqual(
    stepsFrom('typecheck').map(([name]) => name),
    ['typecheck', 'unit', 'ember'],
  )
})

test('--from refuses a step that does not exist', () => {
  assert.throws(() => stepsFrom('deploy'), /no step deploy/)
})

test('the gate needs Node 24', () => {
  assert.equal(NODE_MAJOR, 24)
})
