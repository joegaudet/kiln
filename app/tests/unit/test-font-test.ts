import { module, test } from 'qunit'

// The layout tests of the phone (FR-24) count the lines of text of a pull request, so they need
// the same font on each computer. The app uses system-ui, and system-ui is a different font on
// each computer: Inter on one Linux, DejaVu Sans on the CI runner, SF Pro on macOS. So
// tests/index.html sets --font-sans to the metrics of Arial: Arial on macOS, and Liberation Sans
// on Linux and on the CI runner.
const PINNED = 'Arial, "Liberation Sans", sans-serif'
const SAMPLE = 'Approved Checks pass Needs restack Ready'

const widthIn = (family: string): number => {
  const context = document.createElement('canvas').getContext('2d')!
  context.font = `16px ${family}`
  return context.measureText(SAMPLE).width
}

module('Unit | the font of the layout tests (FR-24)', function () {
  test('the test page sets --font-sans to a font with the metrics of Arial', function (assert) {
    const font = getComputedStyle(document.documentElement).getPropertyValue('--font-sans')
    assert.strictEqual(font.trim(), PINNED)
  })

  test('the computer has Arial or Liberation Sans, so no other font measures the text', function (assert) {
    const fallback = widthIn('monospace')
    const found = ['Arial', '"Liberation Sans"'].filter(
      family => widthIn(`${family}, monospace`) !== fallback,
    )
    assert.ok(
      found.length > 0,
      'Install Arial or Liberation Sans (fonts-liberation). Each layout test of the phone needs one.',
    )
  })
})
