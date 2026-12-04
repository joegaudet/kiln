import type Owner from '@ember/owner'
import { FakeClock, FakeHost, listAnswer, restackAnswer, stack12Nodes } from '@kiln/host'
import type { ListNode } from '@kiln/github'
import type ClockService from 'kiln/services/clock'
import type HostService from 'kiln/services/host'

/** 14:02 UTC on the day of the plan. */
export const START = Date.UTC(2026, 11, 4, 14, 2)

/**
 * A desktop FakeHost with one gh account, and the recorded answers of the list: stack #12, with
 * #226 two commits behind its base.
 */
export function fakeHost(nodes: ListNode[] = stack12Nodes(), logins = ['joegaudet']): FakeHost {
  return new FakeHost({ accounts: logins.map(login => ({ login, source: 'gh' as const })) })
    .respond('KilnList', listAnswer(nodes))
    .respond('KilnRestack', restackAnswer({ 'virtual/port-tests': 2 }))
}

/** Starts Kiln on this host and a fake clock, before `visit`. No real timer runs in a test. */
export async function startKiln(
  owner: Owner,
  host: FakeHost = fakeHost(),
  clock: FakeClock = new FakeClock(START),
): Promise<{ host: FakeHost; clock: FakeClock }> {
  ;(owner.lookup('service:clock') as ClockService).use(clock)
  await (owner.lookup('service:host') as HostService).use(host)
  return { host, clock }
}

/** The operations and accounts of the GraphQL calls, for example `KilnList joegaudet`. */
export function callsOf(host: FakeHost): string[] {
  return host.calls.map(call => `${call.operation} ${call.account}`)
}
