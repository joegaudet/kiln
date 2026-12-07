import Component from '@glimmer/component'
import { service } from '@ember/service'
import { LinkTo } from '@ember/routing'
import { Badge } from '@ember-joinery/ember'
import type { BadgeVariant } from '@ember-joinery/ember'
import type { InsightRow } from '@kiln/stacks'
import LinkOut from 'kiln/components/stack-list/link-out'
import type HostService from 'kiln/services/host'
import type StackListService from 'kiln/services/stack-list'

const KINDS: Record<string, string> = {
  check: 'Check',
  'review-guide': 'Review guide',
  rule: 'Rule',
  skill: 'Skill',
}
const kindOf = (row: InsightRow) => KINDS[row.kind] ?? row.kind
const stateOf = (row: InsightRow) => row.state.charAt(0).toUpperCase() + row.state.slice(1)
const VARIANTS: Record<string, BadgeVariant> = {
  open: 'default',
  merged: 'secondary',
  measured: 'secondary',
  listed: 'outline',
  dismissed: 'outline',
}
const variantOf = (row: InsightRow) => VARIANTS[row.state] ?? 'outline'
const prText = (row: InsightRow) => (row.prNumber === null ? 'Pull request' : `#${row.prNumber}`)

/**
 * The Coder insights screen of one repo (FR-23 of the ladders and insights PRD): one row for each
 * group, with its kind, its live state, its evidence pull requests, its insight pull request and
 * its recurrence. The run of the skill comes with the Claude panel of the desktop app (WI-16).
 */
export default class CoderInsights extends Component<{ Args: { repo: string } }> {
  @service declare host: HostService
  @service('stack-list') declare stackList: StackListService

  get rows(): InsightRow[] {
    return this.stackList.insightsOf(this.args.repo)
  }

  /** The text in the place of the Run button in a build with no Claude panel, or null. */
  get runNote(): string | null {
    const capabilities = this.host.host?.capabilities()
    return capabilities && !capabilities.claude
      ? `Run Coder insights in ${capabilities.whereItWorks}`
      : null
  }

  /** Why the screen shows no group, or null. */
  get message(): string | null {
    if (this.rows.length > 0) return null
    const links = this.stackList.repoLinks.get(this.args.repo)
    if (links?.state === 'error') return links.message
    if (links?.state === 'none') return `${this.args.repo} has no knowledge base.`
    return `${this.args.repo} has no Coder insights yet.`
  }

  pullUrl = (number: number): string => `https://github.com/${this.args.repo}/pull/${number}`

  <template>
    <article class='kiln-plan-page kiln-insights' data-test-kiln-coder-insights>
      <nav class='kiln-plan-page-crumbs kiln-muted' aria-label='Breadcrumbs'>
        <LinkTo @route='index'>Stacks</LinkTo>
        ›
        {{@repo}}
      </nav>
      <h1 class='kiln-stack-title' data-test-kiln-coder-insights-title>Coder insights of
        {{@repo}}</h1>
      <p class='kiln-muted'>Findings that come back in the polish rounds of this repo, and the
        changes that stop them.</p>
      {{#if this.runNote}}
        <p class='kiln-insights-run-note' data-test-kiln-coder-insights-run-note>
          {{this.runNote}}
        </p>
      {{/if}}
      {{#if this.message}}
        <p class='kiln-muted' data-test-kiln-coder-insights-message>{{this.message}}</p>
      {{else}}
        <ul class='kiln-insights-rows'>
          {{#each this.rows key='id' as |row|}}
            <li class='kiln-plan-page-item kiln-insights-row' data-test-kiln-insight-row>
              <h2 class='kiln-insights-title'>
                <span data-test-kiln-insight-title>{{row.title}}</span>
              </h2>
              <p class='kiln-insights-tags'>
                {{#if row.kind}}
                  <Badge @variant='outline' data-test-kiln-insight-kind>{{kindOf row}}</Badge>
                {{/if}}
                <Badge
                  @variant={{variantOf row}}
                  data-state={{row.state}}
                  data-test-kiln-insight-state
                >{{stateOf row}}</Badge>
              </p>
              {{#if row.evidence.length}}
                <p class='kiln-insights-line'>
                  <span class='kiln-muted'>Evidence:</span>
                  {{#each row.evidence as |number|}}
                    <LinkOut
                      @url={{this.pullUrl number}}
                      @text='#{{number}}'
                      data-test-kiln-insight-evidence
                    />
                  {{/each}}
                </p>
              {{/if}}
              {{#if row.pr}}
                <p class='kiln-insights-line'>
                  <span class='kiln-muted'>Insight pull request:</span>
                  <LinkOut @url={{row.pr}} @text={{prText row}} data-test-kiln-insight-pr />
                </p>
              {{/if}}
              {{#if row.recurrence}}
                <p class='kiln-insights-line' data-test-kiln-insight-recurrence>
                  Recurrence:
                  {{row.recurrence}}
                </p>
              {{/if}}
            </li>
          {{/each}}
        </ul>
      {{/if}}
    </article>
  </template>
}
