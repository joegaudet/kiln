// The deploy of the worker on Vercel. Vercel compiles each .ts file of `api/` and `src/` to a .js
// file one at a time, and it keeps each import path as it is. Node then runs the .js files. So an
// import with `.ts` fails at runtime with ERR_MODULE_NOT_FOUND, but Vitest does not see it.
// This test compiles the files the same way and calls each route in plain Node.
// https://vercel.com/docs/functions/runtimes/node-js#using-typescript-with-node.js
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const worker = join(import.meta.dirname, '..')

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory()
      ? sources(join(dir, entry.name))
      : entry.name.endsWith('.ts')
        ? [join(dir, entry.name)]
        : [],
  )
}

/** Compiles api/ and src/ as Vercel does: file by file, with no change to the import paths. */
function compile(): string {
  const out = mkdtempSync(join(tmpdir(), 'kiln-worker-'))
  writeFileSync(join(out, 'package.json'), JSON.stringify({ type: 'module' }))
  for (const file of [...sources(join(worker, 'api')), ...sources(join(worker, 'src'))]) {
    const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    const target = join(out, relative(worker, file)).replace(/\.ts$/, '.js')
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, outputText)
  }
  return out
}

describe('the worker as Vercel deploys it', () => {
  const out = compile()

  it.each([
    'api/health.js',
    'api/auth/token.js',
    'api/auth/refresh.js',
    'api/railway/environments.js',
  ])('loads %s in Node, with each import', async file => {
    const route = await import(pathToFileURL(join(out, file)).href)
    expect(typeof route.GET).toBe('function')
  })

  it('answers GET /health with JSON', async () => {
    const { GET } = await import(pathToFileURL(join(out, 'api/health.js')).href)
    const res: Response = await GET(new Request('https://kiln-auth.ember-workbench.dev/api/health'))
    // With no settings, the worker names the missing keys.
    expect(await res.json()).toHaveProperty('error')
  })

  it('sends /railway/* to the functions in vercel.json', () => {
    const { rewrites } = JSON.parse(readFileSync(join(worker, 'vercel.json'), 'utf8'))
    expect(rewrites).toContainEqual({
      source: '/railway/:path*',
      destination: '/api/railway/:path*',
    })
  })
})
