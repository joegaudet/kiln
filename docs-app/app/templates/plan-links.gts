import { LinkTo } from '@ember/routing'

/** How Kiln links each pull request to its issue, its work item and its ADRs (FR-7). */
<template>
  <article class='guide-prose'>
    <h1>Links to the plan</h1>
    <p>
      A plan of the Workbench is a set of skillsaw pages in the knowledge base of the repo: a
      one-pager, a PRD with its work items, and ADRs. Kiln links each pull request to the parts of
      that plan.
    </p>

    <h2>How Kiln finds the issue</h2>
    <p>Kiln finds the issue ID of a pull request by the rules of Linear:</p>
    <ul>
      <li>in the branch name, for example <code>lat-42-port-tests</code>;</li>
      <li>in the title;</li>
      <li>or in the description, after a magic word, for example <code>Fixes LAT-42</code>.</li>
    </ul>

    <h2>How Kiln finds the plan</h2>
    <p>Kiln reads three files of the knowledge base from GitHub, with the list:</p>
    <ul>
      <li>
        <code>docs/links.json</code>: the work items of each issue, with their requirements,
        decisions and ADRs. The command
        <code>skillsaw tree build</code>
        writes it.
      </li>
      <li><code>docs/tree.json</code>: the claude.ai link of each published page.</li>
      <li>
        <code>.skillsaw/config.json</code>: the GitHub Pages address of the knowledge base.
      </li>
    </ul>
    <p>
      A link to a page opens its claude.ai artifact when the page is published. Else it opens the
      page on GitHub Pages.
    </p>

    <h2>The chips</h2>
    <p>
      In
      <LinkTo @route='stack-list'>the stack list</LinkTo>, each pull request has a chip for its
      issue, for each work item and for each ADR. For example, #226 of the demo has the chips
      LAT-42, WI-8 and ADR-0003. A stack also has a plan line, for example "Plan: Lattice plan WI-7,
      WI-8 · Project".
    </p>
    <p>Click a chip to open the links dialog. It shows:</p>
    <ul>
      <li>the issue, and where Kiln found its ID;</li>
      <li>each work item, and its PRD;</li>
      <li>the requirements and the decisions that the work items cover;</li>
      <li>the ADRs, and the project or the epic of the plan.</li>
    </ul>
    <p>
      Click
      <strong>Copy as Markdown</strong>
      to copy the links, for example into the description of the pull request.
    </p>

    <h2>The gap marks</h2>
    <p>A gap mark tells you that a link is missing:</p>
    <ul>
      <li>
        <strong>No issue</strong>: the pull request names no issue. Click
        <strong>Edit on GitHub</strong>, and add the issue ID.
      </li>
      <li><strong>Not in a plan</strong>: no work item of the knowledge base has the issue.</li>
      <li>
        <strong>No knowledge base</strong>: the repo has no
        <code>links.json</code>.
      </li>
    </ul>

    <h2>The plan panel</h2>
    <p>
      <LinkTo @route='pr-page'>The pull request page</LinkTo>
      shows the same links in its plan panel.
    </p>

    <h2>Next</h2>
    <p>
      The links of the Workbench plans will also open in Lumberyard, with their comments. Read
      <LinkTo @route='lumberyard'>Kiln and Lumberyard</LinkTo>.
    </p>
  </article>
</template>
