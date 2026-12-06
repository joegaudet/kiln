import { LinkTo } from '@ember/routing'
import WorkbenchFooter from 'docs-app/components/workbench-footer'
import { PAGES } from 'docs-app/pages'

const LOGO = `${import.meta.env.BASE_URL}logo.svg`

/** The frame of the guide: the header, the contents, the page and the Workbench footer. */
<template>
  <div class='guide'>
    <header class='guide-header'>
      <a class='guide-brand' href='https://joegaudet.com/kiln/guide/'>
        <img src={{LOGO}} alt='' width='26' height='26' />
        <strong>Kiln</strong>
        <span class='guide-tag'>Guide</span>
      </a>
      <nav aria-label='Site' class='guide-site'>
        <a href='https://joegaudet.com/kiln/'>PWA</a>
        <a href='https://joegaudet.com/kiln/docs/'>Docs</a>
        <a href='https://github.com/joegaudet/kiln'>GitHub</a>
      </nav>
    </header>

    <div class='guide-layout'>
      <nav aria-label='Guide' class='guide-nav' data-test-kiln-guide-nav>
        <ul>
          {{#each PAGES as |page|}}
            <li><LinkTo @route={{page.route}}>{{page.name}}</LinkTo></li>
          {{/each}}
        </ul>
      </nav>
      <main class='guide-main' data-test-kiln-guide-page>
        {{outlet}}
      </main>
    </div>

    <WorkbenchFooter />
  </div>
</template>
