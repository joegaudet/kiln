import Component from '@glimmer/component'
import { service } from '@ember/service'
import { LinkTo } from '@ember/routing'
import { asButton } from '@ember-joinery/ember'
import {
  pageUrl,
  workItemsOf,
  type Group,
  type Member,
  type PlanWorkItem,
  type RepoDocs,
} from '@kiln/stacks'
import PlanForecast from 'kiln/components/plan-page/forecast'
import StoryStick from 'kiln/components/story-stick/index'
import type StickPlanController from 'kiln/controllers/stick-plan'
import { stackModels } from 'kiln/components/stack-list/group-head'
import LadderStrip from 'kiln/components/stack-list/ladder-strip'
import LinkOut from 'kiln/components/stack-list/link-out'
import { prModels } from 'kiln/components/stack-list/text'
import type { PrdCard } from 'kiln/prd-page'
import type StackListService from 'kiln/services/stack-list'

interface ReqRow {
  id: string
  title: string
  items: string
  prs: string
}

interface PlanCard {
  id: string
  title: string
  reqs: string
  after: string
  /** The three estimates in words, for example "3 to 13 points, median 5", or an empty text. */
  points: string
  members: Member[]
}

/** The choices of the story stick of the page: the controller of the route keeps them in the URL. */
export type StickChoices = Pick<
  StickPlanController,
  'placeMode' | 'laneCount' | 'shown' | 'item' | 'setMode' | 'setLanes' | 'setView' | 'select'
>

const pointsOf = (item: PlanWorkItem): string => {
  const estimate = item.estimate
  if (!estimate) return ''
  const { min, median, max } = estimate
  return min != null && max != null
    ? `${min} to ${max} points, median ${median}`
    : `${median} points`
}

/** The sections of the list "On this page", by the id of their heading. */
const SECTIONS = [
  { id: 'kiln-plan-forecast', text: 'Forecast' },
  { id: 'kiln-stick-title', text: 'Story stick' },
  { id: 'kiln-plan-work', text: 'Work items' },
  { id: 'kiln-plan-reqs', text: 'Requirements' },
  { id: 'kiln-plan-decisions', text: 'Decisions' },
]

/**
 * The Plan page (FR-19 of the ladders and insights PRD): one plan of the knowledge base of a repo,
 * with each work item, its pull requests and their polish ladders. The requirements table and the
 * decisions come from the PRD page at the head of the default branch (DEC-12). The ladders are the polish
 * signals of the list (FR-14), so the page makes no query of its own.
 * shortcut: only the pull requests of the Created list show; read the pull requests of the plan
 * by their issues when the owner wants the pull requests of other authors.
 */
export default class PlanPage extends Component<{
  Args: { repo: string; planKey: string; stick: StickChoices }
}> {
  @service('stack-list') declare stackList: StackListService

  get docs(): RepoDocs | null {
    const links = this.stackList.repoLinks.get(this.args.repo)
    return links?.state === 'ok' ? links.docs : null
  }

  get title(): string {
    return this.docs?.links.pages[this.args.planKey]?.title ?? this.args.planKey
  }

  get prdUrl(): string | null {
    return this.docs ? pageUrl(this.docs, this.args.planKey) : null
  }

  /** The groups of the list in the repo of the plan. */
  get groups(): Group[] {
    return (this.stackList.list?.groups ?? []).filter(group => group.repo === this.args.repo)
  }

  /** The pull requests of the list that link one work item, by `prd/<folder>#WI-n`. */
  get membersByItem(): Map<string, Member[]> {
    const byItem = new Map<string, Member[]>()
    for (const group of this.groups)
      for (const member of group.members)
        for (const item of this.stackList.linksOf(member.pr)?.items ?? [])
          byItem.set(item.key, [...(byItem.get(item.key) ?? []), member])
    return byItem
  }

  get cards(): PlanCard[] {
    const docs = this.docs
    if (!docs) return []
    const byItem = this.membersByItem
    return workItemsOf(docs.links, this.args.planKey).map(item => {
      const key = `${this.args.planKey}#${item.id}`
      return {
        id: item.id,
        title: item.title,
        reqs: (docs.links.items[key]?.reqs ?? []).join(' · '),
        after: item.blockers.length ? `after ${item.blockers.join(', ')}` : 'No blocker',
        points: pointsOf(item),
        members: byItem.get(key) ?? [],
      }
    })
  }

  get items(): PlanWorkItem[] {
    return this.docs ? workItemsOf(this.docs.links, this.args.planKey) : []
  }

  /** The folder of the plan: the story stick takes the key without `prd/`. */
  get folder(): string {
    return this.args.planKey.replace(/^prd\//, '')
  }

  get links() {
    return this.stackList.repoLinks.get(this.args.repo)
  }

  sections = SECTIONS

  /** The counts of the PRD and its epic, for example "9 FRs · 3 NFRs · 5 work items · epic HAR-58". */
  get meta(): string {
    const reqs = [...(this.prd?.cards?.reqs.keys() ?? [])]
    const count = (prefix: string) => reqs.filter(id => id.startsWith(prefix)).length
    const epic = this.docs?.links.pages[this.args.planKey]?.tracker?.url ?? ''
    const key = /[A-Z][A-Z0-9]*-\d+/.exec(epic)?.[0]
    return [
      reqs.length ? `${count('FR-')} FRs` : '',
      reqs.length ? `${count('NFR-')} NFRs` : '',
      `${this.cards.length} work items`,
      key ? `epic ${key}` : '',
    ]
      .filter(Boolean)
      .join(' · ')
  }

  get prd() {
    return this.stackList.prdPageOf(this.args.repo, this.args.planKey)
  }

  /** Each requirement of the PRD page, with the work items that cover it and their pull requests. */
  get requirements(): ReqRow[] {
    const cards = this.prd?.cards
    if (!cards) return []
    const byItem = this.membersByItem
    const work = [...cards.work.values()]
    return [...cards.reqs.values()].map(req => {
      const items = work.filter(item => item.reqs.includes(req.id)).map(item => item.id)
      const prs = items.flatMap(id => byItem.get(`${this.args.planKey}#${id}`) ?? [])
      return {
        id: req.id,
        title: req.title,
        items: items.join(' '),
        prs: [...new Set(prs.map(member => `#${member.pr.number}`))].join(' '),
      }
    })
  }

  get decisions(): PrdCard[] {
    return [...(this.prd?.cards?.decisions.values() ?? [])]
  }

  /** The route models of the first GitHub stack with a pull request of the plan, or null. */
  get stack(): { label: string; models: [string, string, string] } | null {
    const prs = new Set([...this.membersByItem.values()].flat().map(member => member.pr.id))
    for (const group of this.groups) {
      const models = stackModels(group)
      if (models && group.members.some(member => prs.has(member.pr.id)))
        return { label: `Open Stack #${models[2]}`, models }
    }
    return null
  }

  /** Why the page shows no work item, or null. */
  get message(): string | null {
    const links = this.stackList.repoLinks.get(this.args.repo)
    if (links === undefined) return `Kiln cannot read the knowledge base of ${this.args.repo}.`
    if (links.state === 'error') return links.message
    if (links.state === 'none') return `${this.args.repo} has no knowledge base.`
    if (this.cards.length === 0)
      return `The knowledge base of ${this.args.repo} has no plan ${this.args.planKey}.`
    return null
  }

  <template>
    <article class='kiln-plan-page' data-test-kiln-plan-page>
      <nav class='kiln-plan-page-crumbs kiln-muted' aria-label='Breadcrumbs'>
        <LinkTo @route='plans'>Plans</LinkTo>
        ›
        {{@repo}}
      </nav>
      <p class='kiln-stack-overline'><span class='kiln-stack-overline-words'>Product requirements</span></p>
      <h1 class='kiln-stack-title' data-test-kiln-plan-page-title>{{this.title}}</h1>
      <div class='kiln-plan-page-actions'>
        {{#if this.stack}}
          <LinkTo
            @route='stack'
            @models={{this.stack.models}}
            data-test-kiln-plan-page-stack
            {{asButton}}
          >
            {{this.stack.label}}
          </LinkTo>
        {{/if}}
        {{#if this.prdUrl}}
          <LinkOut @url={{this.prdUrl}} @text='Read the full PRD' {{asButton variant='outline'}} />
        {{/if}}
        {{#unless this.message}}
          <span class='kiln-muted' data-test-kiln-plan-page-meta>{{this.meta}}</span>
        {{/unless}}
      </div>
      {{#if this.message}}
        <p class='kiln-muted' data-test-kiln-plan-page-message>{{this.message}}</p>
      {{else}}
        <div class='kiln-plan-page-body'>
          {{! A list of anchor links: no Joinery part is a table of contents of one page. }}
          <nav class='kiln-plan-page-toc' aria-label='On this page'>
            <p class='kiln-stack-tile-name'>On this page</p>
            <ul>
              {{#each this.sections as |section|}}
                <li><a
                    href='#{{section.id}}'
                    data-test-kiln-plan-page-section-link
                  >{{section.text}}</a></li>
              {{/each}}
            </ul>
          </nav>
          <div class='kiln-plan-page-main'>
            <section aria-labelledby='kiln-plan-forecast'>
              <h2 id='kiln-plan-forecast' class='kiln-plan-page-h2'>Forecast</h2>
              <PlanForecast @items={{this.items}} />
            </section>

            <StoryStick
              @repo={{@repo}}
              @plan={{this.folder}}
              @links={{this.links}}
              @mode={{@stick.placeMode}}
              @lanes={{@stick.laneCount}}
              @view={{@stick.shown}}
              @selected={{@stick.item}}
              @onModeChange={{@stick.setMode}}
              @onLanesChange={{@stick.setLanes}}
              @onViewChange={{@stick.setView}}
              @onSelect={{@stick.select}}
              @inPage={{true}}
            />

            <section aria-labelledby='kiln-plan-work'>
              <h2 id='kiln-plan-work' class='kiln-plan-page-h2'>Work items, in the order of the
                stack</h2>
              <ul class='kiln-plan-page-items'>
                {{#each this.cards key='id' as |card|}}
                  <li class='kiln-plan-page-item' data-test-kiln-plan-page-item>
                    <p class='kiln-plan-page-item-top kiln-muted'>
                      <code aria-hidden='true'>{{card.id}}</code>
                      <span>{{card.after}}</span>
                    </p>
                    <h3 class='kiln-stack-plan-item-title' data-test-kiln-plan-page-item-title>
                      <span class='kiln-sr-only'>{{card.id}}</span>
                      {{card.title}}
                    </h3>
                    {{#if card.points}}
                      <p data-test-kiln-plan-page-item-points>{{card.points}}</p>
                    {{/if}}
                    <p class='kiln-muted'>{{card.reqs}}</p>
                    {{#each card.members key='pr.id' as |member|}}
                      <div class='kiln-plan-page-pr'>
                        <LinkTo
                          @route='pr'
                          @models={{prModels member.pr}}
                          class='kiln-pr-title'
                          data-test-kiln-pr-title
                        >
                          <span data-test-kiln-pr-number>#{{member.pr.number}}</span>
                          {{member.pr.title}}
                        </LinkTo>
                        <LadderStrip @member={{member}} />
                      </div>
                    {{else}}
                      <p class='kiln-muted' data-test-kiln-plan-page-no-pr>No pull request</p>
                    {{/each}}
                  </li>
                {{/each}}
              </ul>
            </section>

            <section aria-labelledby='kiln-plan-reqs'>
              <h2 id='kiln-plan-reqs' class='kiln-plan-page-h2'>Requirements and where they stand</h2>
              {{#if this.prd.message}}
                <p class='kiln-muted' data-test-kiln-plan-page-prd-message>{{this.prd.message}}</p>
              {{/if}}
              {{#if this.requirements.length}}
                <div class='kiln-plan-page-table'>
                  <table>
                    <thead>
                      <tr><th scope='col'>ID</th><th scope='col'>Requirement</th><th
                          scope='col'
                        >Work item</th><th scope='col'>Pull request</th></tr>
                    </thead>
                    <tbody>
                      {{#each this.requirements key='id' as |req|}}
                        <tr data-test-kiln-plan-page-req>
                          <th scope='row'>{{req.id}}</th>
                          <td>{{req.title}}</td>
                          <td>{{req.items}}</td>
                          <td>{{req.prs}}</td>
                        </tr>
                      {{/each}}
                    </tbody>
                  </table>
                </div>
              {{/if}}
            </section>

            <section aria-labelledby='kiln-plan-decisions'>
              <h2 id='kiln-plan-decisions' class='kiln-plan-page-h2'>Decisions</h2>
              <ul class='kiln-plan-page-items'>
                {{#each this.decisions key='id' as |decision|}}
                  <li class='kiln-plan-page-item' data-test-kiln-plan-page-decision>
                    <b>{{decision.id}}</b>
                    {{decision.title}}
                  </li>
                {{/each}}
              </ul>
            </section>
          </div>
        </div>
      {{/if}}
    </article>
  </template>
}
