// The rows of the Tree view: a repo, its groups, and the pull requests of each group, top first.
// A single pull request has no group row: it is a row under its repo.
import { GroupKind, type Group, type Member } from '@kiln/stacks'

export type TreeRow =
  | { kind: 'repo'; id: string; repo: string; count: number; children: TreeRow[] }
  | { kind: 'group'; id: string; group: Group; children: TreeRow[] }
  | { kind: 'pr'; id: string; group: Group; member: Member }

export function treeRows(groups: Group[]): TreeRow[] {
  const repos = new Map<string, Extract<TreeRow, { kind: 'repo' }>>()
  for (const group of groups) {
    let repo = repos.get(group.repo)
    if (repo === undefined) {
      repo = { kind: 'repo', id: `repo:${group.repo}`, repo: group.repo, count: 0, children: [] }
      repos.set(group.repo, repo)
    }
    const prs = group.members.map(member => prRow(group, member))
    if (group.kind === GroupKind.Single) repo.children.push(...prs)
    else repo.children.push({ kind: 'group', id: `group:${group.key}`, group, children: prs })
    repo.count += group.members.length
  }
  return [...repos.values()]
}

function prRow(group: Group, member: Member): TreeRow {
  return { kind: 'pr', id: `pr:${member.pr.id}`, group, member }
}

export const childrenOf = (row: TreeRow): TreeRow[] | undefined =>
  row.kind === 'pr' ? undefined : row.children
