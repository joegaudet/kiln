# Kiln handoff, 2026-12-09

This document collects the open Kiln work of six Claude sessions. A remote session can continue from it.
All work is on GitHub. Nothing is merged, tagged or published.

## How to start in a remote session

1. Clone `joegaudet/kiln`. Check out the branch `docs/joe/kiln-handoff`, which holds this file.
2. Read the section "Rules" below before you change code.
3. Select a workstream from the "Work left" table. Each workstream names its branch and PR.
4. The design sources are in `design/`, next to this file. The live canvas is https://claude.ai/artifact/7guJXk2H1PrwXTr5ASvKrT.

## Rules

- Test first (TDD). Run the gate before you push: `volta run --node 24.11.1 pnpm gate`.
- Never merge, tag or publish. Draft PRs are permitted.
- Never use `git add .` or `--no-verify`. Do not suppress errors.
- Write all prose in ASD-STE100 Simplified Technical English.
- Each demo screen must match its board on the canvas exactly. "Close" is not done.
- Every control of the demo must work. The gate step `controls` clicks each control.
- Ask the owner before you change a guide page or the marketing site.
- A release is one command for the owner (`oss-release`). Fix the script, and do not do the steps by hand.
- Push to `joegaudet/*` with the personal token: `GH_TOKEN=$(gh auth token --user joegaudet)`.

## Source sessions

| Session | Topic | Branch / PR |
|---|---|---|
| `1ec3719c` | Ladders, insights and tracker release; demo parity; three-pane build TP-0 to TP-11 | #52, #53, #54 to #64, #69 |
| `aadc648c` | Three-pane mock-up, tracker design, white label, the build plan | `design/kiln-three-pane/` |
| `3bb8bfb5` | Kiln design to ship (skillsaw and design skills in Kiln) | #71 |
| `132fcc54` | Factories in Kiln (Gas City and any factory) | #70 |
| `08064255` | Cross-lab review in skillsaw; Kiln lab attribution plan | skillsaw #45, `design/kiln-lab-attribution-plan.md` |
| `383b6dfd` | Workbench site standard; Kiln site PR | #45 (on #34) |

## The PR stacks

```
main
├── #29 … #51  tracker stack (WI-4 … WI-26), all draft
│   └── #52  release/joe/kiln-tracker-ladders (the Kiln release)
│       └── #53  demo design parity
│           └── #54 TP-0 → #55 TP-1 → … → #64 TP-10 → #69 TP-11 (WIP)
├── #34 scribe palette → #45 site standard (pagesUrl fix)
├── #70  docs: Factories in Kiln one-pager (draft)
└── #71  docs: Kiln design to ship one-pager and tour
```

Other open Kiln PRs: #26 (FR-20 dark top bar), #37 (canvas pass), #16 (WI-11 Polish tab), #65 to #67.

## Work left

### 1. Release (owner runs it)

- The owner runs `bash ~/dev/ship-ladders-tracker.sh`. The last run stopped at the local npm publish of `@benchdog-ts/stats` and `@benchdog-ts/authz` (0.6.0). The likely cause is a 2FA timeout. Run it again. If it fails again, read the `npm error` lines.
- **Blocker:** skillsaw PR #45 (`feat/joe/cross-lab-review`) has merge conflicts with `main`. The conflicts are in `README.md`, `site/_src/pages/guide/rules.html` and `site/_src/pages/index.html`. The release script merges this PR, so it will stop there. Rebase the branch, run `pnpm site` and the gates, and push.
- The Kiln step of the script bumps Lattice to 1.2.0, then merges #52. #52 does not build in CI on Lattice 1.1.0.
- After the Kiln release: revert the local Lattice overlay in `~/dev/wt-kiln-release-ladders` if it is still applied.

### 2. Three-pane build (TP-11 and the stack)

- **TP-11, PR #69 (WIP):** the gate did not run on it.
  - Take the screenshots of each screen at 1440 px and 2560 px, and compare each one with its board.
  - Make the PR page fill the centre pane at 2560 px.
  - Make sure that each PR of the demo has content, not only PR #231.
  - Make sure that the Graph view uses the board design.
  - Run the gate until it passes, then mark the PR ready for review.
- **D1 was not respected.** The plan said to start the build after the 8 tracker PRs (#29, #32, #35, #36, #38, #39, #40, #41) merge. They are still open drafts, so expect a rebase of #53 to #69.
- **D2:** the three panes replace FR-20. Update or close #26 and #37. Nothing shows that this was done.
- `/team/livery` has no server handler (#61, #62).
- Design gaps on the canvas that the build can not copy:
  - The Story stick has no blocker lines.
  - On Issues, a click on an issue does not change the inspector.
  - On Operate, a change of environment does not change the rows.
  - There is no dark-theme board.
  - The logo upload and "Built on Kiln" on Branding are only drawn.

### 3. Owner decisions (open)

| # | Decision | Source |
|---|---|---|
| 1 | Add a `paper` key to the skillsaw `livery`? #60 uses `--livery-paper`. | three-pane plan §5 |
| 2 | Is "Built on Kiln" on by default, and can a team turn it off? | plan §5, #62 |
| 3 | The sidebar stays 272 px wide from 600 px to 1023 px. Keep it? | #64 |
| 4 | Can a repo of another org set the brand through `.skillsaw/config.json`? | #64 |
| 5 | The Conversation count includes failed checks. Keep it? | #64 |
| 6 | The Inbox search is `involves:@me -author:@me`. Keep it? | #64 |
| 7 | The Tree view has no link chips. Keep it? | #64 |
| 8 | FR-20 note in the skillsaw ladders PRD stays open. | #54 |
| 9 | Add #53 to #69 to the release, or into #52? | session 1ec3719c |
| 10 | "Cycles" nav name. Feature cycles are now a tab of Insights. | session 1ec3719c |
| 11 | Design to ship: the owner picked "Gem facets", but BRAND.md §1 gives each tool one gem. Confirm the set. | #71 |
| 12 | Design to ship: Foreman in the Agent tab changes FR-11. Approve, then write an ADR. | #71 |
| 13 | Design to ship: the Implement button needs a skillsaw implement skill, or the `quality-coder` agent. | #71 |
| 14 | Factories: approve the one-pager before a PRD. | #70 |
| 15 | Cross-lab review: must the other lab check the fixes, or write them? | session 08064255 |

### 4. Guide and site (ask the owner first)

- 16 guide pages are stale after the three-pane work: demo, sign-in, pwa, index, issues, operate, planning, feature-cycles, story-stick, import, team-settings, forecasts, stack-list, pull-requests, pr-page, plan-links. All screenshots are stale.
- White label needs a new guide page.
- **#45** (site standard) changes `pagesUrl` to `https://ember-workbench.dev/kiln/docs/`. Kiln `main` still has `https://kiln.ember-workbench.dev`, which gives a 404. #45 is mergeable and green. It waits for the Kiln release.
- After the release, the owner runs `bash ~/dev/ship-workbench-sites.sh --kiln --only kiln`.
- Known gaps of #45: the Kiln guide has no dark theme, and no copy buttons (it has no `pre` blocks).

### 5. Design to ship (#71)

1. Confirm decision 11. Then make set B the default in `tour.html` and put the gems into the mock-ups (stage cards, Plan stepper).
2. Publish the one-pager and the tour again to their artifacts.
3. After approval, write the PRD with `skillsaw:prd`.
4. Do not commit the 16 breadcrumb rewrites in `~/dev/wt-kiln-skillsaw-workflows`. They have the old `pagesUrl`. Build the pages again after #45 merges.
5. Run `npx @skillsaw/cli tree stale` and publish the stale pages again.
6. Nobody opened the pages in a browser. Check them.

### 6. Factories in Kiln (#70)

1. Open the 7 mock-ups in a browser. Only `design/factory-pane.png` exists.
2. Set the status to In review (line 300 of `index.html` has `data-status="draft"`).
3. Publish the one-pager and send the summary to the owner.
4. Risks: the PWA local-network access and the remote grants are not tested. Spike them first.
5. The plan waits for Kiln #32 (`@kiln/flags`) and the three-pane stack.
6. The same breadcrumb rewrites exist in `~/dev/wt-kiln-factory-plan`. Do not commit them.

### 7. Lab attribution (not started)

- The plan is `design/kiln-lab-attribution-plan.md`, with 8 work items. Its 4 decisions are answered in the file.
- Order: WI-2 and WI-1, then WI-3, WI-4 and WI-5. WI-6 waits for #16.
- WI-1 is in skillsaw and needs skillsaw #45 first.

### 8. Other items

- Benchdog: create the flags. Spike FW-1 on Vercel. Decide the move rules. Build the WI-26 Docker image.
- skillsaw: `design check` fails on pages that `one-pager ui` makes (`design refresh` drops the banner and runtime). File an issue.
- skillsaw branch `feat/joe/flow-icon-colour` holds a WIP commit (04dd0e1) of leftover site colours. Review it or delete it.
- The tools `codex`, `gemini` and `opencode` of cross-lab review are not tested on a real machine.

## Design files in this folder

| Path | What it is |
|---|---|
| `design/kiln-three-pane/plan.md` | The three-pane build plan (TP-0 to TP-8, models, decisions D1 to D3). |
| `design/kiln-three-pane/canvas/*.dc.html` | The canvas boards: Main, Stacks, Sidebar, Issues, Stick, Operate, Branding, AcmeExample, NorthwindExample. Published at https://claude.ai/artifact/7guJXk2H1PrwXTr5ASvKrT. |
| `design/ladders-insights-build/` | The older ladders and insights boards, the design spec and two handoffs. |
| `design/kiln-tracker-plan.md` | The tracker plan. |
| `design/kiln-lab-attribution-plan.md` | The lab attribution plan. |
| `design/factory-pane.png` | The only screenshot of the factories mock-ups. |
| `design/site-standard/kiln-*.jpg` | The Kiln landing page and guide, before and after the site standard. |

## Artifacts

- The summary page of this handoff: https://claude.ai/artifact/6qL9J34CW9whkS2QsZf6cx
- Three-pane canvas: https://claude.ai/artifact/7guJXk2H1PrwXTr5ASvKrT
- Source deck (Lumberyard Viewer Redesign, Option B): https://claude.ai/artifact/2WM3S9kNDMp8Q4d9992VnG
- Design to ship one-pager: https://claude.ai/artifact/XXXDWeFtMBA99d9Pitdhnn
- Design to ship tour: https://claude.ai/artifact/NVdcXYg1PKxowvBCHQN8Uw
- Kiln knowledge base: https://claude.ai/artifact/MrX23DGr8TUYzK9MXrSrMf
- Sites quality plan: https://claude.ai/artifact/KBS3NhGqVxZ2Y9uuTbMn97
- Sites ship sheet: https://claude.ai/artifact/AAPKgxC8GaycX5ULDK8iuP

## Not in any repo

- `~/.claude/skills/polish-loop` and `~/.claude/skills/remediate-comments` have the cross-lab `reviewer` argument. They exist only on the owner's machine.
- The 48 TP-10 screenshots were in a local scratchpad. The gate step `screens` of #69 makes them again.
