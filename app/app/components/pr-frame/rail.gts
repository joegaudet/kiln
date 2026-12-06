import Component from '@glimmer/component'
import type { TOC } from '@ember/component/template-only'
import { service } from '@ember/service'
import { LinkTo } from '@ember/routing'
import { Badge, Collapsible } from '@ember-joinery/ember'
import type { PrFrame } from '@kiln/pr'
import type StackListService from 'kiln/services/stack-list'
import { positionOf, prModels } from 'kiln/components/stack-list/text'
import { GroupKind, type Member } from '@kiln/stacks'
import Signal from 'kiln/components/stack-list/signal'
import type { Tab } from 'kiln/enums'

/** One pull request of the stack rail. */
interface RailItem {
  number: number
  title: string
  position: string
  current: boolean
  models: [string, string, number, string]
  /** The member of the list, for the polish signal (FR-14), or null when the list has none. */
  member: Member | null
}

/** The list of the rail: a link for each pull request of the stack. */
const RailNav: TOC<{ Args: { label: string; items: RailItem[] } }> = <template>
  <nav class='kiln-rail' aria-label={{@label}} data-test-kiln-rail>
    <h2 class='kiln-rail-title'>{{@label}}</h2>
    <ol class='kiln-rail-list'>
      {{#each @items key='number' as |item|}}
        <li class='kiln-rail-item' data-test-kiln-rail-item>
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
          {{#if item.member}}
            <Signal @member={{item.member}} @kind='polish' />
          {{/if}}
        </li>
      {{/each}}
    </ol>
  </nav>
</template>

/**
 * The stack rail of the PR frame (FR-9): the pull requests of the stack, top first. A click
 * swaps the pull request in place and keeps the tab. A GitHub stack comes from the answer of
 * the pull request; a branch chain comes from the groups of the list. With `@menu`, the rail is
 * in a stack menu, as on a phone (FR-24) and next to the file list (FR-25): a button with the
 * place, for example "Stack #12, 2 of 4", opens it.
 */
export default class StackRail extends Component<{
  Args: { frame: PrFrame; tab: Tab; menu?: boolean }
}> {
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
        member: this.stackList.memberOf(frame.pr.repo, entry.number)?.member ?? null,
      }))
    }
    const found = this.stackList.memberOf(frame.pr.repo, frame.pr.number)
    if (found === null || found.group.kind === GroupKind.Single) return []
    const { group } = found
    return group.members.map(member => ({
      number: member.pr.number,
      title: member.pr.title,
      position: positionOf(member, group),
      current: member.pr.number === frame.pr.number,
      models: prModels(member.pr, tab),
      member,
    }))
  }

  /** The label and the place of the pull request, for example "Stack #12, 2 of 4". */
  get menuText(): string {
    const current = this.items.find(item => item.current)
    if (current === undefined) return this.label
    const [position, size] = current.position.split('/')
    return `${this.label}, ${position} of ${size}`
  }

  <template>
    {{#if this.items.length}}
      {{#if @menu}}
        <Collapsible class='kiln-stack-menu' as |c|>
          <c.Trigger class='kiln-stack-menu-toggle' data-test-kiln-stack-menu>
            {{this.menuText}}
          </c.Trigger>
          <c.Content>
            <RailNav @label={{this.label}} @items={{this.items}} />
          </c.Content>
        </Collapsible>
      {{else}}
        <RailNav @label={{this.label}} @items={{this.items}} />
      {{/if}}
    {{/if}}
  </template>
}
