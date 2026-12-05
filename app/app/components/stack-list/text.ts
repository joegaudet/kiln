// The text of a group in each view: its summary and its merge line (FR-5).
import { GroupKind, type Group, type Member } from '@kiln/stacks'
import { Tab } from 'kiln/enums'

/** For example "4 pull requests into main". */
export function groupSummary(group: Group): string {
  const count = group.members.length
  return `${count} pull ${count === 1 ? 'request' : 'requests'} into ${group.base}`
}

/** The merge line of a group, for example "Ready to merge: #224". */
export function mergeLineText(group: Group): string {
  if (group.mergeLine !== null) return `Ready to merge: #${group.mergeLine}`
  return group.kind === GroupKind.Tree ? 'Merge each branch on its own' : 'Nothing can merge yet'
}

/** The position of a member in its group, for example "2/4". Position 1 is the bottom. */
export function positionOf(member: Member, group: Group): string {
  return `${member.depth + 1}/${group.kind === GroupKind.Stack ? group.size : group.members.length}`
}

/** The models of the PR route for a pull request: owner, repo, number and tab (FR-9, DEC-22). */
export function prModels(
  pr: { repo: string; number: number },
  tab: Tab = Tab.Conversation,
): [string, string, number, string] {
  const [owner = '', repo = ''] = pr.repo.split('/')
  return [owner, repo, pr.number, tab.value]
}
