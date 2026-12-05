import { tracked } from '@glimmer/tracking'
import { waitForPromise } from '@ember/test-waiters'
import { VirtualizerState, type VirtualizerStateOptions } from '@ember-lattice/virtual'
import type { DiffRow } from '@kiln/pr'

/** The estimated height of each kind of row in CSS px, before the virtualizer measures it. */
const ESTIMATE: Record<DiffRow['kind'], number> = {
  file: 44,
  nopatch: 44,
  hunk: 22,
  note: 22,
  line: 22,
  pair: 22,
  thread: 110,
  annotation: 64,
}

const frame = () => new Promise(resolve => requestAnimationFrame(resolve))

/**
 * The virtual scroll of the diff (FR-12), on the virtualizer of Lattice. `LatticeList` has no
 * call that scrolls to an item, and the keys j, k, n and p need one, so the diff uses its
 * `VirtualizerState` and the `virtualScroll` modifier directly, as `LatticeList` does.
 */
export class DiffScroll {
  readonly state: VirtualizerState<HTMLElement>
  /** The rows that the virtualizer has. The diff gives them after each render. */
  rows: DiffRow[] = []
  /**
   * The row that a key or the tree went to. It stays the current row until the user scrolls: so
   * j can go to a last file that is too short to come to the top.
   */
  @tracked selected: number | null = null

  #scrolling = 0
  #offset = 0
  /** True after a scroll of the user, until the virtualizer says that the scroll ended. */
  #moved = false
  /**
   * True after a wheel, a touch, a pointer or a scroll key on the diff. The virtualizer also
   * scrolls by itself, when it measures the rows above the screen: that is not a scroll of the
   * user, and it keeps the place.
   */
  #intent = false
  readonly #onScrollEnd: ((top: number) => void) | undefined

  /** `onScrollEnd` gets the first row on the screen after each scroll of the user. */
  constructor(onScrollEnd?: (top: number) => void) {
    this.#onScrollEnd = onScrollEnd
    this.state = new VirtualizerState(this.#options([]))
  }

  setRows(rows: DiffRow[]): void {
    this.rows = rows
    this.state.setOptions(this.#options(rows))
  }

  /** The index of the first row on the screen. */
  get top(): number {
    const items = this.state.virtualItems
    const offset = this.state.virtualizer.scrollOffset ?? 0
    return items.find(item => item.end > offset + 1)?.index ?? 0
  }

  /** The current row: the one that a key went to, or else the first row on the screen. */
  get current(): number {
    return this.selected ?? this.top
  }

  /** The user starts a scroll: the next moves of the offset are a scroll of the user. */
  userIntent = (): void => {
    this.#intent = true
  }

  /** Shows a row at the top of the diff, or in the middle. A test waits until it is there. */
  scrollTo(index: number, align: 'start' | 'center' = 'start'): void {
    this.selected = index
    this.#scrolling++
    this.#intent = false
    this.state.virtualizer.scrollToIndex(index, { align })
    void waitForPromise(this.#settle().finally(() => this.#scrolling--))
  }

  /** The scroll of the virtualizer measures the rows as it goes: wait until it stays still. */
  async #settle(): Promise<void> {
    let still = 0
    let last = -1
    for (let tries = 0; tries < 60 && still < 3; tries++) {
      await frame()
      const offset = this.state.virtualizer.scrollOffset ?? 0
      still = offset === last ? still + 1 : 0
      last = offset
    }
    this.#offset = this.state.virtualizer.scrollOffset ?? 0
    this.#moved = false
  }

  #options(rows: DiffRow[]): VirtualizerStateOptions<HTMLElement> {
    return {
      count: rows.length,
      estimateSize: index => ESTIMATE[rows[index]?.kind ?? 'line'],
      // A new function for each list of rows, as in LatticeList.
      getItemKey: index => rows[index]?.id ?? index,
      overscan: 12,
      onChange: instance => {
        const offset = instance.scrollOffset ?? 0
        if (offset !== this.#offset) {
          this.#offset = offset
          if (this.#scrolling === 0 && this.#intent) {
            this.#moved = true
            // A scroll of the user ends the row that a key went to.
            if (this.selected !== null) queueMicrotask(this.#release)
          }
        }
        if (!instance.isScrolling && this.#scrolling === 0) {
          this.#intent = false
          if (!this.#moved) return
          this.#moved = false
          queueMicrotask(this.#ended)
        }
      },
    }
  }

  #ended = (): void => {
    if (this.#scrolling === 0) this.#onScrollEnd?.(this.top)
  }

  /** Not in the onChange call: it can come during a render. */
  #release = (): void => {
    if (this.#scrolling === 0) this.selected = null
  }
}
