import type { TOC } from '@ember/component/template-only'
import { AppShell, TitleBar } from '@ember-joinery/ember'
import AccountMenu from 'kiln/components/account-menu'
import AccountSwitch from 'kiln/components/account-switch'
import DemoNotice from 'kiln/components/demo-notice'
import KilnNav from 'kiln/components/kiln-nav'
import UpdatePrompt from 'kiln/components/update-prompt'
import type ApplicationController from 'kiln/controllers/application'

// The frame of Kiln: the Joinery AppShell, with a skip link to the content. The desktop window
// has no native title bar, so its header is a Joinery TitleBar: a drag region with room for the
// window controls (WI-1, NFR-1). The PWA has a plain bar.
const ApplicationTemplate: TOC<{ Args: { controller: ApplicationController } }> = <template>
  <AppShell class='kiln-shell' data-test-kiln-shell as |shell|>
    {{#if @controller.host.titleBarControls}}
      {{! The TitleBar is the banner, so the region of the shell is a plain div. }}
      <shell.Header @as='div' @material={{false}} @scrollEdge='none' class='kiln-bar-frame'>
        <TitleBar
          @name='kiln'
          @controls={{@controller.host.titleBarControls}}
          class='kiln-title-bar'
          as |bar|
        >
          <bar.Leading>
            <span class='kiln-brand' data-test-kiln-brand>Kiln</span>
            <KilnNav />
          </bar.Leading>
          <bar.Trailing data-no-drag>
            <AccountSwitch />
            <AccountMenu />
          </bar.Trailing>
        </TitleBar>
      </shell.Header>
    {{else}}
      <shell.Header class='kiln-bar'>
        <span class='kiln-brand' data-test-kiln-brand>Kiln</span>
        <KilnNav />
        <AccountSwitch />
        <AccountMenu />
      </shell.Header>
    {{/if}}
    <shell.Main class='kiln-main'>
      <DemoNotice />
      <UpdatePrompt />
      {{outlet}}
    </shell.Main>
  </AppShell>
</template>

export default ApplicationTemplate
