import type { TOC } from '@ember/component/template-only'
import PlanPage from 'kiln/components/plan-page/index'
import type { PlanModel } from 'kiln/routes/plan'

/** The Plan page of one plan (FR-19). */
const PlanTemplate: TOC<{ Args: { model: PlanModel | null } }> = <template>
  {{#if @model}}
    <PlanPage @repo={{@model.repo}} @planKey={{@model.key}} />
  {{/if}}
</template>

export default PlanTemplate
