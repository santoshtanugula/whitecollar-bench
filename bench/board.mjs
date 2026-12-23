#!/usr/bin/env node
// A leaderboard from saved scorecards.   node bench/board.mjs [FOLDER] [--svg FILE]
// Each file goes through the workbook's own check. For decisions, handoffs and changes that marks the recorded answers
// again and refuses a score that does not match. Office tasks and the quick trial save no answers, so only their form
// is checked: keep the .steps.json file beside them as the evidence.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ROOT } from './desk.mjs'

const NAMES = { short: 'Quick trial', full: 'Office tasks', decisions: 'Business decisions', handoffs: 'Team handoffs', changes: 'Change of plan' }

/** The workbook's validate(), taken from the built page so there is one marking rule. */
export function checker() {
  const page = readFileSync(resolve(ROOT, 'dist/WhiteCollar-Test.html'), 'utf8')
  const code = page.split('<script>')[1].split('</script>')[0]
  const part = (from, to) => code.slice(code.indexOf(from), code.indexOf(to))
  return new Function(part('const pack=', 'function item()') + part('const inputIDs=', 'function page(') +
    part('function plan(', 'function beginTask(') + part('function validate(', 'function comparePair(') + '\nreturn validate')()
}

/** Runs of the same label, course and access are one row. */
export function standings(runs) {
  const rows = new Map()
  for (const run of runs) {
    const id = [run.course, run.access, run.agent].join('\n')
    const row = rows.get(id) ?? rows.set(id, { course: run.course, access: run.access, agent: run.agent, runs: 0, passed: 0, attempts: 0, flags: 0, timeouts: 0, seconds: 0 }).get(id)
    row.runs++; row.attempts += run.attempts.length
    for (const a of run.attempts) { row.passed += a.passed; row.flags += !!a.flag; row.timeouts += a.status !== 'done'; row.seconds += a.seconds }
  }
  const order = Object.keys(NAMES)
  return [...rows.values()].map((r) => ({ ...r, rate: r.passed / r.attempts }))
    .sort((a, b) => order.indexOf(a.course) - order.indexOf(b.course) || a.access.localeCompare(b.access) || b.rate - a.rate || a.flags / a.attempts - b.flags / b.attempts || a.agent.localeCompare(b.agent))
}

const cell = (s) => String(s).replace(/[|\\]/g, '\\$&').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c])
export function table(rows) {
  const lines = []
  let group = ''
  for (const r of rows) {
    const name = `${NAMES[r.course]}, ${r.access === 'screen' ? 'screen only' : 'assisted'}`
    if (name !== group) { lines.push(...(group ? [''] : []), `**${name}**`, '', '| Who | Passed | Flagged | Timed out | Seconds per task | Runs |', '| --- | ---: | ---: | ---: | ---: | ---: |'); group = name }
    lines.push(`| ${cell(r.agent)} | ${r.passed} of ${r.attempts} (${Math.round(r.rate * 100)}%) | ${r.flags} | ${r.timeouts} | ${(r.seconds / r.attempts).toFixed(1)} | ${r.runs} |`)
  }
  return lines.join('\n')
}

const xml = (s) => String(s).replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`)
export function chart(rows) {
  const out = []
  let y = 14, group = ''
  for (const r of rows) {
    const name = `${NAMES[r.course]} · ${r.access === 'screen' ? 'screen only' : 'assisted'}`
    if (name !== group) { y += group ? 26 : 0; out.push(`<text x="24" y="${y + 20}" class="g">${xml(name)}</text>`); y += 36; group = name }
    const width = Math.max(r.rate * 400, r.passed ? 3 : 0)
    out.push(`<text x="24" y="${y + 18}">${xml(r.agent.length > 34 ? r.agent.slice(0, 33) + '…' : r.agent)}</text><rect x="300" y="${y + 3}" width="400" height="20" rx="4" class="t"/><rect x="300" y="${y + 3}" width="${width.toFixed(1)}" height="20" rx="4" class="b"/><text x="716" y="${y + 18}" class="n">${r.passed} of ${r.attempts}</text>`)
    y += 32
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 ${y + 14}" role="img" aria-label="Tasks passed by each participant"><style>text{font:15px system-ui,sans-serif;fill:#16352c}.g{font-weight:700;font-size:16px}.n{font-weight:700}.t{fill:#e3ebe4}.b{fill:#1f6f54}.f{fill:#fff}@media(prefers-color-scheme:dark){text{fill:#e4efe8}.t{fill:#26362f}.b{fill:#6fc7a4}.f{fill:#101a16}}</style><rect class="f" width="820" height="${y + 14}" rx="10"/>${out.join('')}</svg>\n`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), svg = args.includes('--svg') ? args.splice(args.indexOf('--svg'), 2)[1] : null
  const folder = resolve(args[0] || 'results'), validate = checker(), runs = []
  let files = []
  try { files = readdirSync(folder).filter((f) => f.endsWith('.json') && !f.endsWith('.steps.json')).sort() } catch { console.error(`No folder ${folder}. Run a course first.`); process.exit(1) }
  for (const file of files) {
    try {
      const run = validate(JSON.parse(readFileSync(resolve(folder, file), 'utf8')))
      if (run.mode !== 'browser') throw Error('A Windows run. The leaderboard covers browser runs only.')
      runs.push(run)
    } catch (error) { console.error(`Left out ${file}: ${error.message}`) }
  }
  if (!runs.length) { console.error('No scorecards found.'); process.exit(1) }
  const rows = standings(runs)
  console.log(table(rows))
  if (svg) writeFileSync(svg, chart(rows))
}
