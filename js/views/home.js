// Home: start, quick routines, this week, last workout, a progress highlight
// and an optional, clearly-labelled recovery estimate.

import { state, getExercise, hasSampleData, sortedWorkouts } from '../state.js';
import * as W from '../workout.js';
import { weekSummary, workoutTotals, recentHighlight, recovery } from '../stats.js';
import { esc, fmtClock, fmtDuration, fmtDayLong, fmtDate, plural, relativeDay, hoursAgoLabel, fmtWeight, fmtNum } from '../util.js';
import { icon, emptyState, sampleBadge } from '../ui.js';
import { sortedRoutines, startWorkoutFlow, routineSubline } from './routines.js';

function recordText(rec) {
  const ex = getExercise(rec.exerciseId);
  const u = state.settings.units;
  if (rec.key === 'bestE1rm') return `${ex.name}: estimated 1RM up to ${fmtWeight(rec.value, u)}`;
  if (rec.key === 'topWeight') return `${ex.name}: heaviest set yet, ${fmtWeight(rec.value, u)} × ${rec.session.topWeightReps}`;
  if (rec.key === 'bestReps') return `${ex.name}: most reps in a set, ${rec.value}`;
  if (rec.key === 'maxDuration') return `${ex.name}: longest set, ${fmtClock(rec.value)}`;
  if (rec.key === 'maxDistance') return `${ex.name}: longest distance`;
  return ex.name;
}

export function render() {
  const a = state.active;
  const workouts = sortedWorkouts();
  const routines = sortedRoutines();
  const quick = routines.filter((r) => r.pinned).concat(routines.filter((r) => !r.pinned)).slice(0, 4);
  const week = weekSummary(state.workouts, getExercise);
  const last = workouts[0];
  const isNew = !workouts.length;
  const highlight = !isNew ? recentHighlight(state.workouts, getExercise) : null;
  const rec = state.settings.showRecovery && !isNew ? recovery(state.workouts, getExercise) : null;
  const recent = rec?.filter((r) => r.lastAt && Date.now() - r.lastAt < 72 * 3600000) || [];

  const dayLetters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  const html = `
    <header class="topbar"><h1 class="topbar-title">Tempo</h1><span class="muted small">${fmtDayLong(Date.now())}</span></header>

    ${
      hasSampleData()
        ? `<div class="notice" style="margin-bottom:14px">${icon('info')}<div class="grow">You’re looking at <strong>example data</strong> so you can see how Tempo works. It’s marked “Example” everywhere.
            <div style="margin-top:8px"><a class="btn btn-sm" href="#/settings" >Remove example data</a></div></div></div>`
        : ''
    }

    ${
      a
        ? `<a class="card resume-card" href="#/workout" aria-label="Resume ${esc(a.name)}">
            <div class="row"><div class="grow"><div class="section-title" style="color:var(--accent-text)">In progress</div>
              <div style="font-weight:750;font-size:19px;margin-top:2px">${esc(a.name)}</div>
              <div class="muted small"><span data-tick="elapsed">${fmtClock(W.elapsedMs() / 1000)}</span> · ${a.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0)} sets done${a.pausedAt ? ' · Paused' : ''}</div></div>
              <span class="btn btn-primary">${icon('play')} Resume</span></div>
          </a>`
        : `<div class="hero-start"><button class="btn btn-primary btn-lg btn-block" data-action="home-start">${icon('plus')} Start workout</button></div>`
    }

    ${
      quick.length
        ? `<section class="section" aria-labelledby="quick-h">
            <div class="section-head"><h2 class="section-title" id="quick-h">Pinned & recent routines</h2><a class="btn btn-sm btn-ghost" href="#/workout">All</a></div>
            <div class="routine-scroller">${quick
              .map(
                (r) => `<div class="card routine-card">
                  <a href="#/routine/${r.id}" style="color:inherit;text-decoration:none">
                    <div class="title">${r.pinned ? icon('pin', 'tiny-icon') + ' ' : ''}${esc(r.name)} ${r.isSample ? sampleBadge() : ''}</div>
                    <div class="small muted">${esc(routineSubline(r))}</div></a>
                  <button class="btn btn-sm" data-action="home-start-routine" data-id="${r.id}" aria-label="Start ${esc(r.name)}">${icon('play')} Start</button>
                </div>`,
              )
              .join('')}</div>
          </section>`
        : !a
          ? `<section class="section"><a class="list-row" href="#/workout"><span class="grow"><span class="title">Create a routine</span><br><span class="sub">Save workouts you repeat for one-tap starts</span></span><span class="chev">${icon('chevron')}</span></a></section>`
          : ''
    }

    ${
      isNew
        ? `<section class="section">${emptyState({
            iconName: 'dumbbell',
            title: 'Log your first workout',
            text: 'Tap Start workout, add an exercise and complete a set. Your week and progress will show up here.',
          })}</section>`
        : `
      <section class="section card" aria-labelledby="week-h">
        <h2 class="section-title" id="week-h">This week</h2>
        <div class="week" role="list">${week.days
          .map(
            (d, i) => `<div role="listitem" class="week-day ${d.count ? 'done' : ''} ${i === week.todayIdx ? 'today' : ''}"
              aria-label="${fmtDayLong(d.date)}: ${d.count ? plural(d.count, 'workout') : 'no workout'}${i === week.todayIdx ? ' (today)' : ''}">
              <span class="pip">${d.count ? icon('check') : ''}</span><span aria-hidden="true">${dayLetters[i]}</span></div>`,
          )
          .join('')}</div>
        <dl class="kv">
          <div><dt>Workouts</dt><dd>${week.count}</dd></div>
          <div><dt>Time</dt><dd>${week.count ? fmtDuration(week.durationMs) : '0 min'}</dd></div>
          <div><dt>Sets</dt><dd>${week.sets}</dd></div>
        </dl>
      </section>

      ${last ? lastWorkoutCard(last) : ''}

      ${
        highlight
          ? `<section class="section"><a class="card" href="#/progress/${highlight.exerciseId}" style="display:flex;gap:12px;align-items:center">
              <span class="empty-icon" style="margin:0;width:44px;height:44px;color:var(--accent-text);background:var(--accent-soft)">${icon('trophy')}</span>
              <span class="grow"><span class="section-title">Recent best · ${fmtDate(highlight.workout.startedAt)}</span><br>
              <strong>${esc(recordText(highlight))}</strong>${highlight.key === 'bestE1rm' ? '<br><span class="tiny muted">Estimated from your logged sets.</span>' : ''}</span>
              <span class="chev muted">${icon('chevron')}</span></a></section>`
          : ''
      }

      ${
        rec
          ? `<section class="section card" aria-labelledby="rec-h">
              <div class="section-head" style="margin-bottom:2px"><h2 class="section-title" id="rec-h">Recently worked</h2><span class="badge">Estimate</span></div>
              <p class="small muted">Based only on sets you’ve logged in the last 3 days. How you feel matters more — rest, swap or skip whenever you need.</p>
              ${
                recent.length
                  ? `<div class="recovery">${recent
                      .map((r) => `<div class="recovery-item"><strong>${r.region}</strong><span class="muted">${hoursAgoLabel(r.lastAt)}</span></div>`)
                      .join('')}</div>`
                  : '<p class="small" style="margin-top:8px">Nothing logged in the last 3 days.</p>'
              }
            </section>`
          : ''
      }`
    }`;

  return { title: 'Home', html };
}

function lastWorkoutCard(w) {
  const t = workoutTotals(w, getExercise);
  return `<section class="section" aria-labelledby="last-h">
    <div class="section-head"><h2 class="section-title" id="last-h">Last workout</h2><a class="btn btn-sm btn-ghost" href="#/history">History</a></div>
    <a class="card wk-card" href="#/log/${w.id}">
      <div class="row"><div class="grow"><div class="title">${esc(w.name)} ${w.isSample ? sampleBadge() : ''}</div>
      <div class="meta">${relativeDay(w.startedAt)} · ${fmtDuration(t.durationMs)} · ${plural(t.sets, 'set')}</div></div><span class="chev muted">${icon('chevron')}</span></div>
      <div class="exlist">${esc(w.exercises.map((e) => getExercise(e.exerciseId).name).join(', '))}</div>
    </a></section>`;
}

export const actions = {
  'home-start'() {
    startWorkoutFlow(null);
  },
  'home-start-routine'(el) {
    startWorkoutFlow(el.dataset.id);
  },
};

