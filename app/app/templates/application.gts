import { AppShell } from '@ember-joinery/ember'
import AccountMenu from 'kiln/components/account-menu'
import AccountSwitch from 'kiln/components/account-switch'
import UpdatePrompt from 'kiln/components/update-prompt'

// The frame of Kiln: the Joinery AppShell, with a skip link to the content. The desktop build
// puts a Joinery TitleBar in the header, with room for the window controls (WI-1, NFR-1).
<template>
  <AppShell class='kiln-shell' data-test-kiln-shell as |shell|>
    <shell.Header class='kiln-bar'>
      <span class='kiln-brand' data-test-kiln-brand>Kiln</span>
      <AccountSwitch />
      <AccountMenu />
    </shell.Header>
    <shell.Main class='kiln-main'>
      <UpdatePrompt />
      {{outlet}}
    </shell.Main>
  </AppShell>
</template>
