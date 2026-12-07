import { module, test } from 'qunit'
import { setupTest } from 'ember-qunit'
import { settled } from '@ember/test-helpers'
import type Owner from '@ember/owner'
import { FakeClock, FakeHost } from '@kiln/host'
import type ClockService from 'kiln/services/clock'
import type FlagsService from 'kiln/services/flags'
import type MetricsService from 'kiln/services/metrics'

// Kiln sends counters and timings for each variation of its flags (Kiln Tracker FR-18, WI-18).
// The guards of Benchdog compare the variation of a rollout with its control.
module('Unit | the metrics of each flag variation (Tracker FR-18, WI-18)', function (hooks) {
  setupTest(hooks)

  async function setup(owner: Owner) {
    const host = new FakeHost()
      .serve('GET', '/flags', 200, {
        generatedAt: '2026-12-07T09:00:00Z',
        flags: {
          'tracker.issues': { value: true, variation: 'on' },
          'tracker.operate': { value: false, variation: 'off' },
        },
      })
      .serve('POST', '/metrics', 204, null)
    const clock = new FakeClock(Date.UTC(2026, 11, 7, 9))
    ;(owner.lookup('service:clock') as ClockService).use(clock)
    await (owner.lookup('service:flags') as FlagsService).loadFrom(host)
    const metrics = owner.lookup('service:metrics') as MetricsService
    metrics.start(host)
    return { host, clock, metrics }
  }

  test('sends the errors and the route timings of each variation every minute', async function (assert) {
    const { host, clock, metrics } = await setup(this.owner)
    metrics.error()
    metrics.error()
    metrics.timing('route.load-ms', 120)
    metrics.timing('route.load-ms', 80)
    clock.tick(60_000)
    await settled()

    assert.deepEqual(host.serverBodies, [
      {
        samples: [
          { flag: 'tracker.issues', variation: 'on', metric: 'client.errors', count: 1, sum: 2 },
          { flag: 'tracker.issues', variation: 'on', metric: 'route.load-ms', count: 2, sum: 200 },
          { flag: 'tracker.operate', variation: 'off', metric: 'client.errors', count: 1, sum: 2 },
          {
            flag: 'tracker.operate',
            variation: 'off',
            metric: 'route.load-ms',
            count: 2,
            sum: 200,
          },
        ],
      },
    ])
  })

  test('starts each minute from zero, and still counts a minute with no error', async function (assert) {
    const { host, clock, metrics } = await setup(this.owner)
    metrics.error()
    clock.tick(60_000)
    clock.tick(60_000)
    await settled()

    const errors = (host.serverBodies as { samples: { sum: number; metric: string }[] }[]).map(
      body => body.samples.filter(s => s.metric === 'client.errors').map(s => s.sum),
    )
    assert.deepEqual(errors, [
      [1, 1],
      [0, 0],
    ])
  })

  test('sends nothing with no Kiln server, or before the flags have variations', async function (assert) {
    const clock = new FakeClock(0)
    ;(this.owner.lookup('service:clock') as ClockService).use(clock)
    const metrics = this.owner.lookup('service:metrics') as MetricsService
    const host = new FakeHost()
    metrics.start(host)
    metrics.error()
    clock.tick(60_000)
    await settled()

    assert.deepEqual(host.serverCalls, [])
  })

  test('stops its timer at the sign-out, and starts none with no Kiln server', async function (assert) {
    const { clock, metrics } = await setup(this.owner)
    assert.strictEqual(clock.pending(), 1)
    metrics.stop()
    assert.strictEqual(clock.pending(), 0)
    metrics.start(new FakeHost())
    assert.strictEqual(clock.pending(), 0)
  })
})
