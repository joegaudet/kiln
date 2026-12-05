import type { TOC } from '@ember/component/template-only'
import { Badge, Icon } from '@ember-joinery/ember'
import type { BadgeVariant } from '@ember-joinery/ember'
import { Check, Circle, CircleHelp, LoaderCircle, Minus, RefreshCw, X } from 'lucide'
import type { Member, Signals } from '@kiln/stacks'

export type SignalKind = keyof Signals

/** The icon of each value. The word next to it carries the meaning (NFR-7). */
const ICONS = {
  approved: Check,
  pass: Check,
  ok: Minus,
  open: Check,
  changes: X,
  fail: X,
  conflict: X,
  running: LoaderCircle,
  required: Circle,
  none: Circle,
  draft: Circle,
  needed: RefreshCw,
  unknown: CircleHelp,
} as const

const iconOf = (value: keyof typeof ICONS) => ICONS[value]
const signalOf = (member: Member, kind: SignalKind) => member.signals[kind]
const isState = (kind: SignalKind) => kind === 'state'

/** The state is a chip, as in the mock-up: Draft, Ready or Conflicts. */
const STATE_VARIANTS: Record<string, BadgeVariant> = {
  draft: 'secondary',
  open: 'outline',
  conflict: 'destructive',
}
const variantOf = (value: string) => STATE_VARIANTS[value] ?? 'outline'

/** One signal of a pull request: an icon and a word, for example "Checks fail". */
/**
 * A signal with nothing to do: no review rule, no checks, or a branch that is up to date. The
 * phone layout hides it (FR-24); the wide layout shows each signal in its column.
 */
const isQuiet = (member: Member, kind: SignalKind) => {
  const { value } = signalOf(member, kind)
  return value === 'none' || (kind === 'restack' && value === 'ok')
}

const Signal: TOC<{ Args: { member: Member; kind: SignalKind } }> = <template>
  {{#let (signalOf @member @kind) as |signal|}}
    {{#if (isState @kind)}}
      <Badge
        @variant={{variantOf signal.value}}
        class='kiln-signal'
        data-kind={{@kind}}
        data-value={{signal.value}}
        data-test-kiln-signal
      ><Icon @icon={{iconOf signal.value}} />{{signal.word}}</Badge>
    {{else}}
      <span
        class='kiln-signal'
        data-kind={{@kind}}
        data-value={{signal.value}}
        data-quiet={{if (isQuiet @member @kind) 'true'}}
        data-test-kiln-signal
      ><Icon @icon={{iconOf signal.value}} @size={{14}} />{{signal.word}}</span>
    {{/if}}
  {{/let}}
</template>

export default Signal
