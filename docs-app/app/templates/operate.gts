import { LinkTo } from '@ember/routing'
import GuideStatus from 'docs-app/components/guide-status'

/** Operate and the flag sources (Kiln Tracker FR-2, FR-3 and WI-6). */
<template>
  <article class='guide-prose'>
    <h1>Operate and the flag sources</h1>
    <GuideStatus @state='In progress'>Operate and the flag sources are built, behind the flag
      tracker.operate. The guard metrics and the issues of Benchdog are not built.</GuideStatus>
    <p>
      Operate shows the feature flags of each environment, the rollout that runs now, the audit log
      of Benchdog and the flag sources. Only owners see it. Another user sees "Owners only" and no
      flag.
    </p>

    <h2>Open Operate</h2>
    <ol>
      <li>Ask an owner of the Kiln server to turn on the flag
        <code>tracker.operate</code>
        for you.</li>
      <li>Click <strong>Operate</strong> in the bar of Kiln.</li>
      <li>Select an environment, for example <code>production</code>.</li>
    </ol>
    <p>
      The table shows each flag, its source, who gets it and its state. A flag that gives each actor
      the same value for 30 days is stale.
    </p>
    <p>
      The card "Issues that Benchdog filed" shows the open issues of the halts and the stale flags,
      the newest first. Read
      <LinkTo @route='rollouts'>Rollouts and the Live state</LinkTo>.
    </p>

    <h2>Control a Benchdog rollout</h2>
    <p>
      A Benchdog rollout goes up the steps 5%, 25%, 50% and 100%. After 24 hours at 100% with no
      halt, the flag is Live. In production, the card "Health of the rollout" has the controls:
    </p>
    <ul>
      <li><strong>Step to 50%</strong> moves the rollout to its next step.</li>
      <li><strong>Halt the rollout</strong> turns the flag off for each actor.</li>
      <li><strong>Start again at 5%</strong>
        starts a halted rollout again. Fix the cause first.</li>
    </ul>
    <p>
      The Kiln server makes each change with the admin API of Benchdog. The reason of the audit
      entry names the owner who clicked.
    </p>

    <h2>The three levels of a flag source</h2>
    <ul>
      <li><strong>Control</strong>: Benchdog. Kiln reads each flag and its audit log, and it can
        step, halt and start a rollout again.</li>
      <li><strong>Read only</strong>: Waffle, LaunchDarkly, Unleash, GrowthBook, Statsig and Vercel
        Flags. Kiln shows each flag and a link to the provider. It cannot change a flag.</li>
      <li><strong>No flag</strong>: the GitHub deployments. Live is the first good production
        deployment after the merge.</li>
    </ul>

    <h2>Connect a flag source</h2>
    <p>
      Set the keys of the source on the Kiln server. The tokens and the database URLs stay on the
      server. The app never gets them.
    </p>
    <ul>
      <li>Benchdog: <code>KILN_BENCHDOG_URL</code> and <code>KILN_BENCHDOG_TOKEN</code>.</li>
      <li>Waffle by SQL:
        <code>KILN_WAFFLE_DATABASE_URL</code>, with a role that can only read
        <code>waffle_flag</code>,
        <code>waffle_switch</code>
        and
        <code>waffle_sample</code>.</li>
      <li>Waffle by the Kiln JSON view:
        <code>KILN_WAFFLE_URL</code>
        and
        <code>KILN_WAFFLE_TOKEN</code>.</li>
      <li>The link to the Django admin: <code>KILN_WAFFLE_ADMIN_URL</code>.</li>
      <li>The owners: <code>KILN_OWNERS</code>, the GitHub logins with commas.</li>
    </ul>
    <p>
      Waffle, LaunchDarkly, Statsig and GrowthBook keep no history that Kiln can read. A cron job of
      the server polls them every 5 minutes, and Postgres keeps the changes. Set
      <code>CRON_SECRET</code>
      on the Vercel project. A cron job every 5 minutes needs the Pro plan of Vercel.
    </p>

    <h2>Next</h2>
    <p>
      Read
      <LinkTo @route='rollouts'>Rollouts and the Live state</LinkTo>.
    </p>
  </article>
</template>
