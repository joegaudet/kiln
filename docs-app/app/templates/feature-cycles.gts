import GuideStatus from 'docs-app/components/guide-status'
import { MOCKUPS } from 'docs-app/pages'
import { LatticeGrid } from '@ember-lattice/ember'

const STAGES = [
  { stage: 'Build', from: 'The first start of an issue', to: 'The last merge' },
  { stage: 'Wait', from: 'The last merge', to: 'The first rollout step in production' },
  { stage: 'Rollout', from: 'The first step', to: 'The last time the flag reached 100%' },
  { stage: 'Bake', from: '100%', to: 'Live: 24 hours or more' },
  { stage: 'Cleanup', from: 'Live', to: 'The flag is deleted' },
]

/** The cycle of a feature and its prediction (FR-32 to FR-36). */
<template>
  <article class='guide-prose'>
    <h1>Feature cycles and predictions</h1>
    <GuideStatus @state='Planned'>
      The cycle and the prediction are built and tested. The screens are not built.
    </GuideStatus>
    <p>
      A feature is one Benchdog flag, and the issues that have its key. Kiln makes the cycle of the
      feature from the changes of state, the merges and the audit log of Benchdog.
    </p>

    <h2>The stages</h2>
    <div class='guide-grid'>
      <LatticeGrid @data={{STAGES}} @label='The stages of a feature cycle' @rowHeight='auto' as |g|>
        <g.Column @id='stage' @label='Stage' @size={{110}} />
        <g.Column @id='from' @label='From' @size={{200}} @flex={{1}} />
        <g.Column @id='to' @label='To' @size={{200}} @flex={{1}} />
      </LatticeGrid>
    </div>
    <p>
      Each stage is in calendar days. A halt sends the feature back to the rollout, so the bake
      counts from the last time the flag reached 100%.
    </p>

    <h2>Rollout signals</h2>
    <p>
      Kiln reads the exposure of the flag from each audit entry in production. Each rise is a step.
      Kiln counts the halts, the kills, the fixes that merge after the first step, and the time from
      a halt to the next step. A change in staging does not change the cycle.
    </p>

    <h2>The prediction</h2>
    <p>
      Kiln finds the 10 Live features of the team with the signals most like the new feature: its
      points, the spread of its estimates, its issues, its teams, its guards, its approval and its
      halts. Each of 2,000 runs takes one of the 10 features, and draws each stage from it. For
      example: "Live in 1.5 to 3 weeks, most likely 2". A team needs 10 Live features. With fewer,
      Kiln shows the forecast.
    </p>
    <p>
      Each new event changes the prediction. A stage in progress draws only from the features that
      took longer than the time so far. When a guard halts a rollout, the prediction moves out.
    </p>

    <h2>Kiln checks its predictions</h2>
    <p>
      Kiln predicts each past feature at its start, from the features before it. It shows the share
      of the features that landed inside their predicted range.
    </p>
    <p>See the <a href='{{MOCKUPS}}cycles.html'>mock-up of the feature cycles</a>.</p>
  </article>
</template>
