import { module, test } from 'qunit'
import { linkHeadings } from 'docs-app/heading-anchors'

const page = () => {
  const main = document.createElement('main')
  main.innerHTML = `
    <h1>The tracker</h1>
    <h2>What is built</h2>
    <h3>The schedule</h3>
    <h2>What is built</h2>`
  return main
}

const links = (main: HTMLElement) =>
  [...main.querySelectorAll<HTMLAnchorElement>('a.heading-anchor')].map(a => ({
    id: a.parentElement?.id,
    href: a.getAttribute('href'),
    label: a.getAttribute('aria-label'),
  }))

module('Unit | heading anchors', function () {
  test('each h2 and h3 gets an id and a link to itself, with the ids of the search', function (assert) {
    const main = page()
    linkHeadings(main, '/tracker')
    assert.deepEqual(links(main), [
      {
        id: 'what-is-built',
        href: '#/tracker#what-is-built',
        label: 'Link to the section "What is built"',
      },
      {
        id: 'the-schedule',
        href: '#/tracker#the-schedule',
        label: 'Link to the section "The schedule"',
      },
      {
        id: 'what-is-built-1',
        href: '#/tracker#what-is-built-1',
        label: 'Link to the section "What is built"',
      },
    ])
  })

  test('the link adds no text to the heading, and a second pass adds no second link', function (assert) {
    const main = page()
    linkHeadings(main, '/tracker')
    linkHeadings(main, '/tracker')
    assert.strictEqual(main.querySelectorAll('a.heading-anchor').length, 3)
    assert.strictEqual(main.querySelector('h2')?.textContent, 'What is built')
  })
})
