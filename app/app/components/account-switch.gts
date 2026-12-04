import Component from '@glimmer/component'
import { service } from '@ember/service'
import { ToggleGroup } from '@ember-joinery/ember'
import type HostService from 'kiln/services/host'
import type StackListService from 'kiln/services/stack-list'

/**
 * The account switch (FR-2). It changes the account of Kiln only: on the desktop, the active
 * account of gh stays as it is.
 */
export default class AccountSwitch extends Component {
  @service declare host: HostService
  @service('stack-list') declare stackList: StackListService

  /** The gh accounts of the desktop. The account of the PWA is in the account menu. */
  get ghAccounts() {
    return this.host.accounts.filter(account => account.source === 'gh')
  }

  get selected(): string | undefined {
    return this.host.account ?? undefined
  }

  /** A click on the selected item gives no value. Kiln always has one account. */
  select = (value: string | string[]) => {
    if (typeof value === 'string' && value !== '') void this.stackList.useAccount(value)
  }

  <template>
    {{#if this.ghAccounts.length}}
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
          {{#each this.ghAccounts key='login' as |account|}}
            <g.Item @value={{account.login}}>{{account.login}}</g.Item>
          {{/each}}
        </ToggleGroup>
      </div>
    {{/if}}
  </template>
}
