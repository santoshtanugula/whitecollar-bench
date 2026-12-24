// The desk: opens the offline workbook in a browser and hands it to an agent one task at a time. The agent sees a
// screenshot and moves a mouse and a keyboard. It never sees the page's source, where the answers are. The workbook
// keeps the time and marks the work, exactly as it does for a person.
import { pathToFileURL, fileURLToPath } from 'node:url'
import { resolve, dirname } from 'node:path'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const COURSES = { short: 3, full: 30, decisions: 18, handoffs: 12, changes: 15 }
export const VIEW = { width: 1280, height: 900 }
const LIMIT = 240 // seconds per task, the workbook's own

/** What went wrong with an action, in words the agent can act on. */
export class BadAction extends Error {}

const number = (value, name, max) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new BadAction(`"${name}" must be a number.`)
  if (value < 0 || value >= max) throw new BadAction(`"${name}" is outside the screen (0 to ${max - 1}).`)
  return value
}
const text = (value, name, max) => {
  if (typeof value !== 'string') throw new BadAction(`"${name}" must be text.`)
  if (value.length > max) throw new BadAction(`"${name}" is longer than ${max} characters.`)
  return value
}
const KEYS = /^(?:(?:Control|Shift|Alt|Meta)\+)*(?:[a-zA-Z0-9]|Enter|Tab|Escape|Backspace|Delete|Home|End|PageUp|PageDown|Space|Arrow(?:Up|Down|Left|Right))$/

// The drop-down list at a point. Browsers draw an open list outside the page, so a screenshot misses it: its choices
// are told in words instead.
const listAt = (page, x, y) => page.evaluate(([x, y]) => {
  const at = document.elementFromPoint(x, y), list = at?.closest('select') || at?.closest('label')?.querySelector('select')
  return list ? [...list.options].map((o) => o.text) : null
}, [x, y])

/** Carries out one action. Returns a note for the agent's next turn, or ''. */
export async function act(page, action) {
  if (!action || typeof action !== 'object' || Array.isArray(action)) throw new BadAction('An action is one JSON object.')
  const at = () => [number(action.x, 'x', VIEW.width), number(action.y, 'y', VIEW.height)]
  switch (action.type) {
    case 'click': case 'double_click': {
      const [x, y] = at()
      const choices = await listAt(page, x, y)
      if (choices) return `This is a drop-down list. Use {"type":"select"} at the same point with one of: ${choices.join(' | ')}`
      await page.mouse.click(x, y, { clickCount: action.type === 'click' ? 1 : 2 })
      return ''
    }
    case 'select': {
      const [x, y] = at(), wanted = text(action.option, 'option', 200).trim()
      const choices = await listAt(page, x, y)
      if (!choices) throw new BadAction('There is no drop-down list at that point.')
      if (!choices.includes(wanted)) throw new BadAction(`No such choice. The list has: ${choices.join(' | ')}`)
      const handle = await page.evaluateHandle(([x, y]) => {
        const at = document.elementFromPoint(x, y)
        return at.closest('select') || at.closest('label').querySelector('select')
      }, [x, y])
      await handle.asElement().selectOption({ label: wanted })
      return ''
    }
    case 'type': await page.keyboard.type(text(action.text, 'text', 2000)); return ''
    case 'fill': { // click a field, clear it and type
      const [x, y] = at(), value = text(action.text, 'text', 2000)
      if (await listAt(page, x, y)) throw new BadAction('This is a drop-down list. Use "select".')
      await page.mouse.click(x, y)
      // A clock field takes its time in one piece, like a drop-down list: where a click lands inside it is luck.
      const clock = page.locator('input[type=time]:focus')
      if (await clock.count()) {
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new BadAction('This field takes a 24-hour time such as 14:30.')
        await clock.fill(value)
        return ''
      }
      await page.keyboard.press('ControlOrMeta+A')
      if (value) await page.keyboard.type(value); else await page.keyboard.press('Delete')
      return ''
    }
    case 'key':
      if (!KEYS.test(text(action.key, 'key', 40))) throw new BadAction('Unknown key. Examples: Enter, Tab, ArrowDown, Control+A.')
      await page.keyboard.press(action.key); return ''
    case 'scroll': {
      if (typeof action.dy !== 'number' || !Number.isFinite(action.dy)) throw new BadAction('"dy" must be a number.')
      await page.mouse.move(VIEW.width / 2, VIEW.height / 2)
      await page.mouse.wheel(0, Math.max(-3000, Math.min(3000, action.dy)))
      await page.waitForTimeout(120)
      return ''
    }
    case 'wait': await page.waitForTimeout(Math.max(0, Math.min(5000, Number(action.ms) || 500))); return ''
    default: throw new BadAction('Unknown action. Use click, double_click, select, fill, type, key, scroll, wait or give_up.')
  }
}

// What an assisted agent also gets: the page's visible words and its controls, with where they are. Never the source.
const structure = (page) => page.evaluate((view) => {
  const shown = (e) => e.checkVisibility?.({ visibilityProperty: true }) !== false && e.getClientRects().length
  const elements = [...document.querySelectorAll('#practice button, #practice input, #practice select, #practice textarea')]
    .filter(shown).map((e) => {
      const b = e.getBoundingClientRect(), kind = e.tagName.toLowerCase()
      return {
        kind: kind === 'input' ? 'field' : kind === 'textarea' ? 'field' : kind === 'select' ? 'list' : 'button',
        name: e.getAttribute('aria-label') || e.innerText.trim(), ...(kind === 'button' ? {} : { value: kind === 'select' ? (e.value ? e.selectedOptions[0].text : '') : e.value }),
        ...(kind === 'select' ? { options: [...e.options].map((o) => o.text) } : {}),
        x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2), ...(e.disabled || e.readOnly ? { locked: true } : {}), on_screen: b.top >= 0 && b.bottom <= view.height,
      }
    })
  return { text: document.querySelector('#practice article').innerText, elements }
}, VIEW)

/**
 * Sits one course. `newAgent(task)` returns a fresh `{ next(observation), close() }` for every task, so nothing is
 * remembered between them. Resolves to the workbook's own result record, which its Compare page opens.
 */
export async function sit({ browser, course, label, assisted = false, maxSteps = 60, newAgent, onStep = () => {}, onTask = () => {} }) {
  if (!Object.hasOwn(COURSES, course)) throw Error(`Unknown course "${course}". Use ${Object.keys(COURSES).join(', ')}.`)
  const context = await browser.newContext({ viewport: VIEW, offline: true, locale: 'en-GB' })
  try {
    const page = await context.newPage()
    page.on('dialog', (d) => d.dismiss().catch(() => {})) // "End run early?" is answered with no
    await page.clock.install()
    await page.goto(pathToFileURL(resolve(ROOT, 'dist/WhiteCollar-Test.html')).href)
    await page.check(`[name=length][value=${course}]`)
    await page.selectOption('#operator', 'tool')
    await page.selectOption('#access', assisted ? 'assisted' : 'screen')
    await page.fill('#agent', label)
    await page.click('#go')
    const log = []
    for (let n = 0; n < COURSES[course]; n++) {
      if (n) await page.click('#resume')
      const task = { number: n + 1, of: COURSES[course], name: await page.innerText('#name').catch(() => '') }
      const live = () => page.locator('#clockbar').isVisible()
      const agent = await newAgent(task)
      const steps = []
      let note = '', ended = ''
      try {
        while (await live()) {
          if (steps.length >= maxSteps) { ended = `stopped after ${maxSteps} steps`; break }
          const observation = {
            type: 'observation', step: steps.length + 1, max_steps: maxSteps, task: `${task.number} of ${task.of}`,
            screen: VIEW, seconds_left: Number(await page.locator('#clock').getAttribute('value')) || LIMIT, note,
            screenshot: (await page.screenshot()).toString('base64'), ...(assisted ? await structure(page) : {}),
          }
          const action = await Promise.race([agent.next(observation), over(page, live)])
          if (action === OVER) break
          if (action?.type === 'give_up') { ended = 'gave up'; steps.push(action); break }
          try { note = await act(page, action) } catch (error) {
            if (!(error instanceof BadAction)) throw error
            note = error.message
          }
          steps.push(action); onStep({ task, step: steps.length, action, note })
        }
      } finally { await agent.close?.() }
      // Nothing was submitted, so the workbook records a timeout. Its clock is moved on instead of waiting for it.
      if (await live()) { await page.clock.fastForward((LIMIT + 1) * 1000); await page.locator('#clockbar').waitFor({ state: 'hidden' }) }
      log.push({ steps, ended }); onTask({ task, steps: steps.length, ended })
    }
    const record = await page.evaluate(() => results[0])
    return { record, log }
  } finally { await context.close() }
}

const OVER = Symbol('time is up')
// resolves when the workbook closes the task by itself while the agent is still thinking
async function over(page, live) {
  while (await live().catch(() => false)) await new Promise((done) => setTimeout(done, 500))
  return OVER
}
