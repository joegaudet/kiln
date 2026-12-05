import { storyHost, withList } from 'kiln/stories/seed'
import ListStage from './list-stage.gts'

export const story = { name: 'Kiln/StackList/Empty', setup: withList(() => storyHost([])) }

export const template = <template><ListStage /></template>
