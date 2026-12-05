/** Waits until `find` gives an element, for at most 2 s. */
export async function until(find: () => Element | null | undefined): Promise<Element> {
  for (let tries = 0; tries < 40; tries++) {
    const found = find()
    if (found) return found
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  throw new Error('The story did not show the element')
}
