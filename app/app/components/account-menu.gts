import Component from '@glimmer/component'
import { service } from '@ember/service'
import { Button, DropdownMenu } from '@ember-joinery/ember'
import type HostService from 'kiln/services/host'

/**
 * The account menu of the PWA (FR-3): the login of the sign-in, and Sign out. One sign-in gives
 * one account. The desktop uses the account switch for its gh accounts.
 */
export default class AccountMenu extends Component {
  @service declare host: HostService

  get login(): string | null {
    return this.host.accounts.find(account => account.source === 'app')?.login ?? null
  }

  signOut = (): void => {
    void this.host.signOut()
  }

  <template>
    {{#if this.login}}
      <div class='kiln-account-menu' data-test-kiln-account-menu>
        <DropdownMenu @name='account' as |m|>
          <Button @variant='outline' @size='sm' {{m.trigger}}>
            <span data-test-kiln-account-login>{{this.login}}</span>
          </Button>
          <m.Content>
            <m.Label>Signed in as {{this.login}}</m.Label>
            <m.Separator />
            <m.Item @onSelect={{this.signOut}}>Sign out</m.Item>
          </m.Content>
        </DropdownMenu>
      </div>
    {{/if}}
  </template>
}
