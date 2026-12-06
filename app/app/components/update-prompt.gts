import Component from '@glimmer/component'
import { service } from '@ember/service'
import { on } from '@ember/modifier'
import { Alert, Button } from '@ember-joinery/ember'
import type PwaService from 'kiln/services/pwa'

/**
 * The prompt after a new release of the PWA (FR-4). The new shell waits until the user clicks
 * Reload, so a reload never comes in the middle of a review.
 */
export default class UpdatePrompt extends Component {
  @service declare pwa: PwaService

  <template>
    {{#if this.pwa.updateReady}}
      <Alert role='status' class='kiln-update' data-test-kiln-update as |alert|>
        <alert.Title data-test-kiln-update-text>A new version of Kiln is ready.</alert.Title>
        <alert.Action>
          <Button @size='sm' {{on 'click' this.pwa.reload}}>Reload</Button>
        </alert.Action>
      </Alert>
    {{/if}}
  </template>
}
