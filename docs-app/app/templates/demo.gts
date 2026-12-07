import { LinkTo } from '@ember/routing'
import { Button } from '@ember-joinery/ember'
import { DEMO, DEMO_STICK, MOCKUPS } from 'docs-app/pages'

/** The demo at /kiln/demo/: the app on recorded data, its story stick, and the screens of the tracker plan. */
<template>
  <article class='guide-prose'>
    <h1>Try the demo</h1>
    <p>
      The demo is the Kiln PWA on recorded GitHub data. You need no account, and it does not connect
      to GitHub. Nothing that you do in the demo goes to GitHub.
    </p>
    <div class='guide-actions'>
      <Button @as='a' href={{DEMO}}>Open the demo</Button>
    </div>

    <h2>What the demo shows</h2>
    <p>
      The demo shows stack #12 of the repo joegaudet/ember-lattice: four pull requests at the
      positions 1 to 4.
    </p>
    <ul>
      <li>#224 is approved, and its checks pass.</li>
      <li>#226 is two commits behind its base, so it shows <strong>Needs restack</strong>.</li>
      <li>#229 waits for a review, and a check fails. Open its checks to read the log of the job.</li>
      <li>#231 is a draft, and its checks run.</li>
    </ul>
    <p>
      Each pull request shows its links to the Lattice plan: LAT-41 and LAT-42, the work items WI-7
      and WI-8, and ADR-0003. #231 names no issue, so it shows the gap mark
      <strong>No issue</strong>.
    </p>
    <p>
      Open #226 to see the pull request page: the timeline, two review threads, four commits and the
      diff of its files.
    </p>

    <h2>The story stick</h2>
    <p>
      The demo turns on the flag of the story stick. Select
      <strong>Story stick</strong>
      in the bar. The demo has two plans of Lattice. The template plan has eleven work items with
      three estimates each.
    </p>
    <p>
      The estimates, the teams and the states of the template plan are samples. The plan itself does
      not have them yet.
    </p>
    <div class='guide-actions'>
      <Button @as='a' @variant='outline' href={{DEMO_STICK}}>Open the story stick</Button>
    </div>

    <h2>What the demo does not do</h2>
    <ul>
      <li>The demo has only the recorded data. A part with no recorded answer shows an error.</li>
      <li>The demo is the PWA, so it has no restack. Restack works in the desktop app.</li>
      <li>The clock of the demo stops at 14:02 UTC on 4 December 2026.</li>
    </ul>
    <p>
      To use Kiln with your own pull requests, read
      <LinkTo @route='sign-in'>Sign in</LinkTo>.
    </p>

    <h2>The screens of the tracker</h2>
    <p>
      The story stick is the only screen of the tracker in Kiln. The one-pager of the tracker has
      mock-ups of four screens. They are pictures in HTML, with sample data:
    </p>
    <ul>
      <li><a href='{{MOCKUPS}}issues.html'>The issue list</a>: issues with keys, states and three
        estimates.</li>
      <li><a href='{{MOCKUPS}}story-stick.html'>The story stick</a>: the plan in points, with the
        range of each item.</li>
      <li><a href='{{MOCKUPS}}cycles.html'>Feature cycles</a>: the stages of each feature, and the
        prediction.</li>
      <li><a href='{{MOCKUPS}}operate.html'>Operate</a>: the Benchdog flags of Kiln, and their
        rollouts.</li>
    </ul>
  </article>
</template>
