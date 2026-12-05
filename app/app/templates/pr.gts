import type { TOC } from '@ember/component/template-only'
import PrFrameView from 'kiln/components/pr-frame/index'
import type { PrModel } from 'kiln/routes/pr'
import type PrController from 'kiln/controllers/pr'

/** One pull request in the PR frame (FR-9). With no account, the route shows the list. */
const PrTemplate: TOC<{ Args: { model: PrModel | null; controller: PrController } }> = <template>
  {{#if @model}}
    <PrFrameView
      @model={{@model}}
      @range={{@controller.range}}
      @file={{@controller.file}}
      @line={{@controller.line}}
    />
  {{/if}}
</template>

export default PrTemplate
