import Component from '@glimmer/component'
import { tracked } from '@glimmer/tracking'
import { service } from '@ember/service'
import { waitForPromise } from '@ember/test-waiters'
import { hash } from '@ember/helper'
import { on } from '@ember/modifier'
import { LinkTo } from '@ember/routing'
import { Badge, Button, Tabs, toast } from '@ember-joinery/ember'
import { TimelineKind, type PrFrame } from '@kiln/pr'
import type { Ladder } from '@kiln/stacks'
import type { Read } from '@kiln/github'
import type StackListService from 'kiln/services/stack-list'
import type ClipboardService from 'kiln/services/clipboard'
import { prModels } from 'kiln/components/stack-list/text'
import { safeHtmlOf } from 'kiln/modifiers/safe-html'
import { Tab } from 'kiln/enums'

/** A rung and a finding as Kiln reads them from tree.json. */
type Rung = Read<Ladder>['rungs'][number]
type RungFinding = NonNullable<Rung['findings']>[number]

const STATES: Record<string, string> = {
  fixed: 'Fixed',
  accepted: 'Accepted',
  'not-fixed': 'Not fixed',
}

const stateText = (finding: RungFinding) => STATES[finding.state] ?? finding.state
const placeText = (finding: RungFinding) =>
  finding.line === undefined ? finding.file : `${finding.file}:${finding.line}`
const lineOf = (finding: RungFinding) => (finding.line === undefined ? null : String(finding.line))
/** A rung from before rung findings has no list: its detail comes from the marker review. */
const isOlder = (rung: Rung) => rung.findings === undefined
const roundId = (rung: Rung) => String(rung.round)
const healthText = (rung: Rung) => rung.health.map(h => h ?? '?').join(' → ')
const openCount = (rung: Rung) => Object.values(rung.open).reduce((sum, n) => sum + n, 0)
const openText = (rung: Rung) => {
  const open = openCount(rung)
  return open === 0 ? 'None open' : `${open} open`
}
/** Only an https report is a link: tree.json comes from the head of the pull request. */
// shortcut: a page key of the quality folder gets no link; link the knowledge base page when Kiln has its address.
const reportUrl = (rung: Rung) => (rung.url.startsWith('https://') ? rung.url : null)

/**
 * The Polish tab of the PR frame (FR-16 and FR-24 of the ladders and insights PRD): the rounds of
 * the polish ladder as a vertical tab list, newest first, and the detail of the selected round.
 * The detail comes from the findings of the rung, else from the marker review of the round
 * (DEC-11). A pull request that is evidence of a Coder insights group shows a hint.
 */
export default class PolishTab extends Component<{ Args: { frame: PrFrame } }> {
  @service('stack-list') declare stackList: StackListService
  @service declare clipboard: ClipboardService

  /** The round that the user selected, or null for the newest. */
  @tracked picked: string | null = null

  get ladder(): Read<Ladder> | null {
    return this.stackList.ladderOf(this.args.frame.pr)
  }

  /** The rungs, newest first. */
  get rungs(): readonly Rung[] {
    return [...(this.ladder?.rungs ?? [])].reverse()
  }

  /** The selected round. Another pull request has other rounds, so it falls back to the newest. */
  get selected(): string {
    const picked = this.picked
    if (picked !== null && this.rungs.some(rung => roundId(rung) === picked)) return picked
    return this.rungs[0] === undefined ? '' : roundId(this.rungs[0])
  }

  get hint() {
    return this.stackList.insightOf(this.args.frame.pr)
  }

  get emptyText(): string {
    return `No rounds yet. Run polish-once on ${this.args.frame.pr.head}.`
  }

  /** Copies the command of one polish round of this pull request (FR-27). */
  runRound = (): Promise<void> =>
    waitForPromise(
      this.clipboard.write(`/polish-once pr=${this.args.frame.pr.number}`).then(
        () => toast('Copied'),
        () => toast.error('Kiln could not copy the command'),
      ),
    ).then(() => {})

  select = (value: string): void => {
    this.picked = value
  }

  roundsOf = (rung: Rung): string => `Round ${rung.round} of ${rung.rounds ?? this.rungs.length}`

  /** The HTML of the last review with the polish marker of this round, or null (FR-16). */
  reviewOf = (rung: Rung): string | null =>
    this.args.frame.timeline.findLast(
      item => item.kind === TimelineKind.Review && item.round === rung.round,
    )?.html ?? null

  get diffModels(): [string, string, number, string] {
    return prModels(this.args.frame.pr, Tab.Files)
  }

  <template>
    <section class='kiln-polish-tab' aria-label='Polish ladder' data-test-kiln-polish-tab>
      <Button @variant='outline' {{on 'click' this.runRound}} data-test-kiln-run-round>Run a round</Button>
      {{#if this.hint}}
        <p class='kiln-insight-hint' data-test-kiln-insight-hint>
          {{this.hint.text}}.
          {{#if this.hint.url}}
            <a
              href={{this.hint.url}}
              target='_blank'
              rel='noopener noreferrer'
              data-test-kiln-insight-hint-link
            >{{this.hint.title}}</a>
          {{else}}
            {{this.hint.title}}
          {{/if}}
        </p>
      {{/if}}
      {{#if this.rungs.length}}
        <Tabs
          @value={{this.selected}}
          @onValueChange={{this.select}}
          @orientation='vertical'
          @name='rounds'
          class='kiln-rounds'
          as |t|
        >
          <t.List class='kiln-round-list' aria-label='Rounds'>
            {{#each this.rungs key='round' as |rung|}}
              <t.Trigger @value={{roundId rung}} class='kiln-round' data-test-kiln-round>
                <span class='kiln-round-name' data-test-kiln-round-name>Round {{rung.round}}</span>
                <span class='kiln-round-health'>{{healthText rung}}</span>
                <span>{{openText rung}} · {{rung.head}}</span>
              </t.Trigger>
            {{/each}}
          </t.List>
          {{#each this.rungs key='round' as |rung|}}
            <t.Content @value={{roundId rung}} class='kiln-round-detail'>
              <h2 class='kiln-box-title' data-test-kiln-round-heading>{{this.roundsOf rung}}</h2>
              <p class='kiln-muted'>{{rung.author}}
                ·
                {{rung.date}}
                · commit
                <code>{{rung.head}}</code></p>
              <p>Health <strong data-test-kiln-round-health>{{healthText rung}}</strong></p>
              {{#if rung.findings}}
                <ul class='kiln-findings' aria-label='Findings'>
                  {{#each rung.findings as |finding|}}
                    <li class='kiln-finding' data-test-kiln-finding>
                      <span>{{finding.severity}} · {{finding.pass}} ·</span>
                      <Badge @variant='secondary'>{{stateText finding}}</Badge>
                      <span>{{finding.finding}}</span>
                      <code>{{placeText finding}}</code>
                      <LinkTo
                        @route='pr'
                        @models={{this.diffModels}}
                        @query={{hash file=finding.file line=(lineOf finding) range=null}}
                        data-test-kiln-finding-diff
                      >Show in the diff</LinkTo>
                    </li>
                  {{/each}}
                </ul>
              {{else if (isOlder rung)}}
                {{#let (this.reviewOf rung) as |review|}}
                  {{#if review}}
                    <div class='kiln-prose' data-test-kiln-round-review {{safeHtmlOf review}}></div>
                  {{else}}
                    <p class='kiln-muted' data-test-kiln-polish-empty>The rung has no findings, and
                      the pull request has no review of this round.</p>
                  {{/if}}
                {{/let}}
              {{else}}
                <p class='kiln-muted' data-test-kiln-polish-empty>The round has no findings.</p>
              {{/if}}
              {{#if (reportUrl rung)}}
                <Button
                  @as='a'
                  href={{reportUrl rung}}
                  target='_blank'
                  rel='noopener noreferrer'
                  data-test-kiln-round-report
                >Open the report</Button>
              {{/if}}
            </t.Content>
          {{/each}}
        </Tabs>
      {{else}}
        <p class='kiln-muted' data-test-kiln-polish-empty>{{this.emptyText}}</p>
      {{/if}}
    </section>
  </template>
}
