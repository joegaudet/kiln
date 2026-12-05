import Component from '@glimmer/component'
import { service } from '@ember/service'
import { ToggleGroup } from '@ember-joinery/ember'
import type HostService from 'kiln/services/host'
import type StackListService from 'kiln/services/stack-list'

/**
 * The account switch of the desktop (FR-2): the accounts of gh, then the accounts of the Kiln
 * GitHub App. It changes the account of Kiln only: the active account of gh stays as it is.
 */
export default class AccountSwitch extends Component {
  @service declare host: HostService
  @service('stack-list') declare stackList: StackListService

  /** Each account of the desktop host. The account of the PWA is in the account menu. */
  get accounts() {
    return this.host.host?.capabilities().build === 'desktop' ? this.host.accounts : []
  }

  get selected(): string | undefined {
    return this.host.account ?? undefined
  }

  /** A click on the selected item gives no value. Kiln always has one account. */
  select = (value: string | string[]) => {
    if (typeof value === 'string' && value !== '') void this.stackList.useAccount(value)
  }

  <template>
    {{#if this.accounts.length}}
      <div class='kiln-account-switch' data-test-kiln-account-switch>
        <span id='kiln-account-label' class='kiln-muted'>Account</span>
        <ToggleGroup
          @type='single'
          @value={{this.selected}}
          @onValueChange={{this.select}}
          @variant='outline'
          @size='sm'
          aria-labelledby='kiln-account-label'
          as |g|
        >
          {{#each this.accounts key='login' as |account|}}
            <g.Item @value={{account.login}}>{{account.login}}</g.Item>
          {{/each}}
        </ToggleGroup>
      </div>
    {{/if}}
  </template>
}
