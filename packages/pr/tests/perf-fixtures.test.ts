import { describe, expect, it } from 'vitest'
import { perfFiles, perfListNodes } from '@kiln/host'
import { diffFiles } from '@kiln/pr'
import { GroupKind, fromListNodes, groupPullRequests } from '@kiln/stacks'

// The data of the performance test of NFR-5: the answers that the perf stories record.
describe('the fixtures of NFR-5', () => {
  it('has 100 open pull requests in 12 repos, with branch chains', () => {
    const nodes = perfListNodes()

    expect(nodes).toHaveLength(100)
    expect(new Set(nodes.map(node => node.repository.nameWithOwner)).size).toBe(12)
    expect(new Set(nodes.map(node => `${node.repository.nameWithOwner}#${node.number}`)).size).toBe(
      100,
    )
    const { groups } = groupPullRequests(fromListNodes(nodes, new Map()))
    expect(groups.some(group => group.kind === GroupKind.Chain)).toBe(true)
  })

  it('has a diff of 3,000 changed lines in 40 files', () => {
    const files = diffFiles(perfFiles())

    expect(files).toHaveLength(40)
    const changed = files.flatMap(file => file.lines).filter(line => /^(add|del)$/.test(line.kind))
    expect(changed).toHaveLength(3000)
  })
})
