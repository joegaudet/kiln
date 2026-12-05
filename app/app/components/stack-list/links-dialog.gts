import Component from '@glimmer/component'
import { tracked } from '@glimmer/tracking'
import { service } from '@ember/service'
import { on } from '@ember/modifier'
import { fn } from '@ember/helper'
import { Button, Dialog } from '@ember-joinery/ember'
import { linksMarkdown, sourceText, type PrLinks, type PullRequest } from '@kiln/stacks'
import type ClipboardService from 'kiln/services/clipboard'
import type HostService from 'kiln/services/host'
import type StackListService from 'kiln/services/stack-list'
import LinkOut from './link-out.gts'
import { gapText, trackerWord } from './links-text.ts'
import { positionOf } from './text.ts'

const unique = (values: string[]) => [...new Set(values)]
const reqsOf = (links: PrLinks) => unique(links.items.flatMap(item => item.reqs)).join(', ')
const decisionsOf = (links: PrLinks) =>
  unique(links.items.flatMap(item => item.decisions)).join(', ')
const hasRows = (links: PrLinks) => links.issue !== null || links.items.length > 0
const isNoIssue = (links: PrLinks) => links.gap === 'no-issue'
const itemText = (item: { id: string; title: string }) => `${item.id} ${item.title}`
const adrText = (adr: { label: string; title: string }) => `${adr.label} ${adr.title}`

/**
 * The links dialog of a pull request (FR-7): the issue and where Kiln found it, the work items
 * and their PRD, the requirements and decisions, the ADRs and the project; or why it has a gap
 * mark. Open WI-n opens the published plan until the Documents tab (WI-5). The desktop app opens
 * only links to github.com (NFR-1), so there it copies the link of the work item.
 */
export default class LinksDialog extends Component {
  @service('stack-list') declare stackList: StackListService
  @service declare host: HostService
  @service declare clipboard: ClipboardService

  /** What the last action did. A live region reads it. */
  @tracked status = ''

  get isOpen(): boolean {
    return this.stackList.linksOpen !== null
  }

  get pr(): PullRequest | null {
    return this.stackList.linksOpen?.member.pr ?? null
  }

  get links(): PrLinks | null {
    return this.pr ? this.stackList.linksOf(this.pr) : null
  }

  /** The repo and the place of the pull request, for example "… · Stack #12, 2/4". */
  get hint(): string {
    const open = this.stackList.linksOpen
    if (!open) return ''
    const { member, group } = open
    if (group.kind === 'single') return group.repo
    return `${group.repo} · ${group.label}, ${positionOf(member, group)}`
  }

  get gap(): string {
    const links = this.links
    return links?.gap && this.pr ? gapText(links.gap, links, this.pr.repo) : ''
  }

  get firstItem(): PrLinks['items'][number] | null {
    return this.links?.items[0] ?? null
  }

  get opensFirstItem(): boolean {
    return this.host.opensUrl(this.firstItem?.url ?? null)
  }

  setOpen = (open: boolean): void => {
    if (open) return
    this.status = ''
    this.stackList.closeLinks()
  }

  copyMarkdown = async (): Promise<void> => {
    if (!this.pr || !this.links) return
    await this.clipboard.write(linksMarkdown(this.pr, this.links))
    this.status = 'Copied the links as Markdown.'
  }

  copyLink = async (name: string, url: string): Promise<void> => {
    await this.clipboard.write(url)
    this.status = `Copied the link of ${name}.`
  }

  <template>
    <Dialog @name='links' @open={{this.isOpen}} @onOpenChange={{this.setOpen}} as |d|>
      <d.Content class='kiln-links-dialog' data-test-kiln-links-dialog>
        {{#if this.pr}}
          <d.Header>
            <d.Title>#{{this.pr.number}} {{this.pr.title}}</d.Title>
            <d.Description data-test-kiln-links-hint>{{this.hint}}</d.Description>
          </d.Header>
          {{#if this.gap}}
            <p class='kiln-links-gap' data-test-kiln-links-gap>{{this.gap}}</p>
          {{/if}}
          {{#if this.links}}
            {{#if (hasRows this.links)}}
              <dl class='kiln-links-dl'>
                {{#if this.links.issue}}
                  <dt data-test-kiln-links-term>Issue</dt>
                  <dd data-test-kiln-links-value>
                    <LinkOut @url={{this.links.issue.url}} @text={{this.links.issue.id}} />
                    <small>{{sourceText this.links.issue}}</small>
                  </dd>
                {{/if}}
                {{#each this.links.items as |item|}}
                  <dt data-test-kiln-links-term>Work item</dt>
                  <dd data-test-kiln-links-value>
                    <LinkOut @url={{item.url}} @text={{itemText item}} />
                    <small>in the PRD
                      <LinkOut @url={{item.prd.url}} @text={{item.prd.title}} /></small>
                  </dd>
                {{/each}}
                {{#if this.links.items.length}}
                  <dt data-test-kiln-links-term>Covers</dt>
                  <dd data-test-kiln-links-value>{{reqsOf this.links}}</dd>
                  {{#if (decisionsOf this.links)}}
                    <dt data-test-kiln-links-term>Decisions</dt>
                    <dd data-test-kiln-links-value>{{decisionsOf this.links}}</dd>
                  {{/if}}
                {{/if}}
                {{#if this.links.adrs.length}}
                  <dt data-test-kiln-links-term>ADRs</dt>
                  <dd data-test-kiln-links-value>
                    {{#each this.links.adrs as |adr|}}
                      <LinkOut @url={{adr.url}} @text={{adrText adr}} />
                    {{/each}}
                  </dd>
                {{/if}}
                {{#if this.links.project}}
                  <dt data-test-kiln-links-term>{{trackerWord this.links.project}}</dt>
                  <dd data-test-kiln-links-value>
                    <LinkOut @url={{this.links.project.url}} @text={{this.links.project.url}} />
                  </dd>
                {{/if}}
              </dl>
            {{/if}}
          {{/if}}
          <p role='status' class='kiln-muted kiln-links-status'>{{this.status}}</p>
          <d.Footer @showCloseButton={{true}}>
            {{#if this.links}}
              <Button @variant='outline' {{on 'click' this.copyMarkdown}}>Copy as Markdown</Button>
              {{#if (isNoIssue this.links)}}
                <Button
                  @as='a'
                  @variant='outline'
                  href={{this.pr.url}}
                  target='_blank'
                  rel='noopener noreferrer'
                >Edit on GitHub</Button>
              {{/if}}
            {{/if}}
            {{#if this.firstItem}}
              {{#if this.opensFirstItem}}
                <Button
                  @as='a'
                  href={{this.firstItem.url}}
                  target='_blank'
                  rel='noopener noreferrer'
                >Open {{this.firstItem.id}}</Button>
              {{else if this.firstItem.url}}
                <Button {{on 'click' (fn this.copyLink this.firstItem.id this.firstItem.url)}}>Copy
                  the link of
                  {{this.firstItem.id}}</Button>
              {{/if}}
            {{/if}}
          </d.Footer>
        {{/if}}
      </d.Content>
    </Dialog>
  </template>
}
