// The Dovetail rooms of the teams: a session joins `team:<KEY>` only when its login is a member
// of the team (Kiln Tracker PRD, "Security and permissions").
import { beforeEach, describe, expect, it } from 'vitest'
import type { KilnDatabase } from '@kiln/db'
import { PostgresServerBus } from '@dovetail-ts/server/postgres'
import { createRooms, roomHooks } from '../src/rooms.ts'
import { createSession } from '../src/sessions.ts'
import { migratedDatabase, T0, USER, testGrants } from './support.ts'

describe('the hooks of the rooms', () => {
  let db: KilnDatabase
  let session: string
  beforeEach(async () => {
    db = (await migratedDatabase()).db
    session = (await createSession(db, { login: USER.login, node_id: USER.node_id }, T0)).session
  }, 30_000)

  const hooks = () => roomHooks(db, () => T0)
  const octocat = { id: 'octocat', nodeId: USER.node_id }

  it('authenticate a session, and refuse an unknown or empty token', async () => {
    expect(await hooks().authenticate(session)).toEqual(octocat)
    expect(await hooks().authenticate('s_unknown')).toBeNull()
    expect(await hooks().authenticate(undefined)).toBeNull()
  })

  it('let a member join and write the room of the team', async () => {
    await db.insertInto('kiln_team_members').values({ team: 'KLN', login: 'octocat' }).execute()
    expect(await hooks().authorize(octocat, 'team:KLN', 'join')).toBe(true)
    expect(await hooks().authorize(octocat, 'team:KLN', 'write')).toBe(true)
  })

  it('refuse a user that is not a member, no user, and a room that is not a team', async () => {
    await db.insertInto('kiln_team_members').values({ team: 'OPS', login: 'octocat' }).execute()
    expect(await hooks().authorize(octocat, 'team:KLN', 'join')).toBe(false)
    expect(await hooks().authorize(null, 'team:OPS', 'join')).toBe(false)
    for (const room of ['team:ops', 'team:', 'OPS', 'team:OPS:x', 'notifications'])
      expect(await hooks().authorize(octocat, room, 'join')).toBe(false)
  })
})

describe('the Dovetail server of the rooms', () => {
  it('runs with the Postgres stores and the Postgres bus', async () => {
    const { db, pglite } = await migratedDatabase()
    const { server } = await createRooms({
      grants: testGrants(),
      db,
      stores: pglite,
      listener: pglite,
      now: () => T0,
      log: () => {},
    })
    expect(server.bus).toBeInstanceOf(PostgresServerBus)
    server.close()
  }, 30_000)
})
