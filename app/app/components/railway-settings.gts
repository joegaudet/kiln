import Component from '@glimmer/component'
import { tracked } from '@glimmer/tracking'
import { service } from '@ember/service'
import { on } from '@ember/modifier'
import { Button, Dialog, Input, Label } from '@ember-joinery/ember'
import type RailwayService from 'kiln/services/railway'

/**
 * The Railway dialog of the account menu: the project ID and the Railway token of the PR
 * environments. The token is sealed on the device and goes only to the Kiln server, which calls
 * Railway. The field of the token is always empty: the page never reads the token back.
 */
export default class RailwaySettings extends Component<{
  Args: { open: boolean; onOpenChange: (open: boolean) => void }
}> {
  @service declare railway: RailwayService

  @tracked projectId = ''
  @tracked token = ''
  @tracked status = ''

  constructor(owner: unknown, args: RailwaySettings['args']) {
    super(owner as never, args)
    void this.railway.settings().then(settings => {
      this.projectId = settings?.projectId ?? ''
    })
  }

  setProjectId = (value: string): void => {
    this.projectId = value
  }

  setToken = (value: string): void => {
    this.token = value
  }

  save = async (event: Event): Promise<void> => {
    event.preventDefault()
    const projectId = this.projectId.trim()
    const token = this.token.trim()
    if (projectId === '' || token === '') {
      this.status = 'Enter the project ID and the token.'
      return
    }
    await this.railway.configure({ projectId, token })
    this.token = ''
    this.status = 'Railway is on.'
  }

  remove = async (): Promise<void> => {
    await this.railway.configure(null)
    this.projectId = ''
    this.token = ''
    this.status = 'Railway is off.'
  }

  <template>
    <Dialog @name='railway' @open={{@open}} @onOpenChange={{@onOpenChange}} as |d|>
      <d.Content @showCloseButton={{true}} data-test-kiln-railway-settings>
        <d.Header>
          <d.Title>Railway PR environments</d.Title>
          <d.Description>Show the Railway environment of each pull request in the list. Use an
            account or workspace token: a project token cannot list the PR environments.</d.Description>
        </d.Header>
        <form class='kiln-railway-form' {{on 'submit' this.save}}>
          <Label for='kiln-railway-project'>Project ID</Label>
          <Input
            id='kiln-railway-project'
            @value={{this.projectId}}
            @onValueChange={{this.setProjectId}}
            autocomplete='off'
            data-test-kiln-railway-project
          />
          <Label for='kiln-railway-token'>Railway token</Label>
          <Input
            id='kiln-railway-token'
            type='password'
            @value={{this.token}}
            @onValueChange={{this.setToken}}
            autocomplete='off'
            data-test-kiln-railway-token
          />
          <p role='status' class='kiln-muted'>{{this.status}}</p>
          <div class='kiln-railway-actions'>
            <Button type='submit' data-test-kiln-railway-save>Save</Button>
            <Button
              type='button'
              @variant='outline'
              data-test-kiln-railway-remove
              {{on 'click' this.remove}}
            >Remove</Button>
          </div>
        </form>
      </d.Content>
    </Dialog>
  </template>
}
