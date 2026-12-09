import { module, test } from 'qunit'
import { DeployState, deployStateOf, FrameLayout, Layout, Tab, View } from 'kiln/enums'
import { frameLayoutFor, layoutFor } from 'kiln/components/stack-list/layout'

// The closed sets of the app are real enums (rebuild FR-7). A value from the URL or from a
// width becomes a member, and an unknown value gives undefined.
module('Unit | the enums of the app (rebuild FR-7)', function () {
  test('has the three views of the list in order, each with its label (FR-6)', function (assert) {
    assert.deepEqual(
      View.values.map(view => [view.value, view.label]),
      [
        ['tree', 'Tree'],
        ['cards', 'Cards'],
        ['graph', 'Graph'],
      ],
    )
    assert.strictEqual(View.valueFor('cards'), View.Cards)
    assert.strictEqual(View.valueFor('board'), undefined)
  })

  test('has the four tabs of the PR frame in order, each with its label (FR-9)', function (assert) {
    assert.deepEqual(
      Tab.values.map(tab => [tab.value, tab.label]),
      [
        ['conversation', 'Conversation'],
        ['commits', 'Commits'],
        ['checks', 'Checks'],
        ['files', 'Files changed'],
      ],
    )
    assert.strictEqual(Tab.valueFor('files'), Tab.Files)
    assert.strictEqual(Tab.valueFor('documents'), undefined)
  })

  test('gives the layout of the list for a width (FR-24)', function (assert) {
    assert.strictEqual(layoutFor(599), Layout.Phone)
    assert.strictEqual(layoutFor(600), Layout.Wide)
    assert.deepEqual(
      Layout.values.map(layout => layout.value),
      ['phone', 'wide'],
    )
  })

  test('gives the layout of the PR frame for a width (FR-24, FR-25)', function (assert) {
    assert.strictEqual(frameLayoutFor(599), FrameLayout.Phone)
    assert.strictEqual(frameLayoutFor(600), FrameLayout.Panes)
    assert.strictEqual(frameLayoutFor(1023), FrameLayout.Panes)
    assert.strictEqual(frameLayoutFor(1024), FrameLayout.Desktop)
  })

  test('maps each status of a Railway deploy to Building, Live or Failed, or to none', function (assert) {
    // The values of DeploymentStatus in the Railway schema (railyard packages/core/src/client.ts).
    const table = {
      BUILDING: DeployState.Building,
      DEPLOYING: DeployState.Building,
      INITIALIZING: DeployState.Building,
      QUEUED: DeployState.Building,
      WAITING: DeployState.Building,
      NEEDS_APPROVAL: DeployState.Building,
      SUCCESS: DeployState.Live,
      SLEEPING: DeployState.Live,
      FAILED: DeployState.Failed,
      CRASHED: DeployState.Failed,
      REMOVED: null,
      REMOVING: null,
      SKIPPED: null,
    }
    for (const [status, state] of Object.entries(table))
      assert.strictEqual(deployStateOf(status), state, status)
    assert.strictEqual(deployStateOf(null), null)
    assert.strictEqual(deployStateOf('A_NEW_STATUS'), null)
    assert.deepEqual(
      DeployState.values.map(state => state.label),
      ['Building', 'Live', 'Failed'],
    )
  })
})
