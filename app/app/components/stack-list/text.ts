// The text of a group in each view: its summary and its merge line (FR-5).
import type { Group, Member } from '@kiln/stacks'

/** For example "4 pull requests into main". */
export function groupSummary(group: Group): string {
  const count = group.members.length
  return `${count} pull ${count === 1 ? 'request' : 'requests'} into ${group.base}`
}

/** The merge line of a group, for example "Ready to merge: #224". */
export function mergeLineText(group: Group): string {
  if (group.mergeLine !== null) return `Ready to merge: #${group.mergeLine}`
  return group.kind === 'tree' ? 'Merge each branch on its own' : 'Nothing can merge yet'
}

/** The position of a member in its group, for example "2/4". Position 1 is the bottom. */
export function positionOf(member: Member, group: Group): string {
  return `${member.depth + 1}/${group.kind === 'stack' ? group.size : group.members.length}`
}

/** For example "#229 · virtual/measure". */
export function prLine(member: Member): string {
  return `#${member.pr.number} · ${member.pr.head}`
}
