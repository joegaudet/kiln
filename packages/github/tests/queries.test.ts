import { describe, expect, it } from 'vitest'
import { validate } from '@octokit/graphql-schema'
import { LIST_QUERY, listSearch, restackQuery, readRestack } from '@kiln/github'

// Each query of Kiln must be valid against the GitHub schema of @octokit/graphql-schema
// 16.0.0. This is the check of spike FW-1, as a test: no name comes from memory.
describe('the queries are valid against the GitHub schema', () => {
  it('the list query', () => {
    expect(validate(LIST_QUERY).map(e => e.message)).toEqual([])
  })

  it('the restack query for three pull requests', () => {
    const { query } = restackQuery([
      { key: 'a', owner: 'o', repo: 'r', base: 'main', head: 'one' },
      { key: 'b', owner: 'o', repo: 'r', base: 'one', head: 'two' },
      { key: 'c', owner: 'p', repo: 'q', base: 'main', head: 'x' },
    ])
    expect(validate(query).map(e => e.message)).toEqual([])
  })

  it('each query asks for the cost and the rest of the points', () => {
    for (const query of [LIST_QUERY, restackQuery([]).query])
      expect(query.replace(/\s+/g, ' ')).toContain('rateLimit { cost remaining resetAt }')
  })
})

describe('listSearch', () => {
  it('finds the open pull requests that the account created', () => {
    expect(listSearch('created')).toBe('is:pr is:open archived:false author:@me')
  })

  it('finds the open pull requests that ask for a review of the account', () => {
    expect(listSearch('review-requests')).toBe('is:pr is:open archived:false review-requested:@me')
  })
})

describe('restackQuery', () => {
  it('passes each name as a variable, never in the text of the query', () => {
    const { query, variables } = restackQuery([
      { key: 'a', owner: 'o"', repo: 'r', base: 'main', head: 'x") { evil }' },
    ])
    expect(query).not.toContain('evil')
    expect(variables).toEqual({ o0: 'o"', n0: 'r', b0: 'refs/heads/main', h0: 'x") { evil }' })
  })
})

describe('readRestack', () => {
  it('gives the commits that each head is behind its base, by key', () => {
    const items = [
      { key: 'a', owner: 'o', repo: 'r', base: 'main', head: 'one' },
      { key: 'b', owner: 'o', repo: 'r', base: 'one', head: 'two' },
      { key: 'c', owner: 'o', repo: 'r', base: 'gone', head: 'three' },
    ]
    const data = {
      p0: { ref: { compare: { behindBy: 0 } } },
      p1: { ref: { compare: { behindBy: 3 } } },
      p2: { ref: null },
    }
    expect(readRestack(items, data)).toEqual(
      new Map([
        ['a', 0],
        ['b', 3],
        ['c', null],
      ]),
    )
  })
})
