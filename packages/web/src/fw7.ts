// FW-7 of the plan: the CSS viewport of each screen of the iPhone Duo, and what iOS keeps for a
// home screen app. The probe page (`#/fw7` of the PWA) reads the viewport and its events, and
// writes a marker to IndexedDB and to the cache. A later visit reads the markers again: after a
// restart, and after 7 days. The markers use their own database and cache, not the ones of the
// sign-in.
//
// - The viewport: https://developer.mozilla.org/docs/Web/API/Window/devicePixelRatio and
//   https://developer.mozilla.org/docs/Web/API/VisualViewport
// - The display mode: https://developer.mozilla.org/docs/Web/CSS/@media/display-mode
// - The posture: https://developer.mozilla.org/docs/Web/API/Device_Posture_API
// - The segments: https://developer.mozilla.org/docs/Web/CSS/@media/horizontal-viewport-segments
// - The cache: https://developer.mozilla.org/docs/Web/API/CacheStorage
import type { KeyStore } from './token-store.ts'

/** The database and the cache of the probe. */
export const FW7_STORE = 'kiln-fw7'

/** The parts of `window` that the probe reads. */
export interface ProbeWindow {
  innerWidth: number
  innerHeight: number
  devicePixelRatio: number
  screen: { width: number; height: number; orientation?: { type: string } }
  visualViewport?: { width: number; height: number } | null
  matchMedia(query: string): { matches: boolean }
  navigator: { devicePosture?: { type: string } }
}

export interface Viewport {
  /** The CSS viewport, in CSS px. */
  width: number
  height: number
  dpr: number
  /** The screen, in CSS px, as "width x height". */
  screen: string
  /** The visual viewport: the part that the keyboard and the bars do not cover. */
  visual: string | null
  orientation: string | null
  /** True when the page opens from the home screen. */
  standalone: boolean
  /** `continuous` or `folded`, when the browser has the Device Posture API. */
  posture: string | null
  /** The segments of the viewport, when the browser has the media features. */
  segments: string | null
}

const size = (width: number, height: number) => `${width} x ${height}`

function segmentsOf(win: ProbeWindow): string | null {
  if (win.matchMedia('(horizontal-viewport-segments: 2)').matches) return '2, side by side'
  if (win.matchMedia('(vertical-viewport-segments: 2)').matches) return '2, one above the other'
  if (win.matchMedia('(horizontal-viewport-segments: 1)').matches) return '1'
  return null
}

export function readViewport(win: ProbeWindow): Viewport {
  const visual = win.visualViewport ?? null
  return {
    width: win.innerWidth,
    height: win.innerHeight,
    dpr: win.devicePixelRatio,
    screen: size(win.screen.width, win.screen.height),
    visual: visual === null ? null : size(visual.width, visual.height),
    orientation: win.screen.orientation?.type ?? null,
    standalone: win.matchMedia('(display-mode: standalone)').matches,
    posture: win.navigator.devicePosture?.type ?? null,
    segments: segmentsOf(win),
  }
}

/** The marker in the cache: the time of the write, as text. */
export interface MarkerCache {
  read(): Promise<string | null>
  write(at: string): Promise<void>
}

/** The marker in the cache of the page, at a URL of the probe. */
export function cacheMarker(caches: CacheStorage, url: string): MarkerCache {
  return {
    async read() {
      const cache = await caches.open(FW7_STORE)
      const answer = await cache.match(url)
      return answer === undefined ? null : answer.text()
    },
    async write(at) {
      const cache = await caches.open(FW7_STORE)
      await cache.put(url, new Response(at, { headers: { 'content-type': 'text/plain' } }))
    },
  }
}

export interface Marker {
  /** The time of the write. */
  at: string
  /** The whole days since the write. */
  days: number
}

export interface Markers {
  idb: Marker | null
  cache: Marker | null
}

const DAY = 86_400_000
const MARKER = 'marker'
const VISITS = 'visits'
const MAX_VISITS = 50

/** The whole days from `at` to `now`, or null when `at` is not a time. */
export function daysSince(at: string, now: number): number | null {
  const then = Date.parse(at)
  return Number.isNaN(then) ? null : Math.floor((now - then) / DAY)
}

const markerOf = (at: unknown, now: number): Marker | null => {
  if (typeof at !== 'string') return null
  const days = daysSince(at, now)
  return days === null ? null : { at, days }
}

export async function writeMarkers(
  store: KeyStore,
  cache: MarkerCache,
  now: number,
): Promise<void> {
  const at = new Date(now).toISOString()
  await store.put(MARKER, at)
  await cache.write(at)
}

export async function readMarkers(
  store: KeyStore,
  cache: MarkerCache,
  now: number,
): Promise<Markers> {
  return {
    idb: markerOf(await store.get(MARKER), now),
    cache: markerOf(await cache.read(), now),
  }
}

/** Adds this visit to the visits in IndexedDB, and gives the last 50. */
export async function recordVisit(store: KeyStore, now: number): Promise<string[]> {
  const stored = await store.get(VISITS)
  const visits = Array.isArray(stored) ? stored.filter(v => typeof v === 'string') : []
  const next = [...visits, new Date(now).toISOString()].slice(-MAX_VISITS)
  await store.put(VISITS, next)
  return next
}
