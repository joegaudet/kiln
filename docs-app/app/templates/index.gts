import { LinkTo } from '@ember/routing'
import { Button, Card } from '@ember-joinery/ember'

/** The overview: what Kiln is, its two builds, and the links to the PWA, the repo and the docs. */
<template>
  <article class='guide-prose'>
    <p class='guide-eyebrow'>Kiln</p>
    <h1>Review stacks of pull requests</h1>
    <p class='guide-lead'>
      The pull request lists of GitHub show each pull request alone. Kiln shows your open pull
      requests as stacks. Each pull request has its review state, its checks, its restack need and
      its state.
    </p>
    <div class='guide-actions'>
      <Button @as='a' href='https://joegaudet.com/kiln/'>Open the PWA</Button>
      <Button @as='a' @variant='outline' href='https://github.com/joegaudet/kiln'>GitHub</Button>
      <Button @as='a' @variant='outline' href='https://joegaudet.com/kiln/docs/'>Knowledge base</Button>
    </div>

    <h2>One app, two builds</h2>
    <div class='guide-cards'>
      <Card as |c|>
        <c.Header>
          <c.Title><h3>Desktop</h3></c.Title>
          <c.Description>An Electron app.</c.Description>
        </c.Header>
        <c.Content>
          <p>It uses the accounts of the GitHub CLI (<code>gh</code>), or the Kiln GitHub App.</p>
          <p><LinkTo @route='install'>Install the desktop app</LinkTo></p>
        </c.Content>
      </Card>
      <Card as |c|>
        <c.Header>
          <c.Title><h3>Web and phone</h3></c.Title>
          <c.Description>A PWA at joegaudet.com/kiln/.</c.Description>
        </c.Header>
        <c.Content>
          <p>It signs in with the Kiln GitHub App. Install it on the home screen of your phone.</p>
          <p><LinkTo @route='pwa'>Use the PWA</LinkTo></p>
        </c.Content>
      </Card>
    </div>

    <h2>What Kiln shows</h2>
    <ul>
      <li>
        <LinkTo @route='stack-list'>The stack list</LinkTo>: your open pull requests in groups. A
        group is a GitHub stack, a chain of branches, a tree of branches, or one pull request.
      </li>
      <li>
        <LinkTo @route='pr-page'>The pull request page</LinkTo>: the conversation, the commits, the
        checks and the changed files of one pull request, with the other pull requests of its stack.
      </li>
      <li>
        The links of each pull request to its issue and to its plan, from the knowledge base of the
        repo.
      </li>
    </ul>

    <h2>Status</h2>
    <p>
      Kiln is in progress. The plan and each decision are in the
      <a href='https://joegaudet.com/kiln/docs/'>knowledge base</a>. Kiln is part of
      <a href='https://joegaudet.com/ember-workbench/'>Ember Workbench</a>. It uses Joinery,
      Lattice, Switchyard and Harnessed. MIT licence.
    </p>
  </article>
</template>
