import AccountSwitch from 'kiln/components/account-switch'
import { gh, storyHost, withList } from 'kiln/stories/seed'

/** FR-2: two gh accounts. The switch changes the account of Kiln only. */
export const story = {
  name: 'Kiln/AccountSwitch',
  setup: withList(() => storyHost(undefined, gh('joegaudet', 'jg-review'))),
}

export const template = <template>
  <div class='kiln-shell kiln-story'><AccountSwitch /></div>
</template>
