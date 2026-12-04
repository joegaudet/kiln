'use strict'

module.exports = function (environment) {
  const ENV = {
    modulePrefix: 'kiln',
    environment,
    rootURL: '/',
    // GitHub Pages has no fallback to index.html, so the PWA uses hash URLs: the sign-in
    // returns to /#/auth/callback (FR-3). The desktop build loads the same files.
    locationType: 'hash',
    EmberENV: {
      EXTEND_PROTOTYPES: false,
      FEATURES: {},
    },
    APP: {},
  }

  if (environment === 'test') {
    ENV.locationType = 'none'
    ENV.APP.LOG_ACTIVE_GENERATION = false
    ENV.APP.LOG_VIEW_LOOKUPS = false
    ENV.APP.rootElement = '#ember-testing'
    ENV.APP.autoboot = false
  }

  return ENV
}
