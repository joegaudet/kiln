# Kiln

Kiln is a review app for GitHub pull request stacks. It is part of Ember Workbench.

The pull request lists of GitHub show each pull request alone. Kiln shows your pull requests as
stacks, with the review state, the checks, the restack need and the merge line of each one. Open
a pull request in place, and do each step of the GitHub review page in Kiln: comments,
suggestions, threads and a review. Each document of the change opens in situ, at the head of the
pull request, with its changes marked: the PRD, the ADRs, the one-pager and the polish reports.
When each pull request of a stack is green, Collapse stack lands the whole stack as one squash
commit for each pull request.

Kiln is one Ember app with two builds:

- **Desktop:** an Electron app. It uses the accounts of the GitHub CLI, restacks in your
  checkouts, and runs Claude Code with your own login.
- **Web and phone:** a PWA at https://kiln.ember-workbench.dev. It signs in with the Kiln
  GitHub App.

## Status

Kiln is in planning. There is no code yet.

- The plan: [docs/prd/2026-12-04-kiln-plan/index.html](docs/prd/2026-12-04-kiln-plan/index.html)
- The one-pager, with the mock-ups:
  [docs/one-pagers/2026-12-04-kiln/index.html](docs/one-pagers/2026-12-04-kiln/index.html)
- The knowledge base: [docs/index.html](docs/index.html)

## License

MIT. See [LICENSE](LICENSE).
