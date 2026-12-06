import { describe, expect, it } from 'vitest'
import { findIssue } from '@kiln/stacks'
import {
  KeyProblem,
  MemoryKeyLedger,
  branchName,
  displayKey,
  formatKey,
  parseKey,
  type KeyLedger,
  type KeyResult,
} from '@kiln/tracker'

const value = <T>(result: KeyResult<T>): T => {
  if (!result.ok) throw new Error(`Refused: ${result.problem.value}`)
  return result.value
}
const problem = <T>(result: KeyResult<T>) => (result.ok ? null : result.problem)

describe('the text of a key (Kiln Tracker FR-37)', () => {
  it('reads a key in any case, with the prefix in capitals', () => {
    expect(parseKey('KLN-14')).toEqual({ prefix: 'KLN', number: 14 })
    expect(parseKey('kln-14')).toEqual({ prefix: 'KLN', number: 14 })
    expect(parseKey(' OPS_2-7 ')).toEqual({ prefix: 'OPS_2', number: 7 })
  })

  it('refuses a text that is not a key', () => {
    for (const text of ['KLN14', 'KLN-0', 'KLN-014', 'KLN-1a', '9LN-1', 'KLN-new', 'owner/repo#12'])
      expect(parseKey(text)).toBeNull()
  })

  it('writes a key, and shows KLN-new for an issue with no key yet (FR-9)', () => {
    expect(formatKey('KLN', 23)).toBe('KLN-23')
    expect(displayKey(null, 'KLN')).toBe('KLN-new')
    expect(displayKey('KLN-23', 'KLN')).toBe('KLN-23')
  })
})

describe('the branch name of an issue (FR-37)', () => {
  it('starts with the key in lower case, then the title', () => {
    expect(branchName('KLN-14', 'Story stick: edits!')).toBe('kln-14-story-stick-edits')
    expect(branchName('KLN-15', 'Café crème for the  team')).toBe('kln-15-cafe-creme-for-the-team')
  })

  it('cuts a long title at a word, under 60 characters', () => {
    const name = branchName(
      'KLN-16',
      'Make the story stick draw one thousand bars in less than one hundred milliseconds',
    )

    expect(name).toBe('kln-16-make-the-story-stick-draw-one-thousand-bars-in-less')
    expect(name!.length).toBeLessThanOrEqual(60)
  })

  it('gives no branch name before the first sync', () => {
    expect(branchName(null, 'Story stick edits')).toBeNull()
  })

  it('gives a name that the links of a pull request read back (FR-15)', () => {
    const head = branchName('KLN-14', 'Story stick edits') as string

    expect(
      findIssue({ repo: 'joegaudet/kiln', head, title: '', body: '' }, new Set(['KLN']))?.id,
    ).toBe('KLN-14')
  })
})

/** The rules of each key ledger. The ledger of the server on Postgres runs them too (WI-12). */
function describeLedger(name: string, make: () => KeyLedger) {
  const T0 = Date.UTC(2026, 11, 6)
  /** A ledger with the team KLN, and the issues a, b and c with KLN-1, KLN-2 and KLN-3. */
  async function kiln() {
    const ledger = make()
    expect(await ledger.createTeam('team-kln', 'KLN')).toEqual({ ok: true, value: 'KLN' })
    value(
      await ledger.assign('team-kln', [
        { id: 'a', createdAt: T0 },
        { id: 'b', createdAt: T0 + 1 },
        { id: 'c', createdAt: T0 + 2 },
      ]),
    )
    return ledger
  }

  describe(`${name}: the server gives the numbers (DEC-11)`, () => {
    it('gives the next numbers in order of the time each issue was made, then of its ID', async () => {
      const ledger = make()
      value(await ledger.createTeam('team-kln', 'KLN'))
      const assigned = value(
        await ledger.assign('team-kln', [
          { id: 'late', createdAt: T0 + 5 },
          { id: 'z-offline', createdAt: T0 },
          { id: 'a-offline', createdAt: T0 },
        ]),
      )

      expect(assigned).toEqual([
        { issue: 'a-offline', key: 'KLN-1', fresh: true },
        { issue: 'z-offline', key: 'KLN-2', fresh: true },
        { issue: 'late', key: 'KLN-3', fresh: true },
      ])
    })

    it('gives two issues that two offline clients made at the same time two numbers', async () => {
      const ledger = make()
      value(await ledger.createTeam('team-kln', 'KLN'))
      const first = value(await ledger.assign('team-kln', [{ id: 'from-ann', createdAt: T0 }]))
      const second = value(await ledger.assign('team-kln', [{ id: 'from-bob', createdAt: T0 }]))

      expect([first[0]?.key, second[0]?.key]).toEqual(['KLN-1', 'KLN-2'])
    })

    it('gives an issue its key once, when the same update comes again', async () => {
      const ledger = await kiln()

      expect(value(await ledger.assign('team-kln', [{ id: 'b', createdAt: T0 + 1 }]))).toEqual([
        { issue: 'b', key: 'KLN-2', fresh: false },
      ])
      expect(value(await ledger.assign('team-kln', [{ id: 'd', createdAt: T0 + 3 }]))[0]?.key).toBe(
        'KLN-4',
      )
    })

    it('refuses a team that does not exist', async () => {
      const ledger = make()

      expect(problem(await ledger.assign('team-x', [{ id: 'a', createdAt: T0 }]))).toBe(
        KeyProblem.UnknownTeam,
      )
    })
  })

  describe(`${name}: a team key`, () => {
    it('refuses a key with the wrong form, a key in use, and a second key for a team', async () => {
      const ledger = await kiln()

      expect(problem(await ledger.createTeam('team-x', 'kln'))).toBe(KeyProblem.BadPrefix)
      expect(problem(await ledger.createTeam('team-x', '9X'))).toBe(KeyProblem.BadPrefix)
      expect(problem(await ledger.createTeam('team-x', 'KLN'))).toBe(KeyProblem.PrefixInUse)
      expect(problem(await ledger.createTeam('team-kln', 'NEW'))).toBe(KeyProblem.TeamExists)
    })
  })

  describe(`${name}: a number is never used again`, () => {
    it('keeps the number of an issue that moved to another team', async () => {
      const ledger = await kiln()
      value(await ledger.createTeam('team-ops', 'OPS'))
      value(await ledger.move('b', 'team-ops'))

      expect(value(await ledger.assign('team-kln', [{ id: 'd', createdAt: T0 + 9 }]))[0]?.key).toBe(
        'KLN-4',
      )
      expect((await ledger.resolve('KLN-2'))?.issue).toBe('b')
    })

    it('finds no issue for a number that the team never gave', async () => {
      const ledger = await kiln()

      expect(await ledger.resolve('KLN-99')).toBeNull()
      expect(await ledger.resolve('ABC-1')).toBeNull()
      expect(await ledger.resolve('not a key')).toBeNull()
    })
  })

  describe(`${name}: an issue moves to another team (DEC-15)`, () => {
    it('gets a new key in the new team, and its old key stays an alias', async () => {
      const ledger = await kiln()
      value(await ledger.createTeam('team-ops', 'OPS'))

      expect(await ledger.move('b', 'team-ops')).toEqual({ ok: true, value: 'OPS-1' })
      expect(await ledger.keyOf('b')).toBe('OPS-1')
      expect(await ledger.resolve('kln-2')).toEqual({ issue: 'b', key: 'OPS-1', alias: true })
      expect(await ledger.resolve('OPS-1')).toEqual({ issue: 'b', key: 'OPS-1', alias: false })
      expect(await ledger.aliasesOf('b')).toEqual(['KLN-2'])
    })

    it('gets its old key again when it moves back', async () => {
      const ledger = await kiln()
      value(await ledger.createTeam('team-ops', 'OPS'))
      value(await ledger.move('b', 'team-ops'))

      expect(await ledger.move('b', 'team-kln')).toEqual({ ok: true, value: 'KLN-2' })
      expect(await ledger.aliasesOf('b')).toEqual(['OPS-1'])
    })

    it('keeps its key when it moves to its own team', async () => {
      const ledger = await kiln()

      expect(await ledger.move('a', 'team-kln')).toEqual({ ok: true, value: 'KLN-1' })
    })

    it('refuses an issue with no key and a team that does not exist', async () => {
      const ledger = await kiln()

      expect(problem(await ledger.move('not-synced', 'team-kln'))).toBe(KeyProblem.UnknownIssue)
      expect(problem(await ledger.move('a', 'team-x'))).toBe(KeyProblem.UnknownTeam)
    })
  })

  describe(`${name}: a team changes its key`, () => {
    it('changes each key of the team, and the old prefix stays an alias', async () => {
      const ledger = await kiln()

      expect(await ledger.renameTeam('team-kln', 'KIL')).toEqual({ ok: true, value: 'KIL' })
      expect(await ledger.keyOf('a')).toBe('KIL-1')
      expect(await ledger.resolve('KLN-1')).toEqual({ issue: 'a', key: 'KIL-1', alias: true })
      expect(await ledger.aliasesOf('a')).toEqual(['KLN-1'])
      expect(await ledger.prefixes()).toEqual(['KIL', 'KLN'])
    })

    it('keeps the old prefix for this team only, and lets the team take it back', async () => {
      const ledger = await kiln()
      value(await ledger.renameTeam('team-kln', 'KIL'))

      expect(problem(await ledger.createTeam('team-x', 'KLN'))).toBe(KeyProblem.PrefixInUse)
      expect(await ledger.renameTeam('team-kln', 'KLN')).toEqual({ ok: true, value: 'KLN' })
      expect(await ledger.keyOf('a')).toBe('KLN-1')
      expect(await ledger.resolve('KIL-1')).toEqual({ issue: 'a', key: 'KLN-1', alias: true })
    })

    it('finds a moved issue by the old prefix of its first team', async () => {
      const ledger = await kiln()
      value(await ledger.createTeam('team-ops', 'OPS'))
      value(await ledger.move('c', 'team-ops'))
      value(await ledger.renameTeam('team-kln', 'KIL'))

      expect(await ledger.resolve('KLN-3')).toEqual({ issue: 'c', key: 'OPS-1', alias: true })
      expect(await ledger.aliasesOf('c')).toEqual(['KIL-3', 'KLN-3'])
    })
  })

  describe(`${name}: the old keys of an import (FR-27)`, () => {
    it('finds an imported issue by its key in Linear, Jira or GitHub', async () => {
      const ledger = await kiln()
      value(await ledger.addAlias('ENG-12', 'a'))
      value(await ledger.addAlias('joegaudet/kiln#40', 'b'))

      expect(await ledger.resolve('eng-12')).toEqual({ issue: 'a', key: 'KLN-1', alias: true })
      expect(await ledger.resolve('joegaudet/kiln#40')).toEqual({
        issue: 'b',
        key: 'KLN-2',
        alias: true,
      })
      expect(await ledger.aliasesOf('a')).toEqual(['ENG-12'])
    })

    it('refuses an old key of another issue, a key of a Kiln team, and an issue with no key', async () => {
      const ledger = await kiln()
      value(await ledger.addAlias('ENG-12', 'a'))

      expect(await ledger.addAlias('ENG-12', 'a')).toEqual({ ok: true, value: 'ENG-12' })
      expect(problem(await ledger.addAlias('ENG-12', 'b'))).toBe(KeyProblem.AliasTaken)
      expect(problem(await ledger.addAlias('KLN-9', 'b'))).toBe(KeyProblem.AliasTaken)
      expect(problem(await ledger.addAlias('ENG-13', 'not-synced'))).toBe(KeyProblem.UnknownIssue)
    })

    it('keeps the prefix of an imported key from a new team', async () => {
      const ledger = await kiln()
      value(await ledger.addAlias('ENG-12', 'a'))

      expect(problem(await ledger.createTeam('team-eng', 'ENG'))).toBe(KeyProblem.PrefixInUse)
      expect(problem(await ledger.renameTeam('team-kln', 'ENG'))).toBe(KeyProblem.PrefixInUse)
    })
  })

  describe(`${name}: the links of a pull request`, () => {
    it('reads a branch with an old prefix, and opens the issue by its key now', async () => {
      const ledger = await kiln()
      value(await ledger.renameTeam('team-kln', 'KIL'))
      const found = findIssue(
        { repo: 'joegaudet/kiln', head: 'kln-2-story-stick', title: '', body: '' },
        new Set(await ledger.prefixes()),
      )

      expect(found?.id).toBe('KLN-2')
      expect(await ledger.resolve(found!.id)).toEqual({ issue: 'b', key: 'KIL-2', alias: true })
    })
  })
}

describeLedger('MemoryKeyLedger', () => new MemoryKeyLedger())

describe('the problems of a key', () => {
  it('say what to do', () => {
    expect(KeyProblem.UnknownIssue.word).toBe(
      'This issue has no key yet. It gets one at its first sync.',
    )
    expect(KeyProblem.PrefixInUse.word).toBe('Another team uses this key, or used it before.')
  })
})
