import { GitHubError, GitHubErrorKind } from '@kiln/github'
import { storyHost, withList } from 'kiln/stories/seed'
import ListStage from './list-stage.gts'

export const story = {
  name: 'Kiln/StackList/Error',
  setup: withList(() =>
    storyHost().respond('KilnList', new GitHubError(GitHubErrorKind.Auth, 'Bad credentials')),
  ),
}

export const template = <template><ListStage /></template>
