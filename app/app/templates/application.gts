import AccountSwitch from 'kiln/components/account-switch'

<template>
  <div class='kiln-shell' data-test-kiln-shell>
    <header class='kiln-bar'>
      <span class='kiln-brand' data-test-kiln-brand>Kiln</span>
      <AccountSwitch />
    </header>
    <main class='kiln-main' id='main'>
      {{outlet}}
    </main>
  </div>
</template>
