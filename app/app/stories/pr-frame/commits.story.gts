import PrFrameView from 'kiln/components/pr-frame/index'
import { withPr } from 'kiln/stories/seed'

const model = {
  ref: { owner: 'joegaudet', repo: 'ember-lattice', number: 226 },
  tab: 'commits' as const,
}

/** FR-11: the commits of #226, with the line "Since your last review" above the 2 new ones. */
export const story = {
  name: 'Kiln/PrFrame/#226 Commits',
  setup: withPr(model.ref),
}

export const template = <template>
  <div class='kiln-shell kiln-story'><PrFrameView @model={{model}} /></div>
</template>
