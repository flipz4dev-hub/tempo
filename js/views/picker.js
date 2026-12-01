// Exercise picker (search + filters + multi-select), exercise details and
// the create-custom-exercise form. All open as sheets.

import { allExercises, addCustomExercise, state } from '../state.js';
import { MUSCLES, EQUIPMENT, MOVEMENTS, METRICS } from '../library.js';
import { esc } from '../util.js';
import { icon, openSheet, toast, closeAllOverlays } from '../ui.js';

export const describe = (ex) =>
  [ex.primary.map((m) => MUSCLES[m]).join(', '), EQUIPMENT[ex.equipment], METRICS[ex.metric]].filter(Boolean).join(' · ');

const filterSelect = (key, label, options, value) => `
  <span class="chip-select ${value ? 'is-active' : ''}">
    <select data-filter="${key}" aria-label="Filter by ${label}">
      <option value="">${label}: Any</option>
      ${Object.entries(options).map(([k, v]) => `<option value="${k}" ${k === value ? 'selected' : ''}>${v}</option>`).join('')}
    </select>${icon('down')}
  </span>`;

/**
 * openPicker({ title, confirmLabel, onConfirm(ids), multi=true })
 */
export function openPicker({ title = 'Add exercises', onConfirm, multi = true } = {}) {
  const f = { q: '', muscle: '', equipment: '', movement: '' };
  const picked = [];

  const matches = () => {
    const q = f.q.trim().toLowerCase();
    return allExercises().filter(
      (e) =>
        (!q || e.name.toLowerCase().includes(q) || e.primary.some((m) => MUSCLES[m]?.toLowerCase().includes(q))) &&
        (!f.muscle || e.primary.includes(f.muscle) || e.secondary.includes(f.muscle)) &&
        (!f.equipment || e.equipment === f.equipment) &&
        (!f.movement || e.movement === f.movement),
    );
  };

  const anyFilter = () => f.q || f.muscle || f.equipment || f.movement;

  function drawResults(panel) {
    const list = matches();
    const res = panel.querySelector('[data-results]');
    res.innerHTML = list.length
      ? `<p class="sr-only" role="status">${list.length} exercises</p>
        <div role="list">${list
          .map(
            (e) => `<div class="pick-row" role="listitem">
              <button class="pick-main" data-pick="${e.id}" aria-pressed="${picked.includes(e.id)}">
                <span class="tick">${icon('check')}</span>
                <span class="grow"><span class="title">${esc(e.name)}</span>${e.custom ? ' <span class="badge">Custom</span>' : ''}<br><span class="sub">${esc(describe(e))}</span></span>
              </button>
              <button class="icon-btn" data-info="${e.id}" aria-label="Details for ${esc(e.name)}">${icon('info')}</button>
            </div>`,
          )
          .join('')}</div>`
      : `<div class="empty">
          <div class="empty-icon">${icon('search')}</div>
          <h3 class="empty-title">No exercises match</h3>
          <p class="empty-text">${f.q ? `Nothing called “${esc(f.q)}”${anyFilter() !== f.q ? ' with these filters' : ''}.` : 'Try removing a filter.'}</p>
          <div class="row wrap" style="justify-content:center">
            ${anyFilter() ? '<button class="btn" data-clear>Clear search & filters</button>' : ''}
            <button class="btn btn-primary" data-create>${icon('plus')} Create “${esc(f.q || 'custom exercise')}”</button>
          </div>
        </div>`;
    panel.querySelector('[data-clear-chip]').hidden = !(f.muscle || f.equipment || f.movement);
    const btn = panel.querySelector('[data-confirm]');
    btn.disabled = !picked.length;
    btn.textContent = picked.length ? `Add ${picked.length}` : 'Add';
  }

  function drawFilters(panel) {
    panel.querySelector('[data-chips]').innerHTML = `
      ${filterSelect('muscle', 'Muscle', MUSCLES, f.muscle)}
      ${filterSelect('equipment', 'Equipment', EQUIPMENT, f.equipment)}
      ${filterSelect('movement', 'Type', MOVEMENTS, f.movement)}
      <button class="btn btn-sm btn-ghost" data-clear-chip>${icon('x')} Clear</button>`;
  }

  openSheet({
    title,
    className: 'tall',
    body: `<div class="picker-filters">
        <div class="searchbox">${icon('search')}<input class="input" type="search" placeholder="Search exercises" aria-label="Search exercises" data-search autocomplete="off" enterkeyhint="search"></div>
        <div class="chips" data-chips></div>
        <button class="btn btn-sm btn-outline" data-create style="justify-self:start">${icon('plus')} Create custom exercise</button>
      </div>
      <div data-results></div>`,
    footer: `<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-confirm disabled>Add</button>`,
    initialFocus: '[data-search]',
    onMount(panel, entry) {
      drawFilters(panel);
      drawResults(panel);
      panel.querySelector('[data-search]').addEventListener('input', (e) => {
        f.q = e.target.value;
        drawResults(panel);
      });
      panel.addEventListener('change', (e) => {
        const sel = e.target.closest('[data-filter]');
        if (!sel) return;
        f[sel.dataset.filter] = sel.value;
        sel.parentElement.classList.toggle('is-active', !!sel.value);
        drawResults(panel);
      });
      panel.addEventListener('click', (e) => {
        const pick = e.target.closest('[data-pick]');
        if (pick) {
          const id = pick.dataset.pick;
          const i = picked.indexOf(id);
          if (i >= 0) picked.splice(i, 1);
          else if (multi) picked.push(id);
          else picked.splice(0, picked.length, id);
          pick.setAttribute('aria-pressed', picked.includes(id));
          if (!multi) panel.querySelectorAll('[data-pick]').forEach((b) => b !== pick && b.setAttribute('aria-pressed', 'false'));
          drawResults(panel);
          panel.querySelector(`[data-pick="${CSS.escape(id)}"]`)?.focus();
          return;
        }
        const info = e.target.closest('[data-info]');
        if (info) return openExerciseDetail(info.dataset.info);
        if (e.target.closest('[data-clear]') || e.target.closest('[data-clear-chip]')) {
          const all = !!e.target.closest('[data-clear]');
          if (all) {
            f.q = '';
            panel.querySelector('[data-search]').value = '';
          }
          f.muscle = f.equipment = f.movement = '';
          drawFilters(panel);
          drawResults(panel);
          return;
        }
        if (e.target.closest('[data-create]')) {
          openCreateExercise({ name: f.q }).then((ex) => {
            if (!ex) return;
            picked.push(ex.id);
            f.q = '';
            f.muscle = f.equipment = f.movement = '';
            panel.querySelector('[data-search]').value = ex.name;
            f.q = ex.name;
            drawFilters(panel);
            drawResults(panel);
          });
          return;
        }
        if (e.target.closest('[data-confirm]') && picked.length) {
          entry.close(picked.slice());
          onConfirm?.(picked.slice());
        }
      });
    },
  });
}

export function openExerciseDetail(id) {
  const ex = allExercises().find((e) => e.id === id);
  if (!ex) return;
  openSheet({
    title: ex.name,
    body: `<dl class="detail-list">
      <dt>Primary</dt><dd>${esc(ex.primary.map((m) => MUSCLES[m]).join(', ') || '—')}</dd>
      ${ex.secondary.length ? `<dt>Also works</dt><dd>${esc(ex.secondary.map((m) => MUSCLES[m]).join(', '))}</dd>` : ''}
      <dt>Equipment</dt><dd>${esc(EQUIPMENT[ex.equipment])}</dd>
      <dt>Movement</dt><dd>${esc(MOVEMENTS[ex.movement])}</dd>
      <dt>Logged by</dt><dd>${
        ex.metric === 'reps' ? (ex.weighted ? 'Weight × reps' : 'Reps (bodyweight, extra weight optional)') : ex.metric === 'duration' ? 'Duration' : 'Distance and time'
      }</dd>
      <dt>Source</dt><dd>${ex.custom ? 'Your custom exercise' : 'Built-in library'}</dd>
    </dl>
    <p class="muted small" style="margin-top:14px"><a href="#/progress/${encodeURIComponent(ex.id)}" style="color:var(--accent-text)">View your progress →</a></p>`,
    onMount(panel) {
      // Jumping to the progress page closes every open sheet.
      panel.querySelector('a').addEventListener('click', () => setTimeout(closeAllOverlays, 0));
    },
  });
}

export function openCreateExercise({ name = '' } = {}) {
  const sel = (n, label, opts, value) => `<label class="field"><span class="field-label">${label}</span>
    <select class="select" name="${n}">${Object.entries(opts).map(([k, v]) => `<option value="${k}" ${k === value ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
  const muscles = Object.fromEntries(Object.entries(MUSCLES));
  const s = openSheet({
    title: 'New custom exercise',
    body: `<form class="stack" data-form novalidate>
      <label class="field"><span class="field-label">Name</span>
        <input class="input" name="name" value="${esc(name)}" maxlength="50" required autocomplete="off" autofocus>
        <span class="tiny muted" data-err hidden role="alert"></span></label>
      ${sel('primary', 'Main muscle', muscles, 'chest')}
      ${sel('equipment', 'Equipment', EQUIPMENT, 'barbell')}
      ${sel('movement', 'Movement type', MOVEMENTS, 'push')}
      ${sel('metric', 'Log it by', { reps: 'Weight × reps', duration: 'Duration', distance: 'Distance and time' }, 'reps')}
      <p class="tiny muted">Tip: choose “Bodyweight” equipment for moves like pull-ups — extra weight stays optional.</p>
    </form>`,
    footer: `<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-save>Create</button>`,
    onMount(panel, entry) {
      const form = panel.querySelector('form');
      const save = () => {
        const data = Object.fromEntries(new FormData(form));
        const err = panel.querySelector('[data-err]');
        const nm = data.name.trim();
        if (!nm) {
          err.textContent = 'Give the exercise a name.';
          err.hidden = false;
          form.name.setAttribute('aria-invalid', 'true');
          form.name.focus();
          return;
        }
        if (allExercises().some((e) => e.name.toLowerCase() === nm.toLowerCase())) {
          err.textContent = 'An exercise with that name already exists.';
          err.hidden = false;
          form.name.setAttribute('aria-invalid', 'true');
          form.name.focus();
          return;
        }
        const ex = addCustomExercise({ ...data, name: nm });
        toast(`Created “${ex.name}”`);
        entry.close(ex);
      };
      panel.querySelector('[data-save]').addEventListener('click', save);
      form.addEventListener('submit', (e) => (e.preventDefault(), save()));
    },
  });
  return s.done;
}

