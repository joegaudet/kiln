import PrFrameView from 'kiln/components/pr-frame/index'
import { GitHubError, GitHubErrorKind } from '@kiln/github'
import { gh, storyHost, withPr } from 'kiln/stories/seed'
import { Tab } from 'kiln/enums'

const model = {
  ref: { owner: 'joegaudet', repo: 'ember-lattice', number: 226 },
  tab: Tab.Conversation,
}

/** FR-9: the account joegaudet cannot read the pull request. The desktop offers jg-review. */
export const story = {
  name: 'Kiln/PrFrame/Cannot read',
  setup: withPr(model.ref, () =>
    storyHost(undefined, gh('joegaudet', 'jg-review')).respond(
      'KilnPr',
      new GitHubError(
        GitHubErrorKind.GraphQL,
        'Could not resolve to a PullRequest with the number of 226.',
        {
          type: 'NOT_FOUND',
        },
      ),
      'joegaudet',
    ),
  ),
}

export const template = <template>
  <div class='kiln-shell kiln-story'><PrFrameView @model={{model}} /></div>
</template>
