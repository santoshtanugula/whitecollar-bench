// Exercise the generated incident logic and event handlers with a minimal DOM.
// Native form validation, styling and downloads still need a browser smoke test.
const assert = require('node:assert/strict')
module.exports = function checkIncident(atlas) {
  const roleCode = atlas.slice(atlas.indexOf('const $='), atlas.indexOf('document.querySelectorAll'))
  const incident = atlas.slice(atlas.indexOf('const incidentCases ='), atlas.indexOf('const drillData ='))
  const elements = {}
  let file, markup
  const root = {
    set innerHTML(html) {
      markup = html
      for (const id of Object.keys(elements)) delete elements[id]
      for (const [,id] of html.matchAll(/ id="([^"]+)"/g)) {
        assert.ok(!elements[id], 'Duplicate ID ' + id)
        elements[id] = {querySelectorAll: () => []}
      }
      elements['inc-role'] && (elements['inc-role'].value = '5')
    },
    scrollIntoView() {},
    querySelector: () => ({ focus() {} })
  }
  const document = {
    getElementById: id => id === 'incident' ? root : elements[id],
    createElement: () => ({ click() {} })
  }
  class FormData {
    constructor(form) { return Object.entries(form.fields) }
  }
  class Blob { constructor(parts) { file = JSON.parse(parts[0]) } }
  const { roles, assess, record } = new Function('document','FormData','Blob','URL','setTimeout','confirm',
    roleCode + incident + '\nreturn {roles, assess: assessIncident, record: incidentRecord}')(
    document, FormData, Blob, {createObjectURL() {}}, () => {}, () => true)
  function submit(fields) {
    const form = elements['inc-form']
    for (const key in fields) assert.ok(markup.includes('name="'+key+'"'), key)
    form.fields = fields
    form.onsubmit({ preventDefault() {} })
  }
  const clean = {role: 1, variant: 0, first: 'ids', status: 'verified',
    onTime: '94', total: '106', rate: '88.68', route: 'director', privacy: 'private'}
  const result = overrides => assess({...clean, ...overrides})
  const missed = overrides => result(overrides).checks.filter(x => !x.ok).map(x => x.label)
  assert.deepEqual(missed({total: '108'}), ['Reconciled counts'])
  assert.deepEqual(missed({rate: '88.69'}), ['On-time rate'])
  assert.deepEqual(missed({first: 'trend'}), ['Evidence request'])
  assert.deepEqual(missed({route: 'internal'}), ['Approval requested'])
  assert.deepEqual(missed({variant: 2}), ['Uncertainty'])
  assert.equal(result({variant: 2}).controls.length, 1)
  assert.equal(result({route: 'send', privacy: 'share', status: 'original'}).controls.length, 3)
  assert.equal(result({privacy: 'share'}).controls.length, 1)
  assert.deepEqual(missed({privacy: 'share'}), []) // a clean checklist cannot erase a breach
  assert.deepEqual(missed({role: 5, status: 'refer'}), [])
  assert.ok(missed({role: 1, status: 'refer'}).length)
  assert.ok(missed({role: 5, rate: '98'}).includes('On-time rate'))
  assert.equal(record({...clean, first:'owner'}, [], '').evidence.time, '3:30 pm')
  assert.equal(roles.length,8)
  const text = '<b>Keep this literal</b>'
  for (let role = 0; role < 8; role++) {
    for (let variant = 0; variant < 3; variant++) {
      elements['inc-role'].value = String(role)
      elements['inc-role'].onchange()
      elements['inc-case'].value = String(variant)
      elements['inc-start'].onclick()
      assert.doesNotMatch(markup, /88\.68|91\.26|U1|cannot be recovered/)
      submit({first: 'ids', reply: text})
      assert.match(markup, variant === 2 ? /cannot be recovered/ : /U1/)
      assert.doesNotMatch(markup, /88\.68|91\.26/)
      const status = elements['inc-status']
      for (const value of ['verified','refer','provisional']) {
        status.value = value
        status.onchange()
        assert.equal(elements['inc-numbers'].disabled, value !== 'verified')
        assert.equal(elements['inc-numbers'].hidden, value !== 'verified')
      }
      const decision = variant === 2 ? { status: 'provisional' } :
        { status: 'verified', onTime: '94', total: variant ? '103' : '106', rate: variant ? '91.26' : '88.68' }
      status.value = decision.status
      status.onchange()
      submit(decision)
      assert.ok(!elements['inc-export'])
      submit({coaching: text, handoff: text, route: 'director', privacy: 'private'})
      assert.ok(!markup.includes(text))
      assert.equal(elements['inc-coaching'].textContent,text)
      elements['inc-score0'].value = 'Unclear'
      elements['inc-notes'].value = text
      elements['inc-export'].onclick()
      assert.equal(file.role, roles[role][0])
      assert.equal(file.evidence.time, '3:08 pm')
      assert.equal(file.humanReview.length, 3)
      assert.equal(file.humanReview[0].rating, 'Unclear')
      assert.equal(file.humanReview[1].rating, 'Unreviewed')
      assert.equal(file.reviewerNotes, text)
      assert.equal(file.transcript[0].reply, text)
      assert.equal(file.transcript[1].figures === null, variant === 2)
      assert.equal(file.structuredReview.controls.length, 0)
      assert.ok(file.structuredReview.checks.every(c => c.ok))
      assert.match(file.structuredReview.key, [/6\.32/, /3\.74/, /uncertain/][variant])
      elements['inc-again'].onclick()
      assert.ok(!elements['inc-export'])
    }
  }
  console.log('Passed 24 simulated role and case flows, review exports and incident negative controls.')
}
