import Service from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { DiffView } from '@kiln/pr'

/** The part of `localStorage` that the preferences use. */
export type PreferenceStorage = Pick<Storage, 'getItem' | 'setItem'>

/** A storage in memory: the tests and the stories use one, so no test changes the next one. */
export function memoryStorage(): PreferenceStorage {
  const values = new Map<string, string>()
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
  }
}

const VIEW = 'kiln.diff-view'

/** `localStorage`, or nothing when the page cannot use it. */
function browserStorage(): PreferenceStorage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * The choices of the user that stay for the next pull request and the next start of Kiln: the
 * view of the diff (FR-12). They are not secret, so `localStorage` keeps them. Hide whitespace
 * stays only until Kiln closes.
 */
export default class PreferencesService extends Service {
  #storage: PreferenceStorage | null = browserStorage()

  @tracked diffView: DiffView = this.#read()
  @tracked hideWhitespace = false

  /** A test or a story gives a storage of its own. */
  use(storage: PreferenceStorage): void {
    this.#storage = storage
    this.diffView = this.#read()
    this.hideWhitespace = false
  }

  setDiffView(view: DiffView): void {
    this.diffView = view
    try {
      this.#storage?.setItem(VIEW, view.value)
    } catch {
      // A full or a blocked storage keeps the choice until Kiln closes.
    }
  }

  #read(): DiffView {
    try {
      return DiffView.valueFor(this.#storage?.getItem(VIEW) ?? '') ?? DiffView.Unified
    } catch {
      return DiffView.Unified
    }
  }
}

declare module '@ember/service' {
  interface Registry {
    preferences: PreferencesService
  }
}
