import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STEPS, stepsFrom, NODE_MAJOR } from './gate.mjs'

test('the gate runs format, copies, build, pwa, site, lint, typecheck, unit and ember, in that order', () => {
  assert.deepEqual(
    STEPS.map(([name]) => name),
    ['format', 'copies', 'build', 'pwa', 'site', 'lint', 'typecheck', 'unit', 'ember'],
  )
})

test('the copies step reads the lockfile before the build', () => {
  assert.deepEqual(
    STEPS.find(([name]) => name === 'copies'),
    ['copies', 'node scripts/check-copies.mjs pnpm-lock.yaml'],
  )
})

test('the pwa step checks the PWA that the build step made', () => {
  assert.deepEqual(
    STEPS.find(([name]) => name === 'pwa'),
    ['pwa', 'node scripts/check-pwa.mjs app/dist'],
  )
})

test('the site step builds and checks the site, before the ember step builds the tests into app/dist', () => {
  assert.deepEqual(
    STEPS.find(([name]) => name === 'site'),
    ['site', 'pnpm site'],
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
