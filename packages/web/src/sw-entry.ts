// The entry of sw.js. The build (app/vite-pwa.mjs) bundles it with esbuild, and puts the list
// of the shell files and its version in place of the two names.
import { installServiceWorker, type WorkerScope } from './service-worker.ts'

declare const __KILN_SHELL__: string[]
declare const __KILN_VERSION__: string

installServiceWorker(self as unknown as WorkerScope, {
  version: __KILN_VERSION__,
  shell: __KILN_SHELL__,
})
