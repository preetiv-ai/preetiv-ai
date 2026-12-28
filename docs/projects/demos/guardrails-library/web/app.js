{
  const steps = window.DEMO.steps;
  const chosen = {};
  const $ = id => document.getElementById(id);
  const escape = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const outcome = i => steps[i].outcome ?? steps[i].choices[chosen[i]];
  const showArgs = args => Object.entries(args).map(([k, v]) => `${k} = ${JSON.stringify(v)}`).join(', ');

  function row(step, i) {
    const result = outcome(i);
    const state = !result ? 'Needs you' : result.ran ? 'Ran' : 'Blocked';
    const buttons = step.choices.map((choice, j) =>
      `<button type="button" id="c${i}-${j}" data-step="${i}" data-choice="${j}" aria-pressed="${chosen[i] === j}">${escape(choice.label)}</button>`);
    return `<li class="${buttons.length ? 'ask' : ''}"><h3>${escape(step.tool)}</h3>
      <span class="state ${result ? (result.ran ? 'ran' : 'stop') : ''}">${state}</span>
      <div class="args">${escape(showArgs(step.args))}</div>
      <div class="why">${escape(result ? result.result : 'Why it stopped: ' + step.reason)}</div>
      ${buttons.length ? `<div class="choices">${buttons.join('')}</div>` : ''}</li>`;
  }

  function draw() {
    const focused = document.activeElement?.id;
    const results = steps.map((_, i) => outcome(i));
    const waiting = results.filter(r => !r).length;
    const ran = results.filter(r => r?.ran).length;
    const pairs = results.reduce((n, r) => n + (r ? r.pairs.length : 0), 0);
    $('steps').innerHTML = steps.map(row).join('');
    $('count').textContent = waiting ? `${waiting} waiting` : 'All decided';
    $('summary').textContent = `${ran} ran, ${steps.length - ran - waiting} blocked.` +
      (pairs ? ` ${pairs} correction${pairs > 1 ? 's' : ''} saved for training.` : '');
    $('log').innerHTML = results.flatMap((r, i) => (r ? r.events : [['asked', steps[i].reason]])
      .map(([event, detail]) => `<li><b>${escape(steps[i].tool)}</b> ${escape(event)}${detail ? ': ' + escape(detail) : ''}</li>`)).join('');
    if (focused) $(focused)?.focus();
  }

  $('steps').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    chosen[button.dataset.step] = Number(button.dataset.choice);
    draw();
  });
  $('reset').addEventListener('click', () => {
    for (const key of Object.keys(chosen)) delete chosen[key];
    draw();
  });
  draw();
}
