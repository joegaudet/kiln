import type { TOC } from '@ember/component/template-only'
import { Badge, Icon } from '@ember-joinery/ember'
import type { BadgeVariant } from '@ember-joinery/ember'
import { Check, Circle, CircleHelp, LoaderCircle, Minus, RefreshCw, X } from 'lucide'
import type { IconNode } from 'lucide'
import {
  ChecksSignal,
  RestackSignal,
  ReviewSignal,
  StateSignal,
  type Member,
  type Signals,
} from '@kiln/stacks'

export type SignalKind = keyof Signals
type SignalValue = Signals[SignalKind]

/** The icon of each value. The word next to it carries the meaning (NFR-7). */
const ICONS = new Map<SignalValue, IconNode>([
  [ReviewSignal.Approved, Check],
  [ReviewSignal.Changes, X],
  [ReviewSignal.Required, Circle],
  [ReviewSignal.None, Circle],
  [ChecksSignal.Pass, Check],
  [ChecksSignal.Fail, X],
  [ChecksSignal.Running, LoaderCircle],
  [ChecksSignal.None, Circle],
  [RestackSignal.Ok, Minus],
  [RestackSignal.Needed, RefreshCw],
  [RestackSignal.Unknown, CircleHelp],
  [StateSignal.Open, Check],
  [StateSignal.Draft, Circle],
  [StateSignal.Conflict, X],
])

const iconOf = (value: SignalValue) => ICONS.get(value) ?? CircleHelp
const signalOf = (member: Member, kind: SignalKind) => member.signals[kind]
const isState = (kind: SignalKind) => kind === 'state'

/** The state is a chip, as in the mock-up: Draft, Ready or Conflicts. */
const STATE_VARIANTS = new Map<SignalValue, BadgeVariant>([
  [StateSignal.Draft, 'secondary'],
  [StateSignal.Open, 'outline'],
  [StateSignal.Conflict, 'destructive'],
])
const variantOf = (value: SignalValue) => STATE_VARIANTS.get(value) ?? 'outline'

/** One signal of a pull request: an icon and a word, for example "Checks fail". */
/**
 * A signal with nothing to do: no review rule, no checks, or a branch that is up to date. The
 * phone layout hides it (FR-24); the wide layout shows each signal in its column.
 */
const isQuiet = (member: Member, kind: SignalKind) => {
  const signal = signalOf(member, kind)
  return signal === ReviewSignal.None || signal === ChecksSignal.None || signal === RestackSignal.Ok
}

const Signal: TOC<{ Args: { member: Member; kind: SignalKind } }> = <template>
  {{#let (signalOf @member @kind) as |signal|}}
    {{#if (isState @kind)}}
      <Badge
        @variant={{variantOf signal}}
        class='kiln-signal'
        data-kind={{@kind}}
        data-value={{signal.value}}
        data-test-kiln-signal
      ><Icon @icon={{iconOf signal}} />{{signal.word}}</Badge>
    {{else}}
      <span
        class='kiln-signal'
        data-kind={{@kind}}
        data-value={{signal.value}}
        data-quiet={{if (isQuiet @member @kind) 'true'}}
        data-test-kiln-signal
      ><Icon @icon={{iconOf signal}} @size={{14}} />{{signal.word}}</span>
    {{/if}}
  {{/let}}
</template>

export default Signal
