import Component from '@glimmer/component'
import { service } from '@ember/service'
import { LinkTo } from '@ember/routing'
import { Badge } from '@ember-joinery/ember'
import type { PrFrame } from '@kiln/pr'
import type StackListService from 'kiln/services/stack-list'
import { positionOf, prModels } from 'kiln/components/stack-list/text'

/** One pull request of the stack rail. */
interface RailItem {
  number: number
  title: string
  position: string
  current: boolean
  models: [string, string, number, string]
}

/**
 * The stack rail of the PR frame (FR-9): the pull requests of the stack, top first. A click
 * swaps the pull request in place and keeps the tab. A GitHub stack comes from the answer of
 * the pull request; a branch chain comes from the groups of the list.
 */
export default class StackRail extends Component<{ Args: { frame: PrFrame; tab: string } }> {
  @service('stack-list') declare stackList: StackListService

  get label(): string {
    const { frame } = this.args
    if (frame.pr.stack) return `Stack #${frame.pr.stack.number}`
    return this.stackList.memberOf(frame.pr.repo, frame.pr.number)?.group.label ?? ''
  }

  get items(): RailItem[] {
    const { frame, tab } = this.args
    const repo = { repo: frame.pr.repo }
    if (frame.rail.length > 0) {
      const size = frame.pr.stack?.size ?? frame.rail.length
      return frame.rail.map(entry => ({
        number: entry.number,
        title: entry.title,
        position: `${entry.position}/${size}`,
        current: entry.number === frame.pr.number,
        models: prModels({ ...repo, number: entry.number }, tab),
      }))
    }
    const found = this.stackList.memberOf(frame.pr.repo, frame.pr.number)
    if (found === null || found.group.kind === 'single') return []
    const { group } = found
    return group.members.map(member => ({
      number: member.pr.number,
      title: member.pr.title,
      position: positionOf(member, group),
      current: member.pr.number === frame.pr.number,
      models: prModels(member.pr, tab),
    }))
  }

  <template>
    {{#if this.items.length}}
      <nav class='kiln-rail' aria-label={{this.label}} data-test-kiln-rail>
        <h2 class='kiln-rail-title'>{{this.label}}</h2>
        <ol class='kiln-rail-list'>
          {{#each this.items key='number' as |item|}}
            <li>
              <LinkTo
                @route='pr'
                @models={{item.models}}
                class='kiln-rail-pr'
                aria-current={{if item.current 'page'}}
                data-test-kiln-rail-pr
              >
                <Badge @variant='secondary' class='kiln-pos'>{{item.position}}</Badge>
                <span class='kiln-rail-text'>#{{item.number}} {{item.title}}</span>
              </LinkTo>
            </li>
          {{/each}}
        </ol>
      </nav>
    {{/if}}
  </template>
}
