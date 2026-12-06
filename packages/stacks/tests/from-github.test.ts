import { describe, expect, it } from 'vitest'
import { MergeStateStatus, MergeableState, ReviewDecision, StatusState } from '@kiln/github'
import type { ListNode } from '@kiln/github'
import { fromListNodes } from '@kiln/stacks'

const node: ListNode = {
  id: 'PR_kwDO1',
  number: 226,
  title: 'Add the virtual rows',
  body: 'Fixes LAT-42',
  url: 'https://github.com/joegaudet/ember-lattice/pull/226',
  isDraft: false,
  state: 'OPEN',
  updatedAt: '2026-12-04T10:00:00Z',
  author: { login: 'joegaudet' },
  repository: { nameWithOwner: 'joegaudet/ember-lattice' },
  baseRefName: 'virtual-1',
  headRefName: 'virtual-2',
  headRefOid: 'c0ffee1',
  isCrossRepository: false,
  reviewDecision: 'APPROVED',
  mergeable: 'MERGEABLE',
  mergeStateStatus: 'CLEAN',
  stack: { number: 12, size: 4, baseRefName: 'main' },
  stackEntry: { position: 2 },
  statusCheckRollup: { state: 'SUCCESS' },
}

describe('fromListNodes', () => {
  it('maps a node of the list query and its restack count', () => {
    const [pr] = fromListNodes([node], new Map([['PR_kwDO1', 3]]))
    expect(pr).toEqual({
      id: 'PR_kwDO1',
      repo: 'joegaudet/ember-lattice',
      number: 226,
      title: 'Add the virtual rows',
      body: 'Fixes LAT-42',
      url: 'https://github.com/joegaudet/ember-lattice/pull/226',
      author: 'joegaudet',
      isDraft: false,
      base: 'virtual-1',
      head: 'virtual-2',
      headOid: 'c0ffee1',
      isCrossRepository: false,
      reviewDecision: ReviewDecision.Approved,
      checks: StatusState.Success,
      mergeable: MergeableState.Mergeable,
      mergeStateStatus: MergeStateStatus.Clean,
      stack: { number: 12, size: 4, position: 2, base: 'main' },
      behindBy: 3,
    })
  })

  it('keeps null for a pull request in no stack, and undefined when GitHub sent no stack field', () => {
    const { stack: _s, stackEntry: _e, ...bare } = node
    const [inNoStack, noData] = fromListNodes(
      [{ ...node, stack: null, stackEntry: null }, bare],
      new Map(),
    )
    expect(inNoStack!.stack).toBeNull()
    expect(noData!.stack).toBeUndefined()
    expect('stack' in noData!).toBe(false)
    expect(noData!.behindBy).toBeNull()
  })

  it('leaves out the search results that are not pull requests, and the closed ones', () => {
    expect(fromListNodes([{}, { ...node, state: 'MERGED' }], new Map())).toEqual([])
  })

  it('gives null checks and a null author when GitHub has none', () => {
    const [pr] = fromListNodes([{ ...node, statusCheckRollup: null, author: null }], new Map())
    expect(pr!.checks).toBeNull()
    expect(pr!.author).toBeNull()
  })
})
