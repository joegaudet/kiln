import { LinkTo } from '@ember/routing'
import GuideStatus from 'docs-app/components/guide-status'
import { MOCKUPS } from 'docs-app/pages'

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
    <p>
      A feature can also use a flag of Waffle or another provider, or no flag. Then the flag events
      come from that source, or from the GitHub deployments. Read
      <LinkTo @route='flag-sources'>Flag sources</LinkTo>.
    </p>

    <h2>The stages</h2>
    <table>
      <thead><tr><th>Stage</th><th>From</th><th>To</th></tr></thead>
      <tbody>
        <tr><td>Build</td><td>The first start of an issue</td><td>The last merge</td></tr>
        <tr><td>Wait</td><td>The last merge</td><td>The first rollout step in production</td></tr>
        <tr><td>Rollout</td><td>The first step</td><td>The last time the flag reached 100%</td></tr>
        <tr><td>Bake</td><td>100%</td><td>Live: 24 hours or more</td></tr>
        <tr><td>Cleanup</td><td>Live</td><td>The flag is deleted</td></tr>
      </tbody>
    </table>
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
    <p>
      Only Benchdog reports halts. When some features use another source, the halt rate counts only
      the features on Benchdog, and Kiln shows how many they are.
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
