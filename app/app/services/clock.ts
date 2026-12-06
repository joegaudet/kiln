import Service from '@ember/service'
import type { Clock } from '@kiln/stacks'

const BROWSER: Clock = {
  now: () => Date.now(),
  setInterval: (fn, ms) => window.setInterval(fn, ms),
  clearInterval: id => window.clearInterval(id),
}

/** The clock of the timers of Kiln. A test gives a FakeClock, so no real timer runs. */
export default class ClockService extends Service {
  clock: Clock = BROWSER

  use(clock: Clock): void {
    this.clock = clock
  }
}

declare module '@ember/service' {
  interface Registry {
    clock: ClockService
  }
}
