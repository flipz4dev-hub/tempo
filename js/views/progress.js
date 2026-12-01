// Exercise progress: time range, metric, chart, records and recent sessions.

import { state, getExercise } from '../state.js';
import { exerciseSessions, metricsFor, personalRecords } from '../stats.js';
import { esc, fmtDate, fmtWeight, fmtNum, fmtClock, fmtDistance, toDisplayWeight, toDisplayDistance, weightUnit, distanceUnit, plural } from '../util.js';
import { icon, emptyState, segmented, lineChart } from '../ui.js';
import { setSummary } from './workout.js';
import { MUSCLES, EQUIPMENT } from '../library.js';
import { navigate } from '../app.js';

const view = { range: '3m', metric: {} };
const RANGES = [
  { value: '1m', label: '1M', days: 31 },
  { value: '3m', label: '3M', days: 92 },
  { value: '6m', label: '6M', days: 183 },
  { value: '1y', label: '1Y', days: 366 },
  { value: 'all', label: 'All', days: Infinity },
];

function formatter(key) {
  const u = state.settings.units;
  if (['bestE1rm', 'topWeight', 'volume'].includes(key))
    return (kg, axis) => {
      const v = toDisplayWeight(kg, u);
      return axis ? fmtNum(Math.round(v)) : key === 'volume' ? `${Math.round(v).toLocaleString('en-GB')} ${weightUnit(u)}` : `${fmtNum(v)} ${weightUnit(u)}`;
    };
  if (key === 'maxDuration') return (s) => fmtClock(s);
  if (key === 'maxDistance') return (m, axis) => (axis ? fmtNum(toDisplayDistance(m, u), 1) : `${fmtNum(toDisplayDistance(m, u), 2)} ${distanceUnit(u)}`);
  return (n, axis) => (axis ? fmtNum(Math.round(n)) : `${Math.round(n)} reps`);
}

// For charts, keep stored units but scale the y-values to display units first
// so the axis ticks are round numbers in kg or lb.
function displayValue(key, v) {
  const u = state.settings.units;
  if (['bestE1rm', 'topWeight', 'volume'].includes(key)) return toDisplayWeight(v, u);
  if (key === 'maxDistance') return toDisplayDistance(v, u);
  return v;
}
function displayFormatter(key) {
  const u = state.settings.units;
  if (['bestE1rm', 'topWeight'].includes(key)) return (v, axis) => (axis ? fmtNum(v, 1) : `${fmtNum(v)} ${weightUnit(u)}`);
  if (key === 'volume') return (v, axis) => (axis ? fmtNum(v, 0) : `${Math.round(v).toLocaleString('en-GB')} ${weightUnit(u)}`);
  if (key === 'maxDistance') return (v, axis) => (axis ? fmtNum(v, 1) : `${fmtNum(v, 2)} ${distanceUnit(u)}`);
  if (key === 'maxDuration') return (v) => fmtClock(v);
  return (v, axis) => (axis ? fmtNum(v, 1) : `${Math.round(v)} reps`);
}

export function render({ exerciseId }) {
  const ex = getExercise(exerciseId);
  const all = exerciseSessions(exerciseId, state.workouts);
  const metrics = metricsFor(ex);
  const metricKey = metrics.find((m) => m.key === view.metric[exerciseId])?.key || metrics[0].key;
  const metric = metrics.find((m) => m.key === metricKey);
  const range = RANGES.find((r) => r.value === view.range);
  const since = Date.now() - range.days * 86400000;
  const sessions = all.filter((s) => s.date >= since && s[metricKey] > 0);
  const fmt = formatter(metricKey);
  const recs = personalRecords(all, ex);
  const u = state.settings.units;

  const head = `<header class="topbar">
      <a class="icon-btn" href="#/history?tab=exercises" aria-label="Back to logged exercises">${icon('back')}</a>
      <h1 class="topbar-title sm">${esc(ex.name)}</h1>
    </header>
    <p class="muted small">${esc([ex.primary.map((m) => MUSCLES[m]).join(', '), EQUIPMENT[ex.equipment]].filter(Boolean).join(' · '))}</p>`;

  if (!all.length) {
    return {
      title: ex.name,
      html: `${head}${emptyState({
        iconName: 'chart',
        title: 'No sessions logged yet',
        text: 'Progress appears once you’ve logged this exercise in a couple of workouts.',
      })}`,
    };
  }

  let chart;
  if (sessions.length >= 2) {
    chart = lineChart({
      points: sessions.map((s) => ({ x: s.date, y: displayValue(metricKey, s[metricKey]) })),
      format: displayFormatter(metricKey),
      label: metric.label,
    });
    const first = sessions[0][metricKey];
    const lastV = sessions[sessions.length - 1][metricKey];
    const diff = lastV - first;
    chart =
      `<p class="small" style="margin-bottom:10px">${
        sessions.length < 4 ? `<span class="badge">Early trend</span> Only ${sessions.length} sessions in this period. ` : ''
      }${diff === 0 ? 'Level with' : diff > 0 ? `Up ${esc(fmt(Math.abs(diff)))} from` : `${esc(fmt(Math.abs(diff)))} below`} your first session in this period.</p>` + chart;
  } else {
    chart = `<div class="empty" style="padding:20px 8px">
      <div class="empty-icon">${icon('chart')}</div>
      <h3 class="empty-title">Not enough data for a trend</h3>
      <p class="empty-text">${sessions.length ? '1 session' : 'No sessions'} with ${esc(metric.label.toLowerCase())} in this period. A chart appears after 2 or more.${
        range.value !== 'all' ? '' : ''
      }</p>
      ${range.value !== 'all' ? '<button class="btn btn-sm" data-action="p-range" data-value="all">Show all time</button>' : ''}
    </div>`;
  }

  const recValue = (r) =>
    r.key === 'topWeight' ? `${fmtWeight(r.value, u)} × ${r.session.topWeightReps}` :
    r.key === 'bestE1rm' ? `${fmtWeight(r.value, u)}` :
    r.key === 'volume' ? `${Math.round(toDisplayWeight(r.value, u)).toLocaleString('en-GB')} ${weightUnit(u)}` :
    r.key === 'maxDuration' ? fmtClock(r.value) :
    r.key === 'maxDistance' ? fmtDistance(r.value, u) : `${r.value} reps`;

  return {
    title: ex.name,
    html: `${head}
      <div class="section" style="margin-top:14px">${segmented('p-range', RANGES, view.range, 'Time range')}</div>
      ${metrics.length > 1 ? `<div style="margin-top:8px">${segmented('p-metric', metrics.map((m) => ({ value: m.key, label: m.short || m.label })), metricKey, 'Measure')}</div>` : ''}
      <section class="card section" aria-label="${esc(metric.label)} chart">
        <h2 class="section-title" style="margin-bottom:8px">${esc(metric.label)}</h2>
        ${chart}
        ${metricKey === 'bestE1rm' ? '<p class="tiny muted" style="margin-top:8px">Estimated 1RM uses the Epley formula on your best set of 1–12 reps each session. It’s a rough guide for spotting trends, not a target to test.</p>' : ''}
        ${metricKey === 'volume' ? '<p class="tiny muted" style="margin-top:8px">Volume = weight × reps across all sets of this exercise in a session.</p>' : ''}
      </section>
      <section class="section">
        <h2 class="section-title" style="margin-bottom:10px">Personal records</h2>
        ${
          recs.length && all.length >= 1
            ? `<ul class="list">${recs
                .map(
                  (r) => `<li><a class="list-row" href="#/log/${r.session.workoutId}">
                    <span class="grow"><span class="sub">${esc(r.label)}${r.key === 'bestE1rm' ? ' (estimate)' : ''}</span><br><span class="title num">${esc(recValue(r))}</span></span>
                    <span class="sub">${fmtDate(r.session.date)}</span><span class="chev">${icon('chevron')}</span></a></li>`,
                )
                .join('')}</ul>`
            : '<p class="small muted">No records yet.</p>'
        }
        ${all.length === 1 ? '<p class="tiny muted" style="margin-top:8px">Based on a single session so far.</p>' : ''}
      </section>
      <section class="section">
        <h2 class="section-title" style="margin-bottom:10px">Recent sessions</h2>
        <ul class="list">${[...all]
          .reverse()
          .slice(0, 6)
          .map(
            (s) => `<li><a class="list-row" href="#/log/${s.workoutId}"><span class="grow"><span class="title">${fmtDate(s.date)}</span><br>
              <span class="sub num">${esc(s.sets.map((x) => setSummary(x, ex, u, true)).join(', '))}</span></span><span class="chev">${icon('chevron')}</span></a></li>`,
          )
          .join('')}</ul>
        <p class="tiny muted" style="margin-top:8px">${plural(all.length, 'session')} logged in total.</p>
      </section>`,
  };
}

export const actions = {
  'p-range'(el) {
    view.range = el.dataset.value;
    navigate(location.hash.slice(1));
  },
  'p-metric'(el) {
    const id = decodeURIComponent(location.hash.split('/')[2]);
    view.metric[id] = el.dataset.value;
    navigate(location.hash.slice(1));
  },
};
