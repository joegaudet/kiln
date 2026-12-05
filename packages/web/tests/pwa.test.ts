import { describe, expect, it } from 'vitest'
import { FakeShellContainer, isIos, isStandalone, registerShell } from '@kiln/web'
import { SKIP_WAITING } from '@kiln/web/build'

function setup(options: { controlled?: boolean; waiting?: boolean; base?: string } = {}) {
  const container = new FakeShellContainer(options)
  const events = { updates: 0, reloads: 0 }
  const start = () =>
    registerShell(container, {
      onUpdate: () => void events.updates++,
      reload: () => void events.reloads++,
      ...(options.base === undefined ? {} : { base: options.base }),
    })
  return { container, registration: container.registration, events, start }
}

describe('registerShell: the service worker of the page (FR-4)', () => {
  it('registers /sw.js for the whole site', async () => {
    const { container, start } = setup()

    await start()

    expect(container.registered).toEqual([['/sw.js', { scope: '/' }]])
  })

  it('registers the worker of the base, for the base only (GitHub Pages at /kiln/)', async () => {
    const { container, start } = setup({ base: '/kiln/' })

    await start()

    expect(container.registered).toEqual([['/kiln/sw.js', { scope: '/kiln/' }]])
  })

  it('the first install is not an update, and does not reload the page', async () => {
    const { registration, container, events, start } = setup({ controlled: false })
    await start()

    registration.update()
    container.takeOver()

    expect(events).toEqual({ updates: 0, reloads: 0 })
  })

  it('a version that waits when the page opens is an update', async () => {
    const { events, start } = setup({ waiting: true })

    await start()

    expect(events.updates).toBe(1)
  })

  it('a version that installs while the page is open is an update', async () => {
    const { registration, events, start } = setup()
    await start()

    registration.update()

    expect(events.updates).toBe(1)
  })

  it('apply asks the waiting version to take over, and the page reloads once it does', async () => {
    const { registration, container, events, start } = setup()
    const shell = await start()
    const next = registration.update()

    shell.apply()
    expect(next.messages).toEqual([SKIP_WAITING])
    expect(events.reloads).toBe(0)

    container.takeOver()
    container.takeOver()

    expect(events.reloads).toBe(1)
  })
})

// The user agents of the current browsers, as each one sends it.
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'
const ANDROID =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'

describe('the traits of the browser (FR-4)', () => {
  it('Safari on an iPhone is iOS, so Kiln shows the steps to install', () => {
    expect(isIos({ userAgent: IPHONE, platform: 'iPhone', maxTouchPoints: 5 })).toBe(true)
  })

  it('an iPad says that it is a Mac, and has a touch screen', () => {
    expect(isIos({ userAgent: MAC, platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true)
  })

  it('a Mac and an Android phone are not iOS', () => {
    expect(isIos({ userAgent: MAC, platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false)
    expect(isIos({ userAgent: ANDROID, platform: 'Linux armv81', maxTouchPoints: 5 })).toBe(false)
  })

  it('the app on the home screen is standalone', () => {
    expect(isStandalone({ userAgent: IPHONE, standalone: true }, false)).toBe(true)
    expect(isStandalone({ userAgent: ANDROID }, true)).toBe(true)
    expect(isStandalone({ userAgent: IPHONE, standalone: false }, false)).toBe(false)
  })
})
