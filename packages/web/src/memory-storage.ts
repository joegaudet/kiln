/** The part of `sessionStorage` that the sign-in uses. */
export type SessionPort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** A `sessionStorage` in memory, for tests. */
export class MemoryStorage implements SessionPort {
  readonly #values = new Map<string, string>()

  getItem(key: string): string | null {
    return this.#values.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.#values.set(key, String(value))
  }

  removeItem(key: string): void {
    this.#values.delete(key)
  }

  keys(): string[] {
    return [...this.#values.keys()]
  }
}
