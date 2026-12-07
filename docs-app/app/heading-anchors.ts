import { modifier } from 'ember-modifier'
import { anchors } from 'docs-app/guide-palette'

/**
 * Gives each h2 and h3 of the page an id and a link to itself (BRAND.md section 12). The ids are
 * the ids of the search, so a search hit and a link go to the same place. The guide uses hash
 * URLs, so the link is `#/<route>#<id>`: the router ignores the second `#`. The `#` that the
 * reader sees comes from CSS, so the text of the heading does not change.
 */
export function linkHeadings(element: HTMLElement, route: string): void {
  const anchor = anchors()
  for (const heading of element.querySelectorAll<HTMLElement>('h2, h3')) {
    const text = heading.textContent ?? ''
    const id = anchor(text)
    if (heading.querySelector(':scope > a.heading-anchor')) continue
    heading.id = id
    const link = document.createElement('a')
    link.className = 'heading-anchor'
    link.href = `#${route}#${id}`
    link.setAttribute('aria-label', `Link to the section "${text.trim()}"`)
    heading.append(link)
  }
}

/** `/tracker` and `what-is-built` from the URL `#/tracker#what-is-built`. */
const parts = () => {
  const [, route = '', id = ''] = window.location.hash.split('#')
  return { route: route || '/', id }
}

/**
 * Links the headings of each page that renders in the element. A link, or a URL with a section,
 * scrolls to its heading: the browser does not, because the page renders after the URL changes.
 */
export const headingAnchors = modifier((element: HTMLElement) => {
  let pending = parts().id
  const run = () => {
    linkHeadings(element, parts().route)
    if (pending && document.getElementById(pending)) {
      document.getElementById(pending)?.scrollIntoView()
      pending = ''
    }
  }
  const scroll = (event: Event) => {
    const link = (event.target as Element).closest('a.heading-anchor')
    if (link) pending = link.getAttribute('href')?.split('#')[2] ?? ''
    if (pending) requestAnimationFrame(run)
  }
  // A new link is itself a mutation, but the second pass finds nothing new and stops.
  const observer = new MutationObserver(run)
  observer.observe(element, { childList: true, subtree: true })
  element.addEventListener('click', scroll)
  run()
  return () => {
    observer.disconnect()
    element.removeEventListener('click', scroll)
  }
})
