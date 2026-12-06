import Application from 'docs-app/app'
import config from 'docs-app/config/environment'
import * as QUnit from 'qunit'
import { setApplication } from '@ember/test-helpers'
import { setup } from 'qunit-dom'
import { configure } from '@harnessed-ts/core'
import { install } from '@harnessed-ts/qunit'
import '@harnessed-ts/should/register'
import { start as qunitStart, setupEmberOnerrorValidation } from 'ember-qunit'

// The harnessed matchers and the `should` assertions, once for all test files, as in the app.
install(QUnit)
configure({ testIdAttribute: 'data-test-*', retryAssertions: true })

// The QUnit UI gives #qunit the role main, and the guide has its own main. Axe refuses two.
QUnit.begin(() => document.getElementById('qunit')?.removeAttribute('role'))

export function start() {
  setApplication(Application.create(config.APP))
  setup(QUnit.assert)
  setupEmberOnerrorValidation()
  qunitStart()
}
