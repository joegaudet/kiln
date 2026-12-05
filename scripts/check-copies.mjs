#!/usr/bin/env node
// The `copies` step of the gate (rebuild plan FR-1): the install has one version of each package
// in ONE_COPY. Two copies of `@switchyard-ts/ember` make two test waiters with one name, so
// `settled()` misses the timers of one copy. Two copies of `@harnessed-ts/core` make two
// harness classes, so a harness of one copy does not find the parts of the other.
//
//   node scripts/check-copies.mjs pnpm-lock.yaml
//
// The overrides in pnpm-workspace.yaml keep one copy until each tool accepts the newest
// Harnessed and Switchyard (rebuild plan WI-2).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ONE_COPY = ['@switchyard-ts/ember', '@harnessed-ts/core']

const escape = text => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')

/**
 * The versions of the package `name` in a pnpm lockfile, sorted, each one once. A key of the
 * lockfile is `'<name>@<version>'`, or `'<name>@<version>(<peers>)'` in the snapshots.
 */
export function versionsOf(lockText, name) {
  const key = new RegExp(`^ {2}'?${escape(name)}@([^(':\\s]+)`, 'gm')
  const versions = new Set([...lockText.matchAll(key)].map(match => match[1]))
  return [...versions].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
}

/** One line for each package of `names` that is not in the install once. */
export function copyProblems(lockText, names) {
  return names.flatMap(name => {
    const versions = versionsOf(lockText, name)
    if (versions.length === 0) return [`${name}: not in the install`]
    if (versions.length === 1) return []
    return [`${name}: ${versions.length} versions in the install (${versions.join(', ')})`]
  })
}

function main() {
  const file = process.argv[2] ?? 'pnpm-lock.yaml'
  const problems = copyProblems(readFileSync(file, 'utf8'), ONE_COPY)
  if (problems.length === 0) {
    console.log(`${file}: one copy of ${ONE_COPY.join(' and ')}`)
    return
  }
  console.error(`${file}: ${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}`)
  for (const problem of problems) console.error(`  ${problem}`)
  process.exit(1)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
