import { describe, expect, it } from 'vitest'
import { validate } from '@octokit/graphql-schema'
import {
  LIST_QUERY,
  linksQuery,
  listSearch,
  readLinks,
  restackQuery,
  readRestack,
} from '@kiln/github'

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

  it('the links query for two repos', () => {
    const { query } = linksQuery([
      { owner: 'o', name: 'r', folder: 'docs' },
      { owner: 'p', name: 'q', folder: 'skillsaw' },
    ])
    expect(validate(query).map(e => e.message)).toEqual([])
  })

  it('the list query reads the description, for the magic words of FR-7', () => {
    expect(LIST_QUERY).toMatch(/\n\s+body\n/)
  })

  it('each query asks for the cost and the rest of the points', () => {
    for (const query of [LIST_QUERY, restackQuery([]).query, linksQuery([]).query])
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

describe('linksQuery', () => {
  it('reads the config, links.json and tree.json of each repo from the default branch', () => {
    const { query, variables } = linksQuery([
      { owner: 'joegaudet', name: 'ember-lattice', folder: 'docs' },
      { owner: 'o"', name: 'r', folder: 'skillsaw' },
    ])
    expect(query).toMatch(/^query KilnLinks\(/)
    expect(query).not.toContain('skillsaw')
    expect(variables).toEqual({
      o0: 'joegaudet',
      n0: 'ember-lattice',
      c0: 'HEAD:.skillsaw/config.json',
      l0: 'HEAD:docs/links.json',
      t0: 'HEAD:docs/tree.json',
      o1: 'o"',
      n1: 'r',
      c1: 'HEAD:.skillsaw/config.json',
      l1: 'HEAD:skillsaw/links.json',
      t1: 'HEAD:skillsaw/tree.json',
    })
  })
})

describe('readLinks', () => {
  it('gives the text of each file, null for a file that is not there, and the cut of a big file', () => {
    const repos = [
      { owner: 'o', name: 'a', folder: 'docs' },
      { owner: 'o', name: 'b', folder: 'docs' },
      { owner: 'o', name: 'c', folder: 'docs' },
    ]
    const data = {
      r0: {
        config: null,
        links: { text: '{"version":1}', isTruncated: false },
        tree: { text: '{}', isTruncated: false },
      },
      r1: {
        config: { text: null, isTruncated: false },
        links: { text: 'x', isTruncated: true },
        tree: {},
      },
      r2: null,
    }
    expect(readLinks(repos, data)).toEqual([
      {
        config: null,
        links: { text: '{"version":1}', truncated: false },
        tree: { text: '{}', truncated: false },
      },
      { config: null, links: { text: 'x', truncated: true }, tree: null },
      null,
    ])
  })
})
