import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { check } from './workbench-footer/footer.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

// The footer of the guide is a copy of the Ember Workbench kit (workbench-footer.json). The
// check fails after a hand edit of the kit or of the written footer, or when the kit is old.
test('the Workbench footer of the guide is current', () => {
  assert.deepEqual(check(ROOT), [])
})
