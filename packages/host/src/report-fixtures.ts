// The recorded report pages of the polish rounds of #144 of joegaudet/harnessed: the page that the
// skillsaw polish-once skill writes with `skillsaw quality report` and commits to the quality
// folder of the knowledge base (`report=repo`). The data is the data of the board PolishReport of
// the design canvas. Kiln shows the page in a sandboxed frame (FR-16): the page is data, not code.

type Level = 'Important' | 'Nit' | 'Good'
type State = 'Fixed' | 'Accepted' | 'Open'

interface ReportRound {
  round: number
  before: number
  after: number
  head: string
  date: string
  counts: [important: number, nit: number, good: number, accepted: number]
  openLine: string
  files: string[][]
  findings: [Level, string, string, string, string, State][]
  commands: [string, string][]
}

const PW = 'packages/playwright/src'

const ROUNDS: ReportRound[] = [
  {
    round: 1,
    before: 68,
    after: 76,
    head: '5c1d2aa',
    date: '2026-12-04',
    counts: [3, 1, 2, 0],
    openLine: '3 findings stay open after this round: they go to round 2.',
    files: [
      [`${PW}/launch.ts`, '41 → 52 better', '16 → 14 better', '62 → 55', '6 → 5', '118 → 121'],
      [`${PW}/driver.ts`, '80 → 83 better', '9 → 9 same', '44 → 41', '3 → 3', '206 → 212'],
      [`${PW}/trace.ts`, 'new · 94 new', 'new · 4 new', 'new · 18', 'new · 2', 'new · 40'],
      [`${PW}/viewport.ts`, '97 → 97 same', '3 → 3 same', '12 → 12', '1 → 1', '31 → 31'],
    ],
    findings: [
      [
        'Important',
        'Code review',
        `${PW}/driver.ts:48`,
        'The driver starts a browser for each test.',
        'The driver starts one browser for each worker.',
        'Fixed',
      ],
      [
        'Important',
        'CQ-CC',
        `${PW}/launch.ts:12`,
        'launch has a complexity of 14. The limit is 10.',
        'None in this round.',
        'Open',
      ],
      [
        'Important',
        'Security',
        `${PW}/trace.ts:21`,
        'The trace path comes from an environment variable with no check.',
        'None in this round.',
        'Open',
      ],
      [
        'Nit',
        'CQ-SIMP',
        `${PW}/viewport.ts:9`,
        'Two helpers build the same viewport.',
        'None in this round.',
        'Open',
      ],
    ],
    commands: [
      ['skillsaw quality measure --json --base main', 'Health 68 to 76. 4 limits broken.'],
      ['pnpm lint && pnpm typecheck', 'Each one passed.'],
      ['pnpm test', '198 passed, 0 failed.'],
      ['pnpm test:e2e --project chromium', '24 passed, 0 failed.'],
    ],
  },
  {
    round: 2,
    before: 76,
    after: 84,
    head: '8e04b71',
    date: '2026-12-05',
    counts: [0, 2, 3, 1],
    openLine: '1 finding stays open after this round: it goes to round 3.',
    files: [
      [`${PW}/launch.ts`, '41 → 86 better', '16 → 6 better', '62 → 28', '6 → 3', '118 → 104'],
      [`${PW}/driver.ts`, '80 → 84 better', '9 → 8 better', '44 → 39', '3 → 3', '206 → 214'],
      [`${PW}/trace.ts`, 'new · 95 new', 'new · 4 new', 'new · 21', 'new · 2', 'new · 46'],
      [`${PW}/viewport.ts`, '97 → 97 same', '3 → 3 same', '12 → 12', '1 → 1', '31 → 31'],
    ],
    findings: [
      [
        'Good',
        'CQ-CC',
        `${PW}/launch.ts:12`,
        'launch had a complexity of 14. The limit is 10.',
        'Each browser has its own launch function. launch is now at 6.',
        'Fixed',
      ],
      [
        'Good',
        'Security',
        `${PW}/trace.ts:21`,
        'The trace path came from an environment variable with no check.',
        'The path must be inside the output folder. A new test failed before the change.',
        'Fixed',
      ],
      [
        'Nit',
        'CQ-SIMP',
        `${PW}/viewport.ts:9`,
        'Two helpers build the same viewport.',
        'The team keeps both: the second sets the device scale.',
        'Accepted',
      ],
      [
        'Nit',
        'CQ-NAME',
        `${PW}/driver.ts:77`,
        'The timeout 30000 has no name.',
        'None in this round.',
        'Open',
      ],
    ],
    commands: [
      ['skillsaw quality measure --json --base main', 'Health 76 to 84. 1 limit broken.'],
      ['pnpm lint && pnpm typecheck', 'Each one passed.'],
      ['pnpm test', '205 passed, 0 failed.'],
      ['pnpm test:e2e --project chromium', '24 passed, 0 failed.'],
    ],
  },
  {
    round: 3,
    before: 84,
    after: 87,
    head: 'a1c9e02',
    date: '2026-12-06',
    counts: [0, 0, 2, 0],
    openLine: 'No finding is open. The ladder of #144 shows None open.',
    files: [
      [`${PW}/launch.ts`, '41 → 86 better', '16 → 6 better', '62 → 28', '6 → 3', '118 → 104'],
      [`${PW}/driver.ts`, '80 → 89 better', '9 → 7 better', '44 → 36', '3 → 2', '206 → 219'],
      [`${PW}/trace.ts`, 'new · 95 new', 'new · 4 new', 'new · 21', 'new · 2', 'new · 46'],
      [`${PW}/viewport.ts`, '97 → 97 same', '3 → 3 same', '12 → 12', '1 → 1', '31 → 31'],
    ],
    findings: [
      [
        'Good',
        'CQ-NAME',
        `${PW}/driver.ts:77`,
        'The timeout 30000 had no name.',
        'It is now DEFAULT_TIMEOUT.',
        'Fixed',
      ],
      [
        'Good',
        'Code review',
        `${PW}/driver.ts:103`,
        'close did not wait for the trace to flush.',
        'close waits for the flush. A new test failed before the change.',
        'Fixed',
      ],
    ],
    commands: [
      ['skillsaw quality measure --json --base main', 'Health 84 to 87. No limit broken.'],
      ['pnpm lint && pnpm typecheck', 'Each one passed.'],
      ['pnpm test', '211 passed, 0 failed.'],
      ['pnpm test:e2e --project chromium', '25 passed, 0 failed.'],
    ],
  },
]

const STYLE = `
body{margin:0;padding:32px 40px;font:14px/1.45 system-ui,sans-serif;color:#1c1917;background:#fff}
h1{margin:0;font-size:26px;font-weight:800}h2{margin:0 0 10px;font-size:18px}
code,.mono{font-family:ui-monospace,monospace;font-size:12px}
.over{font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#57534e}
header{display:grid;gap:14px;padding-bottom:20px;border-bottom:1px solid #eceae6}
dl{margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
dl div{padding:10px 12px;border-radius:8px;background:#faf9f7;border:1px solid #eceae6}
dt{font-size:12px;color:#57534e}dd{margin:2px 0 0;font-weight:600}
section{margin-top:28px}.muted{color:#57534e;font-size:13px}
.box{padding:16px;border-radius:10px;border:1px solid #eceae6}
.big{font-size:40px;font-weight:800}.up{color:#15803d;font-weight:700}
table{width:100%;border-collapse:collapse;font-size:13px}
th{text-align:left;font-size:12px;color:#57534e;padding:8px 10px;border-bottom:1px solid #e7e2da}
td{padding:10px;border-bottom:1px solid #f1efeb;vertical-align:top}
.chip{display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600}
.Important{background:#fef9c3;color:#854d0e}.Nit{background:#f1efeb;color:#57534e}
.Good,.Fixed{background:#ecfdf3;color:#15803d}.Accepted{background:#eef4ff;color:#1d4ed8}
.Open{background:#fef2f2;color:#b91c1c}
ul{margin:0;padding:0;list-style:none;display:grid;gap:8px}
li{padding:10px 12px;border-radius:8px;background:#faf9f7;border:1px solid #eceae6}
footer{margin-top:28px;padding-top:16px;border-top:1px solid #eceae6;font-size:12px;color:#57534e}
`

const esc = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const row = (cells: string[], tag = 'td') =>
  `<tr>${cells.map(cell => `<${tag}>${cell}</${tag}>`).join('')}</tr>`

/** The numbers of the recorded report pages: one for each round of #144. */
export const HARNESSED_REPORT_ROUNDS = ROUNDS.map(round => round.round)

/**
 * The report page of a round of #144 of joegaudet/harnessed, as the board PolishReport shows it:
 * the header, the health, the metrics by file, the findings, the commands and the history.
 */
export function harnessedReportPage(round: number): string {
  const r = ROUNDS.find(item => item.round === round)
  if (r === undefined) throw new Error(`#144 has no round ${round}`)
  const [important, nit, good, accepted] = r.counts
  const history = [{ label: 'Base', value: 68 }].concat(
    ROUNDS.slice(0, r.round).map(item => ({ label: `Round ${item.round}`, value: item.after })),
  )
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    `<title>Code quality: feat/playwright-driver, round ${r.round}</title>`,
    `<style>${STYLE}</style></head><body>`,
    '<header><span class="over">Code quality report</span>',
    '<h1>Code quality: feat/playwright-driver</h1>',
    `<p>Health <b>${r.before} → ${r.after}</b> (UP). ${important} Important, ${nit} Nit, ${good} Good, ${accepted} accepted findings. Measured against <code>main</code> at <code>3f2a91c</code>.</p>`,
    '<dl>',
    `<div><dt>Status</dt><dd class="up">▲ UP · ${r.after}</dd></div>`,
    '<div><dt>Owner</dt><dd>Joe Gaudet</dd></div>',
    '<div><dt>Branch</dt><dd class="mono">feat/playwright-driver</dd></div>',
    `<div><dt>Commit</dt><dd class="mono">${r.head}</dd></div>`,
    `<div><dt>Date</dt><dd>${r.date}</dd></div>`,
    '</dl></header>',
    '<section><h2>Health</h2><div class="box">',
    `<span class="big">${r.after}</span> from ${r.before}, <span class="up">+${r.after - r.before}</span>`,
    `<p><span class="chip Important">${important} Important</span> <span class="chip Nit">${nit} Nit</span> <span class="chip Good">${good} Good</span> <span class="chip Accepted">${accepted} accepted</span></p>`,
    `<p class="muted">${esc(r.openLine)}</p>`,
    `<p class="muted">Kiln reads this health for rung ${r.round} of the ladder of #144, as ${(r.after / 10).toFixed(1)}.</p>`,
    '</div></section>',
    '<section><h2>Metrics by file</h2>',
    '<p class="muted">Each cell shows the value at the base, then the value now. The word after each cell gives the direction: better, worse or same.</p>',
    '<table>',
    row(['File', 'Health', 'CQ-CC (≤ 10)', 'CQ-FLOC (≤ 50)', 'CQ-NEST (≤ 5)', 'Size'], 'th'),
    ...r.files.map(([file = '', ...cells]) => row([`<code>${file}</code>`, ...cells])),
    '</table></section>',
    '<section><h2>Findings</h2><table>',
    row(['Level', 'ID', 'Location', 'Finding', 'Remediation', 'State'], 'th'),
    ...r.findings.map(([level, id, place, finding, fix, state]) =>
      row([
        `<span class="chip ${level}">${level}</span>`,
        `<code>${id}</code>`,
        `<code>${place}</code>`,
        esc(finding),
        esc(fix),
        `<span class="chip ${state}">${state}</span>`,
      ]),
    ),
    '</table></section>',
    '<section><h2>Commands of the review</h2><ul>',
    ...r.commands.map(
      ([command, result]) =>
        `<li><code>${esc(command)}</code><br><span class="muted">${result}</span></li>`,
    ),
    '</ul></section>',
    '<section><h2>History of the branch</h2>',
    '<p class="muted">The health after each run of this report on this branch. This is the polish ladder of #144.</p>',
    `<p>${history.map(point => `${point.label} ${point.value}`).join(' · ')}</p></section>`,
    '<footer>The skillsaw <code>polish-once</code> skill wrote this report with <code>skillsaw quality report</code>. The glossary of the IDs and the thresholds is at the end of the page in the knowledge base.</footer>',
    '</body></html>',
  ].join('\n')
}
