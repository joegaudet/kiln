import type { PlayContext } from '@jig-ts/harnessed'
import { OperateHarness } from '@kiln/test-support'
import { withOperate } from 'kiln/stories/seed'
import OperateStage from 'kiln/stories/operate/operate-stage'

/** Tracker FR-3: the rollout of driver.playwright halted at 25%. Kiln can start it again at 5%. */
export const story = {
  name: 'Kiln/Operate/A halted rollout',
  setup: withOperate('halted'),
  play: async ({ env, step }: PlayContext) => {
    const page = new OperateHarness(env)
    await step('The chain shows the halt and the steps that it skipped', () =>
      page.steps.should.eql([
        '5% (done)',
        'Halted at 25% (halted)',
        '50% (skipped)',
        '100% (skipped)',
        'Live after 24 h (skipped)',
      ]),
    )
    await step('Kiln can start the rollout again at 5%', () =>
      page.controls.should.eql(['Start again at 5%']),
    )
  },
}

export const template = <template><OperateStage /></template>
