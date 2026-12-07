// The Dovetail rooms of the tracker: one room `team:<KEY>` for each team (Kiln Tracker PRD,
// "GET /dovetail/ws"). A session joins and writes a room only when its login is a member of
// the team. The checks of each update (validateUpdate) come with WI-11 and WI-12.
import { createDovetailServer, type DovetailServer, type RoomAction } from '@dovetail-ts/server'
import {
  PostgresDocPersistence,
  PostgresNotificationStore,
  PostgresServerBus,
  type PgListener,
  type PgQueryable,
} from '@dovetail-ts/server/postgres'
import type { KilnDatabase } from '@kiln/db'
import { PREFIX } from '@kiln/tracker'
import { findSession, type KilnUser } from './sessions.ts'

const TEAM_ROOM = /^team:(.+)$/

/** The `authenticate` and `authorize` hooks. Each room that is not a team room is refused. */
export function roomHooks(db: KilnDatabase, now: () => number) {
  return {
    authenticate: async (token: string | undefined) =>
      token ? findSession(db, token, now()) : null,
    async authorize(user: KilnUser | null, room: string, _action: RoomAction): Promise<boolean> {
      const team = TEAM_ROOM.exec(room)?.[1]
      if (!user || team === undefined || !PREFIX.test(team)) return false
      const member = await db
        .selectFrom('kiln_team_members')
        .select('team')
        .where('team', '=', team)
        .where('login', '=', user.id)
        .executeTakeFirst()
      return member !== undefined
    },
  }
}

export interface RoomsOptions {
  db: KilnDatabase
  /** The pool of the Dovetail stores and of the bus messages. */
  stores: PgQueryable
  /** The LISTEN of the bus, on a direct connection: Vercel runs more than one instance. */
  listener: PgListener
  now: () => number
}

/** The Dovetail server of the rooms, with the stores and the bus on Postgres (ADR 0028). */
export async function createRooms(options: RoomsOptions): Promise<DovetailServer<KilnUser>> {
  const bus = await PostgresServerBus.open({ db: options.stores, listener: options.listener })
  return createDovetailServer<KilnUser>({
    ...roomHooks(options.db, options.now),
    docs: new PostgresDocPersistence(options.stores),
    notifications: new PostgresNotificationStore(options.stores),
    bus,
  })
}
