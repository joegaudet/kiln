import Component from '@glimmer/component'
import { service } from '@ember/service'
import { Badge } from '@ember-joinery/ember'
import type { PullRequest } from '@kiln/stacks'
import { DeployState, deployStateOf } from 'kiln/enums'
import type RailwayService from 'kiln/services/railway'
import LinkOut from './link-out.gts'

/**
 * The Railway PR environment of a pull request: its state, its URL and the page of its logs.
 * The desktop app opens only links to github.com, so there LinkOut shows the text only.
 */
export default class RailwayEnv extends Component<{
  Args: { pr: PullRequest; inGrid?: boolean }
}> {
  @service declare railway: RailwayService

  get env() {
    return this.railway.environmentOf(this.args.pr)
  }

  get state(): DeployState | null {
    return deployStateOf(this.env?.status ?? null)
  }

  <template>
    {{#if this.state}}
      <span class='kiln-railway' data-state={{this.state.value}} data-test-kiln-railway>
        <Badge @variant='outline' data-test-kiln-railway-state>Railway:
          {{this.state.label}}</Badge>
        {{#if this.env.url}}
          <LinkOut
            @url={{this.env.url}}
            @text='Open'
            @inGrid={{@inGrid}}
            aria-label='Open the Railway environment of #{{@pr.number}}'
            data-test-kiln-railway-link
          />
        {{/if}}
        {{#if this.env.logsUrl}}
          <LinkOut
            @url={{this.env.logsUrl}}
            @text='Logs'
            @inGrid={{@inGrid}}
            aria-label='The Railway logs of #{{@pr.number}}'
            data-test-kiln-railway-link
          />
        {{/if}}
      </span>
    {{/if}}
  </template>
}
