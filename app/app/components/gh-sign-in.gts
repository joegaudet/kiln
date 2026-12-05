import Component from '@glimmer/component'
import { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { on } from '@ember/modifier'
import { isDestroying } from '@ember/destroyable'
import { waitForPromise } from '@ember/test-waiters'
import { Button, Empty, InputGroup, Spinner } from '@ember-joinery/ember'
import type ClipboardService from 'kiln/services/clipboard'
import type HostService from 'kiln/services/host'

/** The command that adds a github.com account to gh. */
export const GH_LOGIN = 'gh auth login'

/**
 * The desktop app with no github.com account in gh (FR-2): the user runs `gh auth login` in a
 * terminal, then clicks Check again. The sign-in with the Kiln GitHub App, the second action of
 * FR-2, waits for a decision of the plan (the open question on the desktop sign-in).
 */
export default class GhSignIn extends Component {
  @service declare host: HostService
  @service declare clipboard: ClipboardService

  /** The text after Copy or Check again. */
  @tracked status = ''
  @tracked checking = false

  copy = (): Promise<void> =>
    waitForPromise(
      this.clipboard.write(GH_LOGIN).then(
        () => this.#say('Kiln copied the command.'),
        () => this.#say('Kiln could not copy the command. Select it, then copy it.'),
      ),
    )

  checkAgain = async (): Promise<void> => {
    this.checking = true
    this.status = ''
    try {
      const found = await waitForPromise(this.host.checkAccounts())
      if (!found) this.#say('gh has no github.com account yet.')
    } finally {
      if (!isDestroying(this)) this.checking = false
    }
  }

  #say(text: string): void {
    if (!isDestroying(this)) this.status = text
  }

  <template>
    <section class='kiln-list' data-test-kiln-gh-sign-in>
      <h1 class='kiln-title' data-test-kiln-gh-sign-in-title>Sign in to GitHub with gh</h1>
      <Empty class='kiln-empty' as |e|>
        <e.Header>
          <e.Title>gh has no github.com account</e.Title>
          <e.Description>Kiln uses the accounts of gh, the GitHub CLI. Run this command in a
            terminal, then click Check again.</e.Description>
        </e.Header>
        <e.Content class='kiln-gh-sign-in-actions'>
          <InputGroup class='kiln-gh-command' as |g|>
            <g.Input
              @value={{GH_LOGIN}}
              readonly
              spellcheck='false'
              aria-label='The command to sign in to gh'
              class='kiln-mono'
            />
            <g.Addon @align='inline-end'>
              <g.Button aria-label='Copy the command' {{on 'click' this.copy}}>Copy</g.Button>
            </g.Addon>
          </InputGroup>
          <Button
            @variant='outline'
            disabled={{this.checking}}
            aria-busy={{if this.checking 'true' 'false'}}
            {{on 'click' this.checkAgain}}
          >
            {{#if this.checking}}
              <Spinner @label='Kiln lists the accounts of gh' />
            {{/if}}
            Check again
          </Button>
          <p role='status' class='kiln-muted' data-test-kiln-gh-sign-in-status>{{this.status}}</p>
        </e.Content>
      </Empty>
    </section>
  </template>
}
