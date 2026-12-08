import { module, test } from 'qunit'
import { setupTest } from 'ember-qunit'
import { Flag } from 'kiln/enums'
import { KILN_FLAGS, type default as FlagsService } from 'kiln/services/flags'
import type HostService from 'kiln/services/host'
import { siteDemo } from 'kiln/stories/seed'

// The Benchdog flags of Kiln (Kiln Tracker FR-2). WI-9 comes before WI-6, so no server gives the
// flags yet: the app has each flag off, and the demo of the site turns the story stick on.
module('Unit | the flags of Kiln (Tracker FR-2, WI-9)', function (hooks) {
  setupTest(hooks)

  test('has the flag of the story stick', function (assert) {
    assert.deepEqual(
      Flag.values.map(flag => flag.value),
      ['tracker.story-stick'],
    )
  })

  test('declares each flag to Benchdog as a boolean', function (assert) {
    assert.deepEqual(
      KILN_FLAGS,
      Object.fromEntries(Flag.values.map(flag => [flag.value, { type: 'boolean' }])),
    )
  })

  test('has each flag off in the app', function (assert) {
    const flags = this.owner.lookup('service:flags') as FlagsService

    assert.false(flags.on(Flag.StoryStick))
  })

  test('turns a flag on from a Benchdog payload, and off again', function (assert) {
    const flags = this.owner.lookup('service:flags') as FlagsService

    flags.use({ [Flag.StoryStick.value]: true })
    assert.true(flags.on(Flag.StoryStick))

    flags.use({})
    assert.false(flags.on(Flag.StoryStick))
  })

  test('the demo of the site turns the story stick on', async function (assert) {
    await (this.owner.lookup('service:host') as HostService).startDemo(siteDemo())

    assert.true((this.owner.lookup('service:flags') as FlagsService).on(Flag.StoryStick))
  })
})
