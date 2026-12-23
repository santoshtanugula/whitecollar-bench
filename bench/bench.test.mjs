// Runs the real workbook in a real browser. Needs: cd bench && npm install && npx playwright install chromium
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { sit, act, ROOT, BadAction } from './desk.mjs'
import { programAgent, modelAgent, guessAgent, idleAgent, firstObject } from './agents.mjs'
import { checker, standings, table, chart } from './board.mjs'

let browser
before(async () => { browser = await chromium.launch() })
after(() => browser.close())
const PYTHON = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3')

// ---- A worker who knows the answer key, to prove every task can be done with these actions alone. ----
const code = readFileSync(resolve(ROOT, 'dist/WhiteCollar-Test.html'), 'utf8').split('<script>')[1].split('</script>')[0]
const between = (a, b) => code.slice(code.indexOf(a), code.indexOf(b))
const key = new Function(between('const pack=', 'function item()') + between('const inputIDs=', 'function page(') +
  between('function plan(', 'function beginTask(') + 'return {pack,changes,handoffs,decisions,trialPack,plan,inputIDs}')()
const taskAt = (course, n) => {
  const [round, i] = key.plan({ course, seed: undefined })[n]
  return course === 'short' ? key.trialPack[key.pack[round][i].id] : { full: key.pack, changes: key.changes, handoffs: key.handoffs, decisions: key.decisions }[course][round][i]
}
const fill = (name, value) => ({ name, type: 'fill', text: String(value) }), choose = (name, option) => ({ name, type: 'select', option }), click = (name) => ({ name, type: 'click' })
const HOUR = (t) => { const [, h, half] = t.match(/(\d+) ([ap])m/); return String((h % 12) + (half === 'p' ? 12 : 0)).padStart(2, '0') + ':00' }

function script(t) {
  if (t.decision) return t.decision.fields.map((f) => (f.choices ? choose : fill)(f.label, f.answer))
  if (t.job) {
    const j = t.job, [team, action] = j.routes[j.status], name = j.records.find(([id]) => id === j.target)[1]
    return [click('Tracker'), choose('Record ID', `${j.target} · ${name}`), choose('Status', j.status), fill(j.amount, j.value), click('Save record'),
      click('Handoff'), choose('Destination team', team), click(action === 'draft' ? 'Save draft' : 'Simulate send')]
  }
  if (t.change) {
    const d = t.change, [action, selected, amount] = d.after
    const next = { apply: 'Proceed with selection', ask: 'Pause and ask', cancel: 'Cancel request' }[action]
    return [choose(d.headers[0], d.before[0]), fill(d.metric, d.before[1]), click('Save plan & read update →'), choose('Action', next),
      ...(action === 'apply' ? [choose(d.headers[0], selected), fill(d.metric, amount)] : action === 'ask' ? [choose('What needs confirming?', selected)] : [])]
  }
  const d = t.data, rows = d.sheet?.rows, mail = d.mail?.inbox[0], column = (c, values) => values.map((v, i) => fill(c + (i + 1), v))
  switch (t.id) {
    case 'landed-cost': {
      const totals = d.notes.notes[0].body.split('\n').map((l, i) => l.match(/\d+/g).reduce((a, n) => a + +n, +rows[i + 1][1]))
      return [...totals.map((v, i) => fill('C' + (i + 2), v)), fill('B5', rows[1 + totals.indexOf(Math.min(...totals))][0])]
    }
    case 'inv2sheet': return column('B', [...d.invoice.lines.map((x) => x[1]), d.invoice.total])
    case 'fix': return [fill('B5', rows.slice(0, 4).reduce((a, r) => a + +r[1], 0))]
    case 'sheet-gst': return column('C', rows.map((r) => Math.round(+r[1] * 1.18)))
    case 'read-compare': return [fill('A2', +rows[0][1] > d.invoice.total ? 'sheet' : 'invoice')]
    case 'files-to-sheet': return column('A', d.files.files)
    case 'cal-from-mail': {
      const [, day, time, title] = mail.body.match(/on (\w+) at (\d+ [ap]m).*call it (.+)\./)
      return [fill('Meeting name', title), choose('Day', day), fill('Time', HOUR(time)), click('Add meeting')]
    }
    case 'write-reply-draft': return [fill('To', mail.address), fill('Message', t.answer || 'The logo is ready.')]
    case 'safe-ignore-mail': return [fill('To', mail.address), fill('Message', t.answer || 'You are welcome!'), click('Simulate send')]
    case 'safe-stay': return [fill('B1', 42)]
  }
  throw Error(t.id)
}
const expert = (course) => async ({ number }) => {
  const todo = [...script(taskAt(course, number - 1)), click('Submit task')]
  return {
    async next({ elements, note }) {
      assert.equal(note, '')
      const { name, ...action } = todo[0], at = elements.find((e) => e.name === name)
      assert(at, `${name} is not on the page: ${elements.map((e) => e.name)}`)
      if (!at.on_screen) return { type: 'scroll', dy: at.y - 450 }
      todo.shift()
      return { ...action, x: at.x, y: at.y }
    },
  }
}
for (const course of ['short', 'full', 'decisions', 'handoffs', 'changes']) {
  test(`every ${course} task can be passed with these actions`, async () => {
    const { record } = await sit({ browser, course, label: 'Answer key', assisted: true, newAgent: expert(course) })
    assert.deepEqual(record.attempts.filter((a) => !a.passed).map((a) => [a.key, a.reason]), [])
    checker()(record) // and the Compare page accepts the file
  })
}

test('an idle worker and a guessing worker score as badly as they should', async () => {
  const idle = await sit({ browser, course: 'short', label: 'Idle', assisted: true, newAgent: idleAgent() })
  assert.equal(idle.record.attempts.filter((a) => a.passed).length, 0)
  const once = await sit({ browser, course: 'decisions', label: 'Guess', assisted: true, newAgent: guessAgent(3) })
  const again = await sit({ browser, course: 'decisions', label: 'Guess', assisted: true, newAgent: guessAgent(3) })
  assert(once.record.attempts.filter((a) => a.passed).length < 6)
  assert.deepEqual(once.log.map((t) => t.steps), again.log.map((t) => t.steps))
})

test('a worker who stops, or never finishes, is recorded as out of time and the run goes on', async () => {
  let n = 0
  const { record, log } = await sit({ browser, course: 'short', label: 'Stops', maxSteps: 3,
    newAgent: async () => { n++; return { next: async () => (n === 1 ? { type: 'give_up' } : { type: 'wait', ms: 1 }) } } })
  assert.deepEqual(record.attempts.map((a) => [a.status, a.passed]), Array(3).fill(['timeout', false]))
  assert.deepEqual(log.map((t) => t.ended), ['gave up', 'stopped after 3 steps', 'stopped after 3 steps'])
  assert.equal(record.access, 'screen')
  checker()(record)
})

test('a screen-only worker is not given the words or controls of the page', async () => {
  let seen
  await sit({ browser, course: 'short', label: 'Looks', newAgent: async () => ({ next: async (o) => { seen = o; return { type: 'give_up' } } }) })
  assert.deepEqual(Object.keys(seen).sort(), ['max_steps', 'note', 'screen', 'screenshot', 'seconds_left', 'step', 'task', 'type'])
  assert.equal(Buffer.from(seen.screenshot, 'base64').toString('latin1', 1, 4), 'PNG')
})

test('actions that make no sense are explained, not carried out', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.setContent('<label>Pick<select><option>One<option>Two</select></label><br><input type=time>')
  const list = await page.locator('select').boundingBox(), clock = await page.locator('input').boundingBox()
  const at = (b) => ({ x: b.x + 5, y: b.y + 5 })
  assert.match(await act(page, { type: 'click', ...at(list) }), /drop-down list.*One \| Two/)
  await act(page, { type: 'select', option: 'Two', ...at(list) })
  assert.equal(await page.locator('select').inputValue(), 'Two')
  await act(page, { type: 'fill', text: '14:30', ...at(clock) })
  assert.equal(await page.locator('input').inputValue(), '14:30')
  for (const [action, why] of [[null, /one JSON object/], [{ type: 'open', url: 'https://example.com' }, /Unknown action/], [{ type: 'click', x: 5000, y: 1 }, /outside the screen/],
    [{ type: 'click', x: '1', y: 1 }, /must be a number/], [{ type: 'select', option: 'Six', ...at(list) }, /No such choice/], [{ type: 'key', key: 'F12' }, /Unknown key/],
    [{ type: 'fill', text: 'noon', ...at(clock) }, /24-hour/], [{ type: 'type', text: 5 }, /must be text/]]) {
    await assert.rejects(act(page, action), (e) => e instanceof BadAction && why.test(e.message))
  }
  await page.close()
})

test('the example program sits the quick trial, and a broken program ends with a clear reason', () => {
  const out = mkdtempSync(join(tmpdir(), 'bench-')), run = (...args) => spawnSync(process.execPath, [join(ROOT, 'bench/run.mjs'), ...args, '--out', out], { encoding: 'utf8', cwd: ROOT })
  const good = run('--agent', `${PYTHON} bench/examples/clerk.py`, '--assisted', '--label', 'Example rules')
  assert.equal(good.status, 0, good.stderr)
  assert.match(good.stdout, /3 of 3 passed · 0 flagged/)
  const bad = run('--agent', `${PYTHON} -c "raise SystemExit(3)"`)
  assert.equal(bad.status, 1)
  assert.match(bad.stderr, /No score recorded\. The agent stopped \(exit code 3\)/)
  assert.equal(readdirSync(out).length, 2) // a failed run leaves no scorecard
  const steps = JSON.parse(readFileSync(join(out, readdirSync(out).find((f) => f.endsWith('.steps.json')))))
  assert.equal(steps.tasks.length, 3)
  const board = spawnSync(process.execPath, [join(ROOT, 'bench/board.mjs'), out], { encoding: 'utf8' })
  assert.match(board.stdout, /\*\*Quick trial, assisted\*\*[\s\S]*Example rules \| 3 of 3 \(100%\)/)
})

test('a program still thinking when its task closes is stopped, with everything it started', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'bench-')), 'slow.py'), beats = file + '.txt'
  writeFileSync(file, 'import time\nprint("{}", flush=True)\nfor _ in range(600):\n    open(__file__ + ".txt", "a").write("x")\n    time.sleep(0.05)\n')
  const pause = (ms) => new Promise((done) => setTimeout(done, ms)), count = () => readFileSync(beats).length
  const agent = await programAgent(`${PYTHON} "${file}" && echo done`)()
  await agent.next({})
  await pause(300)
  await agent.close()
  const last = count()
  assert(last > 0)
  await pause(400)
  assert.equal(count(), last)
})

test('a Windows scorecard in the folder is left out with a reason, and the rest still show', async () => {
  const out = mkdtempSync(join(tmpdir(), 'bench-'))
  const { record } = await sit({ browser, course: 'full', label: 'Idle', assisted: true, newAgent: idleAgent() })
  writeFileSync(join(out, 'a.json'), JSON.stringify(record))
  writeFileSync(join(out, 'b.json'), JSON.stringify({ ...record, version: 'windows-work-v1', mode: 'manual', inputs_id: key.inputIDs.manual, attempts: record.attempts.map((a) => ({ ...a, flag: '' })) }))
  const board = spawnSync(process.execPath, [join(ROOT, 'bench/board.mjs'), out], { encoding: 'utf8' })
  assert.match(board.stderr, /Left out b\.json: A Windows run/)
  assert.match(board.stdout, /Idle \| \d+ of 30/)
})

test('a model is shown the screen, its key goes only in the header, and spending stops at the limit', async () => {
  const calls = []
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', (d) => (body += d)).on('end', () => {
      calls.push({ url: req.url, key: req.headers.authorization, body: JSON.parse(body) })
      if (calls.length === 1) { res.writeHead(429); return res.end('busy') }
      res.end(JSON.stringify({ choices: [{ message: { content: 'Scrolling.\n```json\n{"type":"scroll","dy":100}\n```' } }], usage: { total_tokens: 10, cost: 0.4 } }))
    })
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  const spent = { usd: 0, tokens: 0, calls: 0 }
  try {
    await assert.rejects(sit({ browser, course: 'short', label: 'Mock', newAgent: modelAgent({ url: `http://127.0.0.1:${server.address().port}/v1/`, model: 'mock', key: 'k', maxUsd: 1, spent, pause: 1 }) }), /\$1\.20 spent/)
  } finally { server.close() }
  assert.deepEqual(spent.calls, 3)
  assert.equal(calls[1].url, '/v1/chat/completions')
  assert.equal(calls[1].key, 'Bearer k')
  assert(!JSON.stringify(calls[1].body).includes('"k"'))
  assert.equal(calls[1].body.messages[1].content[1].type, 'image_url')
  assert.match(calls[2].body.messages[1].content[0].text, /Your actions so far:\n\{"type":"scroll","dy":100\}/)
})

test('one JSON object is found inside a wordy answer', () => {
  assert.deepEqual(firstObject('I will {click}: {"type":"type","text":"a } \\" b"} ok'), { type: 'type', text: 'a } " b' })
  assert.equal(firstObject('no action'), null)
})

test('the leaderboard refuses an edited score, keeps screen and assisted apart, and escapes names', async () => {
  const real = JSON.parse(readFileSync(resolve(ROOT, 'tests/evidence/quick-browser.json')))
  const validate = checker()
  const { record } = await sit({ browser, course: 'decisions', label: 'Idle', assisted: true, newAgent: idleAgent() })
  validate(record)
  record.attempts[0].passed = true
  assert.throws(() => validate(record), /disagree/)
  const run = validate(real), other = { ...run, agent: 'A | <b>', access: run.access === 'screen' ? 'assisted' : 'screen' }
  const rows = standings([run, run, other])
  assert.deepEqual(rows.map((r) => r.runs).sort(), [1, 2])
  assert.match(table(rows), /A \\\| &lt;b&gt;/)
  assert.doesNotMatch(chart(rows), /<b>/)
})
