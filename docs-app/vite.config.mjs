import { defineConfig } from 'vite'
import { extensions, classicEmberSupport, ember } from '@embroider/vite'
import { babel } from '@rollup/plugin-babel'

// The guide is served from ember-workbench.dev/kiln/guide/, next to the PWA at /kiln/ (pages.yml). The
// dev server and the test build use /. config/environment.js sets the same rootURL.
// https://vite.dev/config/shared-options.html#base
export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? '/kiln/guide/' : '/',
  plugins: [classicEmberSupport(), ember(), babel({ babelHelpers: 'runtime', extensions })],
}))
