import { describe, expect, it } from 'vitest'
import {
  MemoryKeyStore,
  daysSince,
  readMarkers,
  readViewport,
  recordVisit,
  writeMarkers,
  type MarkerCache,
  type ProbeWindow,
} from '@kiln/web'

const DAY = 86_400_000
const START = Date.parse('2026-12-05T09:00:00Z')

/** A window of the cover screen of the iPhone Duo, as the plan assumes it (FW-7). */
function coverScreen(features: Record<string, boolean> = {}): ProbeWindow {
  return {
    innerWidth: 466,
    innerHeight: 678,
    devicePixelRatio: 3,
    screen: { width: 466, height: 1010, orientation: { type: 'portrait-primary' } },
    visualViewport: { width: 466, height: 640.5 },
    matchMedia: query => ({ matches: features[query] ?? false }),
    navigator: {},
  }
}

function memoryCache(): MarkerCache & { value: string | null } {
  return {
    value: null,
    async read() {
      return this.value
    },
    async write(at: string) {
      this.value = at
    },
  }
}

describe('readViewport (FW-7)', () => {
  it('reads the CSS viewport, the device pixel ratio and the screen', () => {
    expect(readViewport(coverScreen())).toEqual({
      width: 466,
      height: 678,
      dpr: 3,
      screen: '466 x 1010',
      visual: '466 x 640.5',
      orientation: 'portrait-primary',
      standalone: false,
      posture: null,
      segments: null,
    })
  })

  it('reads the display mode, the posture and the segments when the browser has them', () => {
    const win = coverScreen({
      '(display-mode: standalone)': true,
      '(horizontal-viewport-segments: 2)': true,
    })
    win.innerWidth = 626
    win.navigator = { devicePosture: { type: 'folded' } }

    expect(readViewport(win)).toMatchObject({
      standalone: true,
      posture: 'folded',
      segments: '2, side by side',
    })
    expect(readViewport(coverScreen({ '(vertical-viewport-segments: 2)': true })).segments).toBe(
      '2, one above the other',
    )
    expect(readViewport(coverScreen({ '(horizontal-viewport-segments: 1)': true })).segments).toBe(
      '1',
    )
  })

  it('gives no visual viewport and no orientation when the browser has none', () => {
    const win = coverScreen()
    win.visualViewport = null
    win.screen = { width: 466, height: 1010 }

    expect(readViewport(win)).toMatchObject({ visual: null, orientation: null })
  })
})

describe('the markers of FW-7', () => {
  it('has no marker before the first write', async () => {
    await expect(readMarkers(new MemoryKeyStore(), memoryCache(), START)).resolves.toEqual({
      idb: null,
      cache: null,
    })
  })

  it('writes the time to IndexedDB and to the cache, and reads its age in days', async () => {
    const store = new MemoryKeyStore()
    const cache = memoryCache()
    await writeMarkers(store, cache, START)

    await expect(readMarkers(store, cache, START + 7 * DAY + 3_600_000)).resolves.toEqual({
      idb: { at: '2026-12-05T09:00:00.000Z', days: 7 },
      cache: { at: '2026-12-05T09:00:00.000Z', days: 7 },
    })
  })

  it('a marker that one store lost reads as null', async () => {
    const store = new MemoryKeyStore()
    const cache = memoryCache()
    await writeMarkers(store, cache, START)
    cache.value = null

    expect((await readMarkers(store, cache, START)).cache).toBeNull()
  })

  it('records each visit, and keeps the last 50', async () => {
    const store = new MemoryKeyStore()
    for (let i = 0; i < 52; i++) await recordVisit(store, START + i * DAY)

    const visits = await recordVisit(store, START + 52 * DAY)
    expect(visits).toHaveLength(50)
    expect(visits.at(-1)).toBe('2027-01-26T09:00:00.000Z')
    expect(visits[0]).toBe('2026-12-08T09:00:00.000Z')
  })

  it('counts whole days', () => {
    expect(daysSince('2026-12-05T09:00:00.000Z', START + DAY - 1)).toBe(0)
    expect(daysSince('2026-12-05T09:00:00.000Z', START + DAY)).toBe(1)
    expect(daysSince('not a time', START)).toBeNull()
  })
})
