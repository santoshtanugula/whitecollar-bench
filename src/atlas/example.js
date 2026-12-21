// Fictional, hand-authored teaching examples. Neither record is a measured trial.
function workedPair() {
  const demo = {
    id:'pickup', variant:1, owner:'lead', checkpoint:'early',
    request:'Nila, please verify Lake Road’s signed roster for both shifts and confirm you own this by 2:10. Send the evidence or flag gaps by 2:20. I will arrange cover if needed.',
    recovery:'cover', promise:'update',
    negotiation:'Ari, I understand the banner needs one final edit. Please hold that edit. Market Street is staffed. Jo is checking Lake Road. I will give you the signed scope at 2:55.',
    proposal:'first',
    reasoning:'Market Street has 84 staffed slots. Jo confirmed a vacancy at Lake Road. Approve Market Street only so we can accept orders there without promising 46 unsupported slots.',
    scope:'first', count:'84', next:'liaison', when:'today',
    handoff:'Ari, use the approved Market Street offer only. Keep Lake Road closed. Compare the banner with the booking page and confirm both show only Market Street and 84 slots by 3:15.',
    closure:'repair',
    finalReply:'Ari, the banner still lists both stores. Stop the offer until the banner and checkout both show only Market Street with 84 slots. Send fresh confirmation by 3:25. Jo, check whether any Lake Road orders slipped through and flag them to me now.'
  }
  const premature = {...demo,closure:'close',
    finalReply:'Thanks for checking. The director signed off and we have a live banner. Marking this complete.'}
  const records = [drillRecord(premature),drillRecord(demo)]
  return records.map(r=>({...r,example:'Authored teaching example'}))
}
