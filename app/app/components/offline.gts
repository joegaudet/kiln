import Component from '@glimmer/component'
import { service } from '@ember/service'
import { on } from '@ember/modifier'
import { Button, Empty } from '@ember-joinery/ember'
import type HostService from 'kiln/services/host'

/**
 * The list page with no network (FR-4). It shows no pull request data: Kiln has none in a cache.
 * Try again shows when the server or GitHub did not answer the refresh of the sign-in.
 */
export default class Offline extends Component {
  @service declare host: HostService

  tryAgain = (): void => {
    this.host.networkBack()
  }

  <template>
    <section class='kiln-list' data-test-kiln-offline>
      <h1 class='kiln-title' data-test-kiln-title>Stacks</h1>
      <Empty class='kiln-empty' as |e|>
        <e.Header>
          <e.Title data-test-kiln-offline-title>No network</e.Title>
          <e.Description data-test-kiln-offline-description>Kiln shows your stacks when the network
            comes back.</e.Description>
        </e.Header>
        {{#if this.host.canRetry}}
          <e.Content>
            <Button @variant='outline' {{on 'click' this.tryAgain}}>Try again</Button>
          </e.Content>
        {{/if}}
      </Empty>
    </section>
  </template>
}
