import { describe, expect, it } from 'vitest'
import { DESKTOP, PWA, unavailableNote } from '@kiln/host'

describe('the capabilities of each build (FR-1)', () => {
  it('the PWA has no restack, no Claude panel and no MCP endpoint, and shows documents in srcdoc', () => {
    expect(PWA).toEqual({
      build: 'pwa',
      accounts: 'app',
      restack: false,
      claude: false,
      mcp: false,
      documents: 'srcdoc',
      whereItWorks: 'the Kiln desktop app',
    })
  })

  it('the desktop app has each of them, and the gh accounts', () => {
    expect(DESKTOP).toMatchObject({
      build: 'desktop',
      accounts: 'gh',
      restack: true,
      claude: true,
      mcp: true,
      documents: 'kiln-doc',
    })
  })

  it('the place of a feature says where it works, when the host does not have it', () => {
    expect(unavailableNote('claude', PWA)).toBe('The Claude panel works in the Kiln desktop app')
    expect(unavailableNote('restack', PWA)).toBe('Restack works in the Kiln desktop app')
    expect(unavailableNote('claude', DESKTOP)).toBeNull()
  })
})
