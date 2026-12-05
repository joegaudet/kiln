import { withList } from 'kiln/stories/seed'
import ListStage from './list-stage.gts'

export const story = { name: 'Kiln/StackList/Cards', setup: withList() }

export const template = <template><ListStage @view='cards' /></template>
