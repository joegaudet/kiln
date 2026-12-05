import { defineConfig } from 'vite'
import { extensions, classicEmberSupport, ember } from '@embroider/vite'
import { babel } from '@rollup/plugin-babel'
import { jig } from '@jig-ts/vite'
import { basePath } from '@kiln/web/build'
import { kilnPwa } from './vite-pwa.mjs'

export default defineConfig({
  // The path of the site: `/kiln/` on GitHub Pages (pages.yml sets KILN_BASE), else `/`. The
  // rootURL of config/environment.js uses the same variable.
  // https://vite.dev/config/shared-options.html#base
  base: basePath(process.env.KILN_BASE),
  plugins: [
    // The stories page: `pnpm start` serves it at /jig/, `pnpm build:jig` builds it to dist-jig.
    jig(),
    classicEmberSupport(),
    ember(),
    babel({ babelHelpers: 'runtime', extensions }),
    // The stories build is not the PWA: it gets no manifest and no service worker.
    !process.env.JIG_BUILD && kilnPwa(),
  ],
})
