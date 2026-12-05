// The build of the main process and the preload script: one CommonJS file each. A preload
// script in the sandbox cannot load a module, so it is one file with no import but electron.
// https://github.com/electron/electron/blob/v45.6.1/docs/tutorial/sandbox.md
import { build } from 'esbuild'

const common = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
  sourcemap: true,
  logLevel: 'warning',
}

await build({ ...common, entryPoints: ['electron/main.ts'], outfile: 'dist/main.cjs' })
await build({ ...common, entryPoints: ['electron/preload.ts'], outfile: 'dist/preload.cjs' })
