import { LinkTo } from '@ember/routing'
import { APP } from 'docs-app/pages'

/** How to open, install and update the PWA. */
<template>
  <article class='guide-prose'>
    <h1>Use the PWA</h1>
    <p>
      The PWA is the web build of Kiln. Use it in a browser on your computer, or on your phone. Open
      <a href={{APP}}>ember-workbench.dev/kiln/app/</a>, then
      <LinkTo @route='sign-in'>sign in</LinkTo>.
    </p>

    <h2>The new address</h2>
    <p>
      Until December 2026, the PWA was at ember-workbench.dev/kiln/. That address is now the page of
      the Kiln site. When you open it, the old service worker of the PWA removes itself. If you
      installed the PWA from the old address, install it again from ember-workbench.dev/kiln/app/.
    </p>

    <h2>Install the PWA</h2>
    <p>Install the PWA to open Kiln from an icon, in its own window.</p>
    <ol>
      <li>Sign in.</li>
      <li>Open the account menu in the bar.</li>
      <li>Select <strong>Install Kiln</strong>.</li>
    </ol>
    <p>On an iPhone, Safari has no install prompt. Do these steps:</p>
    <ol>
      <li>Tap <strong>Share</strong> in the bar of Safari.</li>
      <li>Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li>
      <li>Open Kiln from its icon on the home screen.</li>
    </ol>

    <h2>Get a new version</h2>
    <p>
      When a new version is available, Kiln shows "A new version of Kiln is ready." Click
      <strong>Reload</strong>
      to use it.
    </p>

    <h2>With no network</h2>
    <p>
      The PWA keeps the files of the app on your device. It does not keep your pull requests. With
      no network, Kiln shows "No network". Click
      <strong>Try again</strong>
      when the network is back.
    </p>
  </article>
</template>
