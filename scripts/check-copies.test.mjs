import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ONE_COPY, copyProblems, versionsOf } from './check-copies.mjs'

// The `packages` section of a pnpm 11 lockfile: one key for each version, then the snapshots,
// whose keys repeat the version with the peers in brackets.
const LOCK = `lockfileVersion: '9.0'

packages:

  '@harnessed-ts/core@0.10.0':
    resolution: {integrity: sha512-a}

  '@harnessed-ts/core@0.11.0':
    resolution: {integrity: sha512-b}

  '@harnessed-ts/core-utils@0.9.0':
    resolution: {integrity: sha512-c}

  '@switchyard-ts/ember@0.8.0':
    resolution: {integrity: sha512-d}

snapshots:

  '@harnessed-ts/core@0.10.0(@babel/core@7.29.17)(esbuild@0.27.7)':
    dependencies: {}

  '@harnessed-ts/core@0.11.0(@babel/core@7.29.17)(esbuild@0.27.7)':
    dependencies: {}

  '@switchyard-ts/ember@0.8.0(@switchyard-ts/core@0.8.0)':
    dependencies: {}
`

test('the check covers Switchyard ember and Harnessed core', () => {
  assert.deepEqual(ONE_COPY, ['@switchyard-ts/ember', '@harnessed-ts/core'])
})

test('versionsOf reads each version of a package once, from the packages and the snapshots', () => {
  assert.deepEqual(versionsOf(LOCK, '@harnessed-ts/core'), ['0.10.0', '0.11.0'])
  assert.deepEqual(versionsOf(LOCK, '@switchyard-ts/ember'), ['0.8.0'])
})

test('versionsOf does not read a package whose name starts with the same text', () => {
  assert.deepEqual(versionsOf(LOCK, '@harnessed-ts/core-utils'), ['0.9.0'])
  assert.deepEqual(versionsOf(LOCK, '@harnessed-ts/cor'), [])
})

test('copyProblems names each package with two versions', () => {
  assert.deepEqual(copyProblems(LOCK, ONE_COPY), [
    '@harnessed-ts/core: 2 versions in the install (0.10.0, 0.11.0)',
  ])
})

test('copyProblems names a package that is not in the install', () => {
  assert.deepEqual(copyProblems(LOCK, ['@switchyard-ts/graph']), [
    '@switchyard-ts/graph: not in the install',
  ])
})

test('copyProblems is empty when each package has one version', () => {
  assert.deepEqual(copyProblems(LOCK, ['@switchyard-ts/ember']), [])
})
