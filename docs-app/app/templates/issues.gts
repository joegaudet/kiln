import { LinkTo } from '@ember/routing'
import GuideStatus from 'docs-app/components/guide-status'

/** Issues and their keys (FR-9, FR-12, FR-37). */
<template>
  <article class='guide-prose'>
    <h1>Issues and keys</h1>
    <GuideStatus @state='In progress'>
      The Kiln server gives the keys and checks each change. The issue screens are not built.
    </GuideStatus>

    <h2>An issue</h2>
    <p>
      An issue has a key, a title, a description, a state, a priority and three estimates. It also
      has an assignee, labels, a parent, a project, a cycle, a due date and the key of a Benchdog
      flag. Each team has its own workflow. Each state of a workflow has a category: triage,
      backlog, todo, started, review, done, in release, live or canceled.
    </p>

    <h2>Issues with no network</h2>
    <p>
      Each team is a document on your device, and Dovetail syncs it. You can make and edit issues
      with no network. When two persons edit one issue at the same time, each field merges on its
      own, and no conflict dialog shows. Each change of state is a new record, with its time and its
      actor: a person, an agent, GitHub or Benchdog.
    </p>

    <h2>Keys</h2>
    <p>
      Each issue has a permanent ID from the moment you make it. The key, for example KLN-23, is the
      name that people use. Only the Kiln server gives keys:
    </p>
    <ol>
      <li>You make an issue with no network. It shows <strong>KLN-new</strong>.</li>
      <li>At the first sync, the ledger of the team gives the next number, for example KLN-23.</li>
      <li>When two persons make issues at the same time, each issue gets its own number.</li>
    </ol>
    <p>The ledger has these rules:</p>
    <ul>
      <li>
        A number is never used again. When an issue moves to another team, its number stays with it.
        When the issue moves back, it gets its old key again.
      </li>
      <li>
        A key prefix starts with a capital letter, then has capital letters, digits or underscores,
        for example KLN or OPS_2.
      </li>
      <li>
        An old key stays an alias. After a move to another team, a change of the team key, or an
        import, the old key still finds the issue.
      </li>
    </ul>

    <h2>What the server refuses</h2>
    <p>
      The Kiln server applies each change to its own copy of the team document first. It refuses the
      change, and sends it to no other person, when the change:
    </p>
    <ul>
      <li>sets or changes a key or an alias,</li>
      <li>changes or deletes a change of state in the history,</li>
      <li>moves an issue out of Triage with no full estimate,</li>
      <li>names another person as its author.</li>
    </ul>

    <h2>The export</h2>
    <p>
      An owner of the server can get all the data of the workspace as JSON from
      <code>GET /api/export</code>. Send the session of the owner in the
      <code>Authorization</code>
      header. The answer has each team, issue, relation and change of state. It also has the
      snapshot of each document, with the comment threads of each issue text.
    </p>

    <h2>Keys in branch names</h2>
    <p>
      Kiln gives each issue a branch name from its key and its title, for example
      <code>kln-14-story-stick-edits</code>. A pull request on that branch links to the issue, as
      the
      <LinkTo @route='plan-links'>links to the plan</LinkTo>
      do now. An issue with no key gets no branch name: it must sync first.
    </p>

    <h2>What is built</h2>
    <p>
      The rules are in
      <code>keys.ts</code>
      of @kiln/tracker. The ledger has two stores with the same tests: one in memory, and one on
      Postgres in @kiln/db. The Kiln server uses the Postgres ledger in the rooms of the teams. Read
      <LinkTo @route='database'>The database</LinkTo>.
    </p>
  </article>
</template>
