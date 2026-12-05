// The network of the phone runs of NFR-5. The perf stories answer from FakeHost, so the browser
// sends no request to GitHub: FakeHost waits the time that the answer takes on this network.

/** The bandwidth in Mbit/s and the round trip in ms. */
export interface NetworkProfile {
  mbps: number
  rttMs: number
}

/** The 4G profile of NFR-5: 9 Mbit/s, with a round trip of 170 ms. */
export const FOUR_G: NetworkProfile = Object.freeze({ mbps: 9, rttMs: 170 })

/** The time of one answer of this many bytes: one round trip, then the bytes at the bandwidth. */
export function transferMs(bytes: number, profile: NetworkProfile): number {
  return profile.rttMs + (bytes * 8) / (profile.mbps * 1000)
}
