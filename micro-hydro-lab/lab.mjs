import {
  advanceMission, createMission, evaluateGate, GATES, MISSION_MINUTES, MISSION_REAL_SECONDS,
  phaseAt, runBaseline, START_MINUTE, STEP_MINUTES, TARGET_RIVER_LPS,
} from './model.mjs';

const get = id => document.getElementById(id);
const decimal = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const tickMs = MISSION_REAL_SECONDS * 1000 * STEP_MINUTES / MISSION_MINUTES;
const baseline = runBaseline();
const controls = get('controls');
const playButton = get('play');
const gateInputs = document.querySelectorAll('input[name="gate"]');
const displayModes = {
  ready: ['Siap mulai', 'Mulai misi'],
  paused: ['Dijeda', 'Lanjutkan'],
  running: ['Berjalan', 'Jeda'],
  complete: ['Selesai', 'Misi selesai'],
};
const introduction = '24 jam simulasi · sekitar 4 menit bermain. Simulasi dijeda setiap kali kondisi berubah.';

let mission = createMission();
let mode = 'ready';
let activeGate = 'medium';
let nextGate = activeGate;
let phaseNote = introduction;
let actionVisible = true;
let timer;
let deadline;
let remainingMs = tickMs;
let scene;

function write(id, value) {
  const element = get(id);
  if (element.textContent !== value) element.textContent = value;
}

function timeAt(minute) {
  const clockMinute = (START_MINUTE + minute) % MISSION_MINUTES;
  return [Math.floor(clockMinute / 60), clockMinute % 60].map(n => String(n).padStart(2, '0')).join(document.documentElement.lang === 'en' ? ':' : '.');
}

function duration(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} jam`, (rest || !hours) && `${rest} menit`].filter(Boolean).join(' ');
}

function describeChange(previous, next) {
  const flowDirection = next.inflowLps > previous.inflowLps ? 'naik' : 'turun';
  if (document.documentElement.lang === 'en') return `River flow changed from ${previous.inflowLps} to ${next.inflowLps} L/s. Village demand is now ${kw(next.demandW)} kW.`;
  return `Debit sungai ${flowDirection} dari ${previous.inflowLps} ke ${next.inflowLps} L/s. Kebutuhan desa kini ${kw(next.demandW)} kW.`;
}

const kw = powerW => decimal.format(powerW / 1000);
const flow = litersPerSecond => `${litersPerSecond} L/s`;
const reviewing = () => mode === 'paused' || (mode === 'ready' && nextGate !== activeGate);

function addEvent(minute, message) {
  const item = document.createElement('li');
  item.textContent = `${minute >= MISSION_MINUTES - START_MINUTE ? 'Hari 2' : 'Hari 1'} · ${timeAt(minute)} · ${message}`;
  get('events').prepend(item);
  get('no-events').hidden = true;
}

function renderQuickControls() {
  get('quick-controls').hidden = actionVisible || (mode !== 'running' && mode !== 'paused');
  write('quick-status', mode === 'paused' ? `${timeAt(mission.minute)} · Dijeda` : `${timeAt(mission.minute)} · Misi berjalan`);
}

function renderWarnings(interval, isReviewing) {
  const { riverBelowTarget, powerShortfallW, riverLps, powerW, demandW } = interval;
  get('river-warning').hidden = !isReviewing || !riverBelowTarget;
  get('power-warning').hidden = !isReviewing || powerShortfallW === 0;
  write('river-warning', isReviewing && riverBelowTarget
    ? `Debit tersisa ${flow(riverLps)}, di bawah target ${flow(TARGET_RIVER_LPS)}. Jika dilanjutkan, durasi di bawah target akan dicatat.`
    : '');
  write('power-warning', isReviewing && powerShortfallW > 0
    ? `Daya tersedia ${kw(powerW)} kW, kebutuhan desa ${kw(demandW)} kW. Jika dilanjutkan, durasi kekurangan daya akan dicatat.`
    : '');
}

function render() {
  const phase = phaseAt(mission.minute);
  const interval = evaluateGate(phase, activeGate);
  const isReviewing = reviewing();
  const view = isReviewing ? evaluateGate(phase, nextGate) : interval;
  const time = timeAt(mission.minute);

  write('clock', time);
  get('clock').dateTime = time.replace('.', ':');
  write('day', mission.minute >= MISSION_MINUTES - START_MINUTE ? 'Hari 2' : 'Hari 1');
  write('power', kw(view.powerW));
  write('demand', ` / ${kw(view.demandW)} kW`);
  write('river', String(view.riverLps));
  get('power-indicator').toggleAttribute('data-alert', view.powerShortfallW > 0);
  get('river-indicator').toggleAttribute('data-alert', view.riverBelowTarget);
  write('power-status', view.powerShortfallW > 0 ? 'Kekurangan daya' : 'Kebutuhan terpenuhi');
  write('river-status', view.riverBelowTarget ? 'Debit di bawah target' : 'Target terpenuhi');

  controls.dataset.mode = mode;
  write('mode', displayModes[mode][0]);
  write('play', displayModes[mode][1]);
  get('progress').value = mission.minute;
  write('phase-note', mode === 'running' ? phase.label : phaseNote);
  write('active-gate', GATES[activeGate].label);
  write('next-gate', GATES[nextGate].label);
  get('next-gate-row').hidden = !isReviewing;
  for (const input of gateInputs) input.checked = input.value === nextGate;

  get('preview').hidden = !isReviewing;
  write('preview-power', `${kw(view.powerW)} / ${kw(view.demandW)} kW`);
  write('preview-river', `${view.riverLps} / ${TARGET_RIVER_LPS} L/s`);
  get('preview-power').toggleAttribute('data-alert', view.powerShortfallW > 0);
  get('preview-river').toggleAttribute('data-alert', view.riverBelowTarget);
  renderWarnings(view, isReviewing);
  write('power-duration', duration(mission.powerMinutes));
  write('river-duration', duration(mission.riverMinutes));

  write('inflow', flow(view.inflowLps));
  write('turbine', flow(view.turbineLps));
  write('diagram-inflow', flow(view.inflowLps));
  write('diagram-river', flow(view.riverLps));
  write('diagram-turbine', flow(view.turbineLps));
  scene?.update(view, mode, mission.minute);
  renderQuickControls();
}

function showResult() {
  const issues = [];
  if (mission.powerMinutes > 0) issues.push(`kekurangan listrik selama ${duration(mission.powerMinutes)}`);
  if (mission.riverMinutes > 0) issues.push(`debit di bawah 18 L/s selama ${duration(mission.riverMinutes)}`);
  write('outcome', issues.length ? 'Gagal' : 'Berhasil');
  get('outcome').toggleAttribute('data-alert', issues.length > 0);
  write('result-summary', issues.length
    ? `Misi selesai pukul 06.00 dengan ${issues.join(' dan ')}.`
    : 'Listrik desa terpenuhi dan debit sungai terjaga sepanjang 24 jam.');
  for (const [prefix, result] of [['your', mission], ['base', baseline]]) {
    write(`${prefix}-power`, duration(result.powerMinutes));
    write(`${prefix}-river`, duration(result.riverMinutes));
    write(`${prefix}-min`, flow(result.minRiverLps));
    write(`${prefix}-energy`, result.unmetWh === 0 ? '0 kWh' : `${kw(result.unmetWh)} kWh`);
  }
  get('mission').hidden = true;
  get('hasil').hidden = false;
  get('result-title').focus();
}

function scoreStep() {
  const previous = mission;
  mission = advanceMission(mission, activeGate);
  const { powerShortfallW, riverBelowTarget, riverLps } = mission.last;
  if (riverBelowTarget !== Boolean(previous.last?.riverBelowTarget)) {
    addEvent(previous.minute, riverBelowTarget ? `Debit di bawah target (${flow(riverLps)})` : 'Debit kembali memenuhi target');
  }
  if ((powerShortfallW > 0) !== (previous.last?.powerShortfallW > 0)) {
    addEvent(previous.minute, powerShortfallW > 0 ? `Kekurangan daya (${kw(powerShortfallW)} kW)` : 'Kebutuhan listrik kembali terpenuhi');
  }
}

function tick() {
  if (mode !== 'running') return;
  while (performance.now() >= deadline) {
    const previousPhase = phaseAt(mission.minute);
    scoreStep();
    if (mission.minute === MISSION_MINUTES) {
      mode = 'complete';
      addEvent(mission.minute, 'Misi selesai');
      render();
      showResult();
      return;
    }

    const nextPhase = phaseAt(mission.minute);
    if (previousPhase !== nextPhase) {
      mode = 'paused';
      remainingMs = tickMs;
      phaseNote = describeChange(previousPhase, nextPhase);
      addEvent(mission.minute, phaseNote);
      write('phase-announcement', `${timeAt(mission.minute)}. Misi dijeda. ${phaseNote} Tinjau pintu air sebelum melanjutkan.`);
      render();
      return;
    }
    deadline += tickMs;
  }
  render();
  timer = setTimeout(tick, Math.max(0, deadline - performance.now()));
}

function pause(note) {
  clearTimeout(timer);
  remainingMs = Math.min(tickMs, Math.max(0, deadline - performance.now()));
  mode = 'paused';
  phaseNote = note;
  render();
}

function togglePlay() {
  if (mode === 'running') {
    pause('Misi dijeda. Tinjau bukaan pintu sebelum melanjutkan.');
    return;
  }
  if (mode === 'ready') {
    addEvent(mission.minute, `Misi dimulai dengan bukaan ${GATES[nextGate].label}`);
  } else if (activeGate !== nextGate) {
    addEvent(mission.minute, `Bukaan ${GATES[activeGate].label} → ${GATES[nextGate].label}`);
  }
  activeGate = nextGate;
  mode = 'running';
  write('phase-announcement', '');
  deadline = performance.now() + remainingMs;
  timer = setTimeout(tick, remainingMs);
  render();
}

function reset() {
  mission = createMission();
  mode = 'ready';
  activeGate = nextGate = 'medium';
  phaseNote = introduction;
  remainingMs = tickMs;
  write('phase-announcement', '');
  get('events').replaceChildren();
  get('no-events').hidden = false;
  get('history').open = false;
  get('hasil').hidden = true;
  get('mission').hidden = false;
  render();
  playButton.focus();
}

playButton.addEventListener('click', togglePlay);
for (const input of gateInputs) {
  input.addEventListener('change', () => {
    nextGate = input.value;
    if (mode === 'running') pause('Bukaan baru akan diterapkan setelah misi dilanjutkan.');
    else render();
  });
}
get('retry').addEventListener('click', reset);
get('show-history').addEventListener('click', () => {
  get('history').open = true;
  get('history').querySelector('summary').focus();
});
get('review').addEventListener('click', () => {
  if (mode === 'running') pause('Misi dijeda. Tinjau bukaan pintu sebelum melanjutkan.');
  controls.scrollIntoView({ block: 'start' });
  document.querySelector('input[name="gate"]:checked').focus({ preventScroll: true });
});
new IntersectionObserver(([entry]) => {
  actionVisible = entry.isIntersecting && entry.intersectionRatio >= 0.9;
  renderQuickControls();
}, { threshold: [0, 0.9, 1] }).observe(playButton);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'running') pause('Misi dijeda saat kamu meninggalkan tab. Lanjutkan saat siap.');
});
render();

const switchView = get('switch-view');
import('./diorama.mjs').then(({ createDiorama }) => {
  scene = createDiorama(get('stage'), get('scene-canvas'), (use3D, available) => {
    switchView.hidden = !available;
    write('switch-view', use3D ? 'Tampilan 2D' : 'Tampilan 3D');
  });
  switchView.addEventListener('click', () => scene.toggleView());
  render();
}).catch(error => {
  console.info('Micro Hydro Lab menampilkan diagram 2D.', error.message);
});
