// The data of the performance test of NFR-5: a Created list of 100 open pull requests in 12
// repos, and a diff of 3,000 changed lines in 40 files. The shapes are the recorded answers of
// the other fixtures: the list nodes of the KilnList query, and the entries of the REST list of
// the files of a pull request.
// https://docs.github.com/en/rest/pulls/pulls#list-pull-requests-files
import type { DiffEntry, ListNode } from '@kiln/github'
import { listNode } from './fixtures.ts'
import { patchOf } from './pr-fixtures.ts'

const REPOS = 12
/** In each repo, each group of 4 pull requests is a branch chain: each one is on the last. */
const CHAIN = 4

/** 100 open pull requests in 12 repos, newest first, with branch chains of 4. */
export function perfListNodes(count = 100, repos = REPOS): ListNode[] {
  return Array.from({ length: count }, (_, i) => {
    const repo = `joegaudet/perf-repo-${String(i % repos).padStart(2, '0')}`
    const inRepo = Math.floor(i / repos)
    const number = 500 + inRepo
    const link = inRepo % CHAIN
    return listNode({
      number,
      title: `Change ${inRepo + 1} of ${repo.split('/')[1]}: update the measure of the rows`,
      repository: { nameWithOwner: repo },
      headRefName: `perf/${number}`,
      baseRefName: link === 0 ? 'main' : `perf/${number - 1}`,
      updatedAt: new Date(Date.UTC(2026, 11, 4, 12) - i * 60_000).toISOString(),
    })
  })
}

/** The files of a diff of 3,000 changed lines in 40 files: 50 added and 25 removed in each. */
export function perfFiles(files = 40, added = 50, removed = 25): DiffEntry[] {
  return Array.from({ length: files }, (_, i) => {
    const filename = `packages/perf/src/part-${String(i + 1).padStart(2, '0')}.ts`
    return {
      filename,
      status: 'modified',
      additions: added,
      deletions: removed,
      patch: patchOf(filename, added, removed),
      blob_url: `https://github.com/joegaudet/ember-lattice/blob/${'c4bbbbb'.padEnd(40, '0')}/${filename}`,
    }
  })
}
