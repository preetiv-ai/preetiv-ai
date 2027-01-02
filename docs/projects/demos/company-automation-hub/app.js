{
const $ = (id) => document.getElementById(id), D = DATA
const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const press = (box, list, show) => {
  box.innerHTML = list.map((x, i) => `<button type="button" aria-pressed="${!i}">${e(x.title)}</button>`).join('')
  box.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; const all = [...box.children]; all.forEach((x) => x.setAttribute('aria-pressed', x === b)); show(list[all.indexOf(b)]) })
  show(list[0])
}

// The same 131 jobs, twice
const field = (name, r, runs) => {
  const once = r.wanted - r.missing
  const dots = '<i class="dot"></i>'.repeat(once) + '<i class="dot none"></i>'.repeat(r.missing) + '<i class="dot two"></i>'.repeat(r.extra)
  const say = r.extra || r.missing ? [r.extra && `<b>${r.extra}</b> done again`, r.missing && `<b>${r.missing}</b> never done`].filter(Boolean).join(', ') : '<b>All done once</b>'
  return `<div class="field"><h3>${name}</h3><p>${say}</p><div class="dots" role="img" aria-label="${name}: ${r.wanted} jobs wanted, ${r.extra} done again, ${r.missing} never done">${dots}</div></div>`
}
press($('pick'), D.scenarios, (s) => { $('what').textContent = s.what; $('fields').innerHTML = field('Plain n8n', s.plain) + field('Through the hub', s.hub) })

// One job, from the log
press($('story-pick'), D.stories, (s) => {
  $('story').innerHTML = `<div><h3>${e(s.job)}</h3><p>${e(s.why)}</p></div><ol>${s.steps.map((x) => `<li class="${x.kind}"><time>${e(x.at)}</time><i></i><div><b>${e(x.what)}</b><span>${e(x.more || '')}</span></div></li>`).join('')}</ol>`
})

// The checker
const check = () => {
  const box = $('verdict')
  let w; try { w = JSON.parse($('code').value) } catch { box.className = 'no'; box.innerHTML = '<h3>Not readable yet</h3><p>Paste the whole workflow: in n8n, select all nodes and copy, or download the workflow as a file.</p>'; return }
  const list = (Array.isArray(w) ? w : [w]).map((x) => ({ ...x, id: x?.id, name: x?.name || 'Your workflow' }))
  let found; try { found = checkAll(list, D.policy, D.blocks) } catch { found = [{ why: 'This is not an n8n workflow.' }] }
  box.className = found.length ? 'no' : ''
  box.innerHTML = found.length ? `<h3>Not published: ${found.length} ${found.length === 1 ? 'problem' : 'problems'}</h3><ul>${found.map((f) => `<li>${f.node ? `<b>${e(f.node)}</b>: ` : ''}${e(f.why)}</li>`).join('')}</ul>` : '<h3>Ready to publish</h3><p>It follows every rule.</p>'
}
$('sample').innerHTML = D.samples.map((s, i) => `<option value="${i}">${e(s.title)}</option>`).join('')
const load = () => { $('code').value = JSON.stringify(D.samples[$('sample').value].workflow, null, 2); check() }
$('sample').addEventListener('change', load); $('code').addEventListener('input', check); $('sample').value = '1'; load()

$('ai').innerHTML = D.ai.map((a) => `<div><b>${e(a.n)}</b>${e(a.t)}</div>`).join('')
}
