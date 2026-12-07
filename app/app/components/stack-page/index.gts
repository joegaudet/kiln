import Component from '@glimmer/component'
import { service } from '@ember/service'
import { Card } from '@ember-joinery/ember'
import {
  ChecksSignal,
  ReviewSignal,
  type Group,
  type ItemLink,
  type Member,
  type PlanLine,
} from '@kiln/stacks'
import PrItem from 'kiln/components/stack-list/pr-item'
import LinkOut from 'kiln/components/stack-list/link-out'
import type StackListService from 'kiln/services/stack-list'

interface Tile {
  name: string
  value: string
}

interface PlanReq {
  id: string
  title: string
  text: string
}

interface PlanItem {
  id: string
  title: string
  reqs: PlanReq[]
}

const countOf = (members: Member[], has: (member: Member) => boolean) =>
  `${members.filter(has).length} of ${members.length}`

/**
 * The stack page (FR-17 and FR-18 of the ladders and insights PRD): the name of the stack, the
 * four tiles, the pull requests top first, and the plan panel. The name is the title of the PRD
 * when the stack has one plan, else "Stack #n" (DEC-8). The plan panel shows each work item of
 * the stack with its requirements and their text from the PRD page (DEC-12).
 */
export default class StackPage extends Component<{ Args: { repo: string; number: number } }> {
  @service('stack-list') declare stackList: StackListService

  get group(): Group | null {
    return this.stackList.stackOf(this.args.repo, this.args.number)
  }

  get lines(): PlanLine[] {
    return this.group ? this.stackList.planOf(this.group) : []
  }

  get title(): string {
    const [line, ...more] = this.lines
    return line && more.length === 0 ? line.prd.title : `Stack #${this.args.number}`
  }

  get overline(): string {
    const group = this.group
    if (!group) return `Stack #${this.args.number} · ${this.args.repo}`
    const word = group.members.length === 1 ? 'pull request' : 'pull requests'
    return `Stack #${this.args.number} · ${group.members.length} ${word} · base ${group.base}`
  }

  get tiles(): Tile[] {
    const members = this.group?.members ?? []
    const items = this.lines.reduce((sum, line) => sum + line.items.length, 0)
    return [
      { name: 'Plan', value: this.lines.length ? `${items} work items` : 'No plan' },
      {
        name: 'Polish',
        value: `${countOf(members, m => m.signals.polish.rounds > 0)} with rounds`,
      },
      {
        name: 'Review',
        value: `${countOf(members, m => m.signals.review === ReviewSignal.Approved)} approved`,
      },
      {
        name: 'Checks',
        value: `${countOf(members, m => m.signals.checks === ChecksSignal.Pass)} pass`,
      },
    ]
  }

  /** The work items of the stack in plan order, with the text of each requirement (FR-18). */
  get items(): PlanItem[] {
    const group = this.group
    if (!group) return []
    const links = new Map<string, ItemLink>()
    for (const member of group.members)
      for (const item of this.stackList.linksOf(member.pr)?.items ?? []) links.set(item.key, item)
    return this.lines.flatMap(line => {
      const cards = this.stackList.prdPageOf(group.repo, line.prd.key)?.cards
      return line.items.map(({ id }): PlanItem => {
        const link = links.get(`${line.prd.key}#${id}`)
        const work = cards?.work.get(id)
        const reqs = work?.reqs.length ? work.reqs : (link?.reqs ?? [])
        return {
          id,
          title: work?.title || link?.title || '',
          reqs: reqs.map(req => {
            const card = cards?.reqs.get(req)
            return { id: req, title: card?.title ?? '', text: card?.text ?? '' }
          }),
        }
      })
    })
  }

  /** Why the plan panel has no text of the requirements, or null. */
  get message(): string | null {
    const group = this.group
    if (!group) return `Kiln has no Stack #${this.args.number} of ${this.args.repo} in your list.`
    if (this.lines.length === 0) return 'The pull requests of this stack link no plan.'
    for (const line of this.lines) {
      const message = this.stackList.prdPageOf(group.repo, line.prd.key)?.message
      if (message) return message
    }
    return null
  }

  <template>
    <div class='kiln-stack-page' data-test-kiln-stack-page>
      <div class='kiln-stack-main' data-test-kiln-stack-main>
        <p class='kiln-stack-overline' data-test-kiln-stack-overline>{{this.overline}}</p>
        <h1 class='kiln-stack-title' data-test-kiln-stack-title>{{this.title}}</h1>
        <ul class='kiln-stack-tiles' aria-label='Summary of the stack'>
          {{#each this.tiles as |tile|}}
            <li class='kiln-stack-tile' data-test-kiln-stack-tile>
              <span class='kiln-muted'>{{tile.name}}</span>
              <b>{{tile.value}}</b>
            </li>
          {{/each}}
        </ul>
        {{#if this.group}}
          <Card class='kiln-card' as |c|>
            <c.Header><h2 class='kiln-plan-title'>The stack, top first</h2></c.Header>
            <c.Content>
              <ol class='kiln-prs'>
                {{#each this.group.members key='pr.id' as |member|}}
                  <PrItem @member={{member}} @group={{this.group}} />
                {{/each}}
              </ol>
            </c.Content>
          </Card>
        {{/if}}
      </div>
      <aside
        class='kiln-stack-plan'
        aria-labelledby='kiln-stack-plan-title'
        data-test-kiln-stack-plan
      >
        <h2 id='kiln-stack-plan-title' class='kiln-plan-title'>Plan</h2>
        {{#each this.lines as |line|}}
          <p><LinkOut @url={{line.prd.url}} @text={{line.prd.title}} /></p>
        {{/each}}
        {{#if this.message}}
          <p class='kiln-muted' data-test-kiln-stack-plan-message>{{this.message}}</p>
        {{/if}}
        {{#each this.items as |item|}}
          <section class='kiln-stack-plan-item' data-test-kiln-plan-item data-item={{item.id}}>
            <h3 class='kiln-stack-plan-item-title' data-test-kiln-plan-item-title>
              <b>{{item.id}}</b>
              {{item.title}}
            </h3>
            <ul class='kiln-stack-reqs'>
              {{#each item.reqs as |req|}}
                <li data-test-kiln-plan-req data-item={{item.id}}>
                  <b>{{req.id}}</b>
                  {{req.title}}
                  {{#if req.text}}<span class='kiln-stack-req-text'>{{req.text}}</span>{{/if}}
                </li>
              {{/each}}
            </ul>
          </section>
        {{/each}}
      </aside>
    </div>
  </template>
}
