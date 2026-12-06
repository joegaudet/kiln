/** How to sign in on the desktop and in the PWA, and how to sign out. */
<template>
  <article class='guide-prose'>
    <h1>Sign in</h1>
    <p>Kiln reads your pull requests from GitHub. So you sign in with a GitHub account first.</p>

    <h2>On the desktop</h2>
    <p>Kiln uses the accounts of the GitHub CLI (<code>gh</code>) on your computer.</p>
    <ol>
      <li>Run
        <code>gh auth login</code>
        in a terminal. Kiln shows the command, with a Copy button.</li>
      <li>Click <strong>Check again</strong>. Kiln lists the accounts of <code>gh</code>.</li>
    </ol>
    <p>With more than one account, select the account in the bar. The list is for that account.</p>
    <p>You can also sign in with the Kiln GitHub App:</p>
    <ol>
      <li>Click <strong>Sign in with the Kiln GitHub App</strong>. Kiln shows a code.</li>
      <li>Click <strong>Open GitHub to enter the code</strong>.</li>
      <li>Enter the code on GitHub, and approve the app.</li>
    </ol>
    <p>
      Kiln keeps the tokens of the app in the main process. It seals them with the secret store of
      the system.
    </p>

    <h2>In the PWA</h2>
    <ol>
      <li>Click <strong>Sign in with GitHub</strong>.</li>
      <li>Approve the Kiln GitHub App on GitHub. GitHub asks one time only.</li>
    </ol>
    <p>
      The PWA keeps its tokens sealed on your device. The page connects only to GitHub and to the
      Kiln server.
    </p>

    <h2>Sign out</h2>
    <p>
      When you signed in with the Kiln GitHub App, open the account menu, then select
      <strong>Sign out</strong>. Kiln deletes its tokens on the device. To remove the access of Kiln
      too, revoke the Kiln app on GitHub.
    </p>
  </article>
</template>
