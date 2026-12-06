// The demo of the site (/kiln/demo/): the page of the app on the recorded answers of the stories,
// with no sign-in and no network (demo/main.ts). `KILN_DEMO=1 vite build` builds it from
// demo/index.html to dist-demo, as the Jig page builds from jig/index.html. It gets no manifest
// and no service worker, and its paths are relative, so it runs from any folder of the site.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const isDemoBuild = () => Boolean(process.env.KILN_DEMO)

export function kilnDemo({ page = 'demo/index.html', outDir = 'dist-demo' } = {}) {
  // Embroider keeps the files of each build in its own folder, so a demo build and an app build
  // do not share one.
  if (isDemoBuild()) process.env.EMBROIDER_WORKING_DIRECTORY ??= 'node_modules/.embroider-demo'
  let root = process.cwd()
  return {
    name: 'kiln:demo',
    apply: 'build',
    enforce: 'pre',
    config() {
      if (!isDemoBuild()) return undefined
      return { base: './', build: { outDir, emptyOutDir: true } }
    },
    configResolved(config) {
      root = config.root
    },
    load(id) {
      if (!isDemoBuild() || id !== join(root, 'index.html')) return null
      return readFileSync(join(root, page), 'utf8')
    },
  }
}
