import { LinkTo } from '@ember/routing'
import GuideStatus from 'docs-app/components/guide-status'
import { MOCKUPS } from 'docs-app/pages'

/** Benchdog flags, guarded rollouts and the Live state (FR-2, FR-3, FR-18 to FR-20). */
<template>
  <article class='guide-prose'>
    <h1>Rollouts and the Live state</h1>
    <GuideStatus @state='Planned'>
      The engine reads Benchdog. The server and the screens are not built.
    </GuideStatus>
    <p>
      Benchdog is the feature flag tool of Ember Workbench. In the tracker, each feature goes out
      behind a flag, most often a Benchdog flag. The flag tells Kiln when the work is in the hands
      of the users.
    </p>
    <p>
      Benchdog is not the only source. Kiln also reads Waffle and other flag providers read only.
      With no flag provider, it reads your GitHub deployments. Read
      <LinkTo @route='flag-sources'>Flag sources</LinkTo>.
    </p>

    <h2>Done is not the end</h2>
    <p>A merge moves an issue to Done. Two more states follow:</p>
    <ol>
      <li>The first rollout step of the flag moves the issues of the flag to In release.</li>
      <li>
        The flag stays at 100% in production for 24 hours with no halt. Then Benchdog writes
        <code>rollout.completed</code>, and Kiln moves the issues to Live. For another flag
        provider, Kiln adds Live itself after 24 hours at 100%.
      </li>
    </ol>
    <p>A halt adds to the ship time. The history of the team keeps it, for the forecasts.</p>

    <h2>Guarded rollouts</h2>
    <p>
      Kiln sends counters and timings for each variation of a flag to Benchdog. A guard compares the
      variation to the control. A breach halts the rollout. Kiln files one issue in the team OPS for
      each halted rollout and each stale flag.
    </p>

    <h2>The Operate area</h2>
    <p>
      Owners see the flags of Kiln for each environment, the health of each rollout, and the audit
      log. See the
      <a href='{{MOCKUPS}}operate.html'>mock-up of Operate</a>.
    </p>

    <h2>Next</h2>
    <p>
      The audit log of Benchdog also gives the cycle of each feature. Read
      <LinkTo @route='feature-cycles'>Feature cycles and predictions</LinkTo>.
    </p>
  </article>
</template>
