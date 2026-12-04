import type { TOC } from '@ember/component/template-only'
import { Icon } from '@ember-joinery/ember'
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

/** One signal of a pull request: an icon and a word, for example "Checks fail". */
const Signal: TOC<{ Args: { member: Member; kind: SignalKind } }> = <template>
  {{#let (signalOf @member @kind) as |signal|}}
    <span
      class='kiln-signal'
      data-kind={{@kind}}
      data-value={{signal.value}}
      data-test-kiln-signal
    ><Icon @icon={{iconOf signal.value}} @size={{14}} />{{signal.word}}</span>
  {{/let}}
</template>

export default Signal
