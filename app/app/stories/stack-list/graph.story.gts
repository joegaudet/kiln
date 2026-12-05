import { withList } from 'kiln/stories/seed'
import ListStage from './list-stage.gts'
import { View } from 'kiln/enums'

export const story = { name: 'Kiln/StackList/Graph', setup: withList() }

export const template = <template><ListStage @view={{View.Graph}} /></template>
