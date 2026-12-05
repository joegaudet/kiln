import { withList } from 'kiln/stories/seed'
import ListStage from './list-stage.gts'

/** FR-24: the list at 390 CSS px. Each pull request takes three lines. */
export const story = {
  name: 'Kiln/StackList/Phone/Cards',
  setup: withList(),
  parameters: { viewport: 'phone' },
}

export const template = <template><ListStage @view='cards' /></template>
