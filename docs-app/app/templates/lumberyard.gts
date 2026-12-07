import { LinkTo } from '@ember/routing'
import GuideStatus from 'docs-app/components/guide-status'

/**
 * Kiln and Lumberyard: the links of today, and what the Lumberyard plan ("Lumberyard for Many
 * Teams": FR-11, WI-16, DEC-1) and the tracker plan (FR-14) add.
 */
<template>
  <article class='guide-prose'>
    <h1>Kiln and Lumberyard</h1>
    <GuideStatus @state='Planned'>
      Today, a plan link opens the plan on claude.ai or on GitHub Pages.
    </GuideStatus>

    <h2>What Lumberyard is</h2>
    <p>
      Lumberyard is the knowledge base app of Ember Workbench. It shows the skillsaw pages of a
      team: the one-pagers, the PRDs and the ADRs. Each page has comment threads. People see who
      else reads the page, write notes together, and publish a note to git with a pull request.
    </p>
    <p>
      Kiln and Lumberyard are two apps. Lumberyard keeps the plans and their comments. Kiln keeps
      the pull requests, and later the issues. Restack, merge and the review of code stay in Kiln.
    </p>

    <h2>Today: links from links.json</h2>
    <p>
      Kiln reads
      <code>links.json</code>
      of the knowledge base of each repo. Each pull request links to its issue, its work item and
      its ADRs. The link of a page opens its claude.ai artifact, or the page on GitHub Pages. The
      comments of Lumberyard are not on those pages. Read
      <LinkTo @route='plan-links'>Links to the plan</LinkTo>.
    </p>

    <h2>Planned: a link to the comments</h2>
    <p>
      The plan "Lumberyard for Many Teams" gives each app an address with the GitHub organization in
      it, for example:
    </p>
    <ul>
      <li><code>lumberyard.ember-workbench.dev/acme-labs/…</code></li>
      <li><code>kiln.ember-workbench.dev/acme-labs/…</code></li>
    </ul>
    <p>
      A package of the Workbench gives the address of each resource of each app. A reviewer in Kiln
      clicks the plan of a pull request. Lumberyard opens the section of the PRD, with its comments.
      When the desktop app of Lumberyard is installed, the link opens in it.
    </p>

    <h2>Planned: the Linked panel</h2>
    <p>
      In Lumberyard, the Linked panel of a page shows the Kiln pull requests that change the page.
      Each project on the home page links to its stacks in Kiln. Lumberyard asks Kiln for these
      links, with a time limit of 2 seconds. When Kiln does not answer in time, the panel shows
      plain links. When the organization has no install of Kiln, the panel links to the install of
      the Kiln GitHub App.
    </p>

    <h2>From a plan to a release</h2>
    <p>With the two plans, a feature goes through the Workbench tools in this order:</p>
    <ol class='guide-flow'>
      <li>skillsaw writes the one-pager and the PRD into the knowledge base of the repo.</li>
      <li>The team reads and comments on the PRD in Lumberyard.</li>
      <li>
        Kiln imports the work items of the PRD as issues, with their estimates and blockers. Read
        <LinkTo @route='tracker'>The tracker</LinkTo>.
      </li>
      <li>
        A pull request names its issue key. Kiln moves the issue to In review, and links the pull
        request to its section of the PRD in Lumberyard.
      </li>
      <li>The Linked panel of the PRD in Lumberyard shows the pull request.</li>
      <li>
        The merge moves the issue to Done. The Benchdog flag moves it to In release, then to Live.
        Read
        <LinkTo @route='rollouts'>Rollouts and the Live state</LinkTo>.
      </li>
    </ol>

    <h2>Each app has its own GitHub App</h2>
    <p>
      Lumberyard, Kiln and Benchdog stay three apps. Each one has a web build and a desktop build.
      Each one has its own GitHub App, and asks only for its own permissions. An organization can
      install Lumberyard with no Kiln. Then the links to Kiln go to the install of the Kiln GitHub
      App.
    </p>
  </article>
</template>
