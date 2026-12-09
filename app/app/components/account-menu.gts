import Component from '@glimmer/component'
import { tracked } from '@glimmer/tracking'
import { service } from '@ember/service'
import { Button, Dialog, DropdownMenu } from '@ember-joinery/ember'
import type HostService from 'kiln/services/host'
import type PwaService from 'kiln/services/pwa'
import type RailwayService from 'kiln/services/railway'
import RailwaySettings from './railway-settings.gts'

/**
 * The account menu (FR-3, FR-4): the login of the sign-in with the Kiln GitHub App, Install Kiln
 * and Sign out. In the PWA, one sign-in gives one account. On the desktop it shows when the
 * account of the lists signed in with the app (FR-2); an account of gh has no menu.
 */
export default class AccountMenu extends Component {
  @service declare host: HostService
  @service declare pwa: PwaService
  @service declare railway: RailwayService

  /** The dialog with the steps of Safari is open. */
  @tracked installSteps = false
  /** The Railway dialog is open. */
  @tracked railwayOpen = false

  openRailway = (): void => {
    this.railwayOpen = true
  }

  setRailwayOpen = (open: boolean): void => {
    this.railwayOpen = open
  }

  get login(): string | null {
    return this.host.appAccount
  }

  /** Safari has no install prompt, so iOS gets the steps. Chromium gets its own prompt. */
  install = (): void => {
    if (this.pwa.ios) this.installSteps = true
    else void this.pwa.install()
  }

  setInstallSteps = (open: boolean): void => {
    this.installSteps = open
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
            {{#if this.pwa.installable}}
              <m.Item @onSelect={{this.install}}>Install Kiln</m.Item>
            {{/if}}
            {{#if this.railway.port}}
              <m.Item @onSelect={{this.openRailway}}>Railway PR environments</m.Item>
            {{/if}}
            <m.Item @onSelect={{this.signOut}}>Sign out</m.Item>
          </m.Content>
        </DropdownMenu>
        <Dialog
          @name='install'
          @open={{this.installSteps}}
          @onOpenChange={{this.setInstallSteps}}
          as |d|
        >
          <d.Content @showCloseButton={{true}}>
            <d.Header>
              <d.Title>Install Kiln</d.Title>
              <d.Description>Tap Share, then Add to Home Screen.</d.Description>
            </d.Header>
            <ol class='kiln-install-steps'>
              <li>Tap Share in the bar of Safari.</li>
              <li>Tap Add to Home Screen, then Add.</li>
              <li>Open Kiln from its icon on the home screen.</li>
            </ol>
          </d.Content>
        </Dialog>
        {{#if this.railwayOpen}}
          <RailwaySettings @open={{this.railwayOpen}} @onOpenChange={{this.setRailwayOpen}} />
        {{/if}}
      </div>
    {{/if}}
  </template>
}
