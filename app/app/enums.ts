// The closed sets of the app, as real enums (rebuild plan FR-7). The URL and the width of the
// shell give strings and numbers. The app reads them back as members with `valueFor`.
import { Enum } from '@real-enums/core'

/** The three views of the list (FR-6). Each one shows the same groups. Tree is the first. */
export class View extends Enum {
  static Tree = View.of('tree')
  static Cards = View.of('cards')
  static Graph = View.of('graph')
}

/** The tabs of the PR frame in WI-3 of the plan (FR-9). Conversation is the first. */
export class Tab extends Enum {
  static Conversation = Tab.of('conversation')
  static Commits = Tab.of('commits')
  static Checks = Tab.of('checks')
  static Files = Tab.of('files')

  override get label(): string {
    return this === Tab.Files ? 'Files changed' : super.label
  }
}

/** The layout of the list. `Phone`: one column, three lines for each pull request (FR-24). */
export class Layout extends Enum {
  static Phone = Layout.of('phone')
  static Wide = Layout.of('wide')
}

/**
 * The layout of the PR frame. `Phone`: one column (FR-24). `Panes`: two panes, from 600 to 1,023
 * CSS px, as on the inner screen of the iPhone Duo (FR-25). `Desktop`: the rail, the page and the
 * plan panel. FW-7 checks the limits on the device.
 */
export class FrameLayout extends Enum {
  static Phone = FrameLayout.of('phone')
  static Panes = FrameLayout.of('panes')
  static Desktop = FrameLayout.of('desktop')
}

/** The state of a Railway PR environment in the list. */
export class DeployState extends Enum {
  static Building = DeployState.of('building')
  static Live = DeployState.of('live')
  static Failed = DeployState.of('failed')
}

/**
 * The values of `DeploymentStatus` of Railway (railyard packages/core/src/client.ts). A removed or
 * skipped deploy, an unknown value and no deploy show nothing.
 */
const DEPLOY_STATES: Record<string, DeployState> = {
  BUILDING: DeployState.Building,
  DEPLOYING: DeployState.Building,
  INITIALIZING: DeployState.Building,
  QUEUED: DeployState.Building,
  WAITING: DeployState.Building,
  NEEDS_APPROVAL: DeployState.Building,
  SUCCESS: DeployState.Live,
  SLEEPING: DeployState.Live,
  FAILED: DeployState.Failed,
  CRASHED: DeployState.Failed,
}

export function deployStateOf(status: string | null): DeployState | null {
  return (status !== null && Object.hasOwn(DEPLOY_STATES, status) && DEPLOY_STATES[status]) || null
}
