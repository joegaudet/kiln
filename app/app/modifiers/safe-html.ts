import { modifier } from 'ember-modifier'
import { safeHtml } from '@kiln/pr'

/**
 * Shows the HTML of GitHub (a description, a review or a comment) after the filter of
 * `safeHtml`: only the elements of its allowlist, links to http(s) and mailto only, and no
 * script. An element outside the list shows as text.
 */
export const safeHtmlOf = modifier((element: HTMLElement, [html]: [string]) => {
  element.replaceChildren(safeHtml(html, element.ownerDocument))
})
