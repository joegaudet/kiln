import { modifier } from 'ember-modifier'
import { waitForPromise } from '@ember/test-waiters'

/** Under this width of the window, in CSS px, Kiln shows the phone layout (FR-24). */
export const PHONE_MAX = 600

/** `phone`: one column, three lines for each pull request. `wide`: the columns of the views. */
export type Layout = 'phone' | 'wide'

export const layoutFor = (width: number): Layout => (width < PHONE_MAX ? 'phone' : 'wide')

/**
 * Reports the width of the Kiln shell around the element, and each change of it. The shell is
 * the width of the window in the app; a story or a test can give it another width. The report
 * waits for the next frame: a new layout in the callback of the observer can change the size of
 * the shell again, and the browser then reports a loop.
 */
export const watchWidth = modifier((element: HTMLElement, [report]: [(width: number) => void]) => {
  const target = element.closest<HTMLElement>('.kiln-shell') ?? element
  let frame = 0
  // The waiter of the frame: a teardown must end it, or a test waits for it for ever.
  let finish: (() => void) | undefined
  const observer = new ResizeObserver(() => {
    if (frame !== 0) return
    void waitForPromise(
      new Promise<void>(done => {
        finish = done
        frame = requestAnimationFrame(() => {
          frame = 0
          finish = undefined
          report(target.clientWidth)
          done()
        })
      }),
    )
  })
  observer.observe(target)
  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
    finish?.()
  }
})
