import axe from 'axe-core'

/**
 * The axe audit of the page, as `a11yAuditChecked` of the app (app/tests/helpers). It also fails
 * when axe checked no node for color-contrast: then the page had no styles, and a plain audit
 * passes with no contrast check.
 */
export async function a11yAudit(context = '#ember-testing'): Promise<void> {
  const result = await axe.run(context)
  const violations = result.violations.flatMap(rule =>
    rule.nodes.map(node => `${rule.id}: ${node.target.join(' ')}: ${node.failureSummary ?? ''}`),
  )
  if (violations.length > 0) throw new Error(`axe violations:\n${violations.join('\n')}`)
  const contrast = result.passes.find(rule => rule.id === 'color-contrast')?.nodes.length ?? 0
  if (contrast === 0) throw new Error('axe checked no node for color-contrast')
}
