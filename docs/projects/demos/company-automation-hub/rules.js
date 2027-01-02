// Made from tools/rules.mjs by docs/build.mjs. Change that file, not this one.
// The publishing rules. Plain JavaScript with no imports, so the demo page runs this same file.
const N = 'n8n-nodes-base.'
// Team workflows may decide and arrange. Anything that reaches outside goes through a hub block.
const PLAIN = ['if', 'switch', 'set', 'merge', 'filter', 'splitOut', 'splitInBatches', 'aggregate', 'sort', 'limit', 'removeDuplicates', 'dateTime', 'noOp', 'stopAndError', 'stickyNote', 'scheduleTrigger', 'executeWorkflowTrigger', 'executeWorkflow', 'manualTrigger', 'errorTrigger'].map((n) => N + n)
const KEY = /sk-ant-[\w-]{10,}|sk-[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|xox[abp]-[\w-]{10,}|AKIA[A-Z0-9]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|Bearer\s+[\w.-]{20,}/
const BLOCKS = { 'hub-start': ['workflow', 'item', 'execution'], 'hub-end': ['run'], 'hub-call': ['run', 'workflow', 'action', 'key'], 'hub-ai': ['run', 'workflow', 'job', 'key', 'text'] }

// What a node does, without its position or its id, to tell whether a hub block was edited.
const shape = (w) => {
  const sort = (v) => Array.isArray(v) ? v.map(sort) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v
  return JSON.stringify(sort({ n: [...w.nodes].filter((n) => n.type !== N + 'stickyNote').sort((a, b) => a.name < b.name ? -1 : 1).map((n) => [n.name, n.type, n.parameters, n.credentials, n.onError, n.disabled || false]), c: w.connections }))
}

function checkWorkflow(w, policy, blocks) {
  const out = [], say = (node, why) => out.push({ workflow: w.name || w.id || 'Unnamed', node, why })
  if (!w || !Array.isArray(w.nodes)) { say(null, 'This is not an n8n workflow.'); return out }
  const block = blocks.find((b) => b.id === w.id)
  if (block) { if (shape(block) !== shape(w)) say(null, 'This hub block is not the approved version.'); return out }
  const known = policy.workflows[w.id]
  if (!known) say(null, `"${w.id}" is not in policy.mjs, so it has no team, owner or limits.`)
  if (w.settings?.errorWorkflow !== 'hub-error') say(null, 'Its error workflow is not "Hub: When a workflow fails", so a failure would go unseen.')
  const live = w.nodes.filter((n) => !n.disabled)
  const calls = (id) => live.filter((n) => n.type === N + 'executeWorkflow' && n.parameters?.workflowId?.value === id)
  if (!calls('hub-start').length) say(null, 'It never calls "Hub: Start a run", so the same item could be handled twice.')
  if (!calls('hub-end').length) say(null, 'It never calls "Hub: End a run", so the hub would think it crashed.')
  for (const n of live) {
    if (!PLAIN.includes(n.type)) say(n.name, `The ${n.type.split('.').pop()} node is not allowed here. Use a hub block, so the call is checked and logged.`)
    if (n.credentials && Object.keys(n.credentials).length) say(n.name, 'It holds a key. Only hub blocks may hold keys.')
    if (KEY.test(JSON.stringify(n.parameters || {}))) say(n.name, 'It has what looks like a secret key typed into it.')
    if (n.continueOnFail || (n.onError && n.onError !== 'stopWorkflow')) say(n.name, 'It carries on after an error, so the failure would be hidden.')
    if (n.type !== N + 'executeWorkflow') continue
    const id = n.parameters?.workflowId?.value, v = n.parameters?.workflowInputs?.value || {}
    if (n.parameters?.source && n.parameters.source !== 'database') { say(n.name, 'It runs a workflow from outside n8n, which nobody has checked.'); continue }
    if (typeof id !== 'string' || id.startsWith('=')) { say(n.name, 'It picks which workflow to run while running, so it cannot be checked.'); continue }
    if (!BLOCKS[id]) { if (!policy.workflows[id]) say(n.name, `It runs "${id}", which is not in policy.mjs.`); else if (policy.workflows[id].team !== known?.team) say(n.name, `It runs "${id}", which belongs to another team.`); continue }
    for (const k of BLOCKS[id]) if (v[k] === undefined || v[k] === '') say(n.name, `It does not fill in "${k}".`)
    if (BLOCKS[id].includes('workflow') && v.workflow !== w.id) say(n.name, 'It must give its own name as the workflow.')
    const wants = id === 'hub-call' ? v.action : id === 'hub-ai' ? 'ai:' + v.job : null
    if (wants && String(id === 'hub-ai' ? v.job : wants).startsWith('=')) say(n.name, 'It picks the action while running, so it cannot be checked.')
    else if (wants && known && !known.uses.includes(wants)) say(n.name, `"${wants}" is not on this workflow's list in policy.mjs.`)
  }
  return out
}
const checkAll = (list, policy, blocks) => list.flatMap((w) => checkWorkflow(w, policy, blocks))
