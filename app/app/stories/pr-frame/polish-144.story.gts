import type { PlayContext } from '@jig-ts/harnessed'
import { PrFrameHarness } from '@kiln/test-support'
import PrFrameView from 'kiln/components/pr-frame/index'
import { stack5Host, withPr } from 'kiln/stories/seed'
import { Tab } from 'kiln/enums'

const model = {
  ref: { owner: 'joegaudet', repo: 'harnessed', number: 144 },
  tab: Tab.Polish,
}

/**
 * FR-16 and FR-27, board PullRequest: the Polish tab of #144 of joegaudet/harnessed. Three round
 * cards, newest first; round 3 shows its health, the count of its findings, each finding, "Open
 * the report", "Copy the team link" and the place of the report in the knowledge base.
 */
export const story = {
  name: 'Kiln/PrFrame/#144 Polish',
  setup: withPr(model.ref, () => stack5Host()),
  play: async ({ env, step }: PlayContext) => {
    const tab = new PrFrameHarness(env).polishTab
    await step('The round cards are newest first', () =>
      tab.rounds.should.eql(['Round 3', 'Round 2', 'Round 1']),
    )
    await step('Round 3 goes from 8.4 to 8.7, and fixed its 2 findings', async () => {
      await tab.health.should.equal('8.4 → 8.7 +0.3')
      await tab.tally.should.equal('2 · 0 · 0')
    })
    await step('The report is in the knowledge base', () =>
      tab.reportNote.should.contain('docs/quality/2026-12-06-feat-playwright-driver'),
    )
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><PrFrameView @model={{model}} /></div>
</template>
