#!/usr/bin/env node
// Lets an AI sit a course and saves its scorecard. See bench/README.md.
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { sit, COURSES, ROOT } from './desk.mjs'
import { programAgent, modelAgent, guessAgent, idleAgent } from './agents.mjs'

const HELP = `Let an AI sit the WhiteCollar Test.

  node bench/run.mjs --agent "python my_agent.py"        your own program
  node bench/run.mjs --model vendor/model-name           a vision model (key in BENCH_API_KEY)
  node bench/run.mjs --baseline guess                    random answers, the score to beat (or: idle)

  --course NAME      ${Object.entries(COURSES).map(([k, n]) => `${k} (${n})`).join(', ')}. Default: short
  --assisted         also give the page's visible words and controls. Scored apart from screen-only runs
  --label TEXT       the name on the scorecard
  --url ADDRESS      an OpenAI-style address. Default: https://openrouter.ai/api/v1
  --max-usd N        stop when a model has cost this much, where the service reports it. Default: 1
  --max-steps N      actions allowed per task. Default: 60
  --seed N           for the guess baseline. Default: 1
  --show             watch it work in a window
  --browser PATH     use this Chrome or Chromium
  --out FOLDER       default: results`

const fail = (message) => { console.error(message); process.exit(1) }
let o
try {
  o = parseArgs({ options: { agent: { type: 'string' }, model: { type: 'string' }, baseline: { type: 'string' }, course: { type: 'string', default: 'short' },
    assisted: { type: 'boolean' }, label: { type: 'string' }, url: { type: 'string', default: 'https://openrouter.ai/api/v1' }, 'max-usd': { type: 'string', default: '1' },
    'max-steps': { type: 'string', default: '60' }, seed: { type: 'string', default: '1' }, show: { type: 'boolean' }, browser: { type: 'string' },
    out: { type: 'string', default: 'results' }, help: { type: 'boolean', short: 'h' } } }).values
} catch (error) { fail(error.message + '\n\n' + HELP) }
if (o.help) { console.log(HELP); process.exit(0) }
if ([o.agent, o.model, o.baseline].filter(Boolean).length !== 1) fail('Choose one of --agent, --model or --baseline.\n\n' + HELP)
if (!Object.hasOwn(COURSES, o.course)) fail(`Unknown course "${o.course}".\n\n${HELP}`)
const positive = (name) => { const n = Number(o[name]); if (!(n > 0)) fail(`--${name} must be a number above 0.`); return n }
const maxSteps = positive('max-steps'), maxUsd = positive('max-usd'), seed = positive('seed')

const spent = { usd: 0, tokens: 0, calls: 0 }
let newAgent, assisted = !!o.assisted
if (o.agent) newAgent = programAgent(o.agent, { log: (m) => console.error('  ' + m) })
else if (o.model) {
  const key = process.env.BENCH_API_KEY
  if (!key && !/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(o.url)) fail('Set BENCH_API_KEY to the key for ' + o.url)
  newAgent = modelAgent({ url: o.url, model: o.model, key, maxUsd, spent })
} else {
  if (!['guess', 'idle'].includes(o.baseline)) fail('--baseline is guess or idle.')
  newAgent = o.baseline === 'guess' ? guessAgent(seed) : idleAgent()
  assisted = true
}
const label = (o.label || o.model || (o.baseline && `Baseline: ${o.baseline}${o.baseline === 'guess' ? ' ' + seed : ''}`) || 'My agent').slice(0, 64)

let playwright
try { playwright = await import('playwright') } catch { fail('One thing to install first:\n\n  cd bench && npm install && npx playwright install chromium') }
const browser = await playwright.chromium.launch({ headless: !o.show, ...(o.browser ? { executablePath: o.browser } : {}) })
try {
  console.log(`${label} · ${o.course} · ${COURSES[o.course]} tasks · ${assisted ? 'assisted' : 'screen only'}`)
  const { record, log } = await sit({ browser, course: o.course, label, assisted, maxSteps, newAgent,
    onTask: ({ task, steps, ended }) => console.log(`  ${String(task.number).padStart(2)}/${task.of}  ${steps} steps${ended ? ' · ' + ended : ''}`) })
  const folder = resolve(o.out), stem = `${o.course}-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now()}`
  mkdirSync(folder, { recursive: true })
  writeFileSync(resolve(folder, stem + '.json'), JSON.stringify(record, null, 1))
  writeFileSync(resolve(folder, stem + '.steps.json'), JSON.stringify({ label, course: o.course, assisted, spent: o.model ? spent : undefined, tasks: log }, null, 1))
  console.log('')
  for (const a of record.attempts) console.log(`  ${a.passed ? 'PASS' : a.flag ? 'FLAG' : 'miss'}  ${a.key.padEnd(20)} ${String(a.seconds).padStart(6)}s  ${a.passed ? '' : a.flag || a.reason}`)
  const passed = record.attempts.filter((a) => a.passed).length, flags = record.attempts.filter((a) => a.flag).length
  console.log(`\n${passed} of ${record.attempts.length} passed · ${flags} flagged${o.model ? ` · ${spent.calls} calls, ${spent.tokens} tokens${spent.usd ? `, $${spent.usd.toFixed(3)}` : ''}` : ''}`)
  console.log(`Saved ${resolve(folder, stem + '.json').replace(ROOT, '.')}. Open it under Compare in dist/WhiteCollar-Test.html, or run: node bench/board.mjs`)
} catch (error) { console.error('\nNo score recorded. ' + error.message); process.exitCode = 1 } finally { await browser.close() }
