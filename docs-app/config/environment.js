'use strict'

module.exports = function (environment) {
  const ENV = {
    modulePrefix: 'docs-app',
    environment,
    // The guide is served from ember-workbench.dev/kiln/guide/ (vite.config.mjs has the same base).
    rootURL: environment === 'production' ? '/kiln/guide/' : '/',
    // Hash URLs, as the PWA: GitHub Pages has no fallback to index.html, and a 404.html at
    // /kiln/ would also answer each unknown path of the PWA.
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
