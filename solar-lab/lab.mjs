import {
  DAY_MINUTES, MISSION_REAL_SECONDS, MISSION_STEPS, START_HOUR, STEP_MINUTES,
  WARNING_LEAD_MINUTES, advanceMission, batteryPercent, createMission, equipment,
  forecastOutage, measureMission, runBaseline,
} from './model.mjs';

const get = id => document.getElementById(id);
const canvas = get('battery-chart');
const chart = canvas.getContext('2d');
const buttons = Array.from(document.querySelectorAll('[data-component]'));
const integer = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const tickMs = MISSION_REAL_SECONDS * 1000 / MISSION_STEPS;
const baseline = runBaseline();
const { solar, controller, battery, inverter, fridge, tv } = equipment;
const componentInfo = {
  solar: ['Panel surya', `${solar.ratingW} Wp · Tegangan kerja nominal ${decimal.format(solar.workingV)} V DC`],
  controller: ['Pengontrol MPPT', `Masukan maks. ${controller.maxPvV} V DC · Keluaran maks. ${controller.maxOutputA} A · Efisiensi ${controller.efficiency * 100}%`],
  battery: ['Baterai', `${decimal.format(battery.nominalV)} V DC · ${battery.capacityAh} Ah · ${integer.format(battery.capacityWh)} Wh · Batas pelepasan ${battery.cutoffPercent}%`],
  inverter: ['Inverter', `${inverter.ratedW} W · ${inverter.acV} V AC · Efisiensi ${inverter.efficiency * 100}% · Daya siaga ${inverter.idleW} W`],
  fridge: ['Kulkas', `${fridge.demandW} W · Beban penting · ${inverter.acV} V AC`],
  tv: ['TV', `${tv.demandW} W · Beban yang bisa kamu atur · ${inverter.acV} V AC`],
};

let state = createMission();
let history = [state.batteryWh];
let phase = 'ready';
let selected = 'solar';
let deadline;
let timer;
let scene;
let valueNodes = [];
const warning = get('warning');
const warningShortcut = get('warning-shortcut');

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function clockAt(elapsed) {
  const minutes = (START_HOUR * 60 + Math.floor(elapsed)) % DAY_MINUTES;
  return [Math.floor(minutes / 60), minutes % 60].map(part => String(part).padStart(2, '0')).join(document.documentElement.lang === 'en' ? ':' : '.');
}

function formatDuration(minutes) {
  if (minutes === 0) return '0 menit';
  if (minutes < 1) return 'Kurang dari 1 menit';
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return [hours && `${hours} jam`, (rest || !hours) && `${rest} menit`].filter(Boolean).join(' ');
}

function watts(value) {
  return `${integer.format(value)} W`;
}

function meterValues(id, interval) {
  const totals = state.totals;
  const pvV = interval.pvPotentialW > 0 ? solar.workingV : 0;
  const acV = interval.fridgeOn ? inverter.acV : 0;
  const output = {
    solar: [pvV, pvV ? interval.solarW / pvV : 0, interval.solarW, totals.solarWh],
    controller: [controller.busV, interval.busW / controller.busV, interval.busW, totals.busWh],
    battery: [battery.nominalV, Math.abs(interval.batteryW) / battery.nominalV, Math.abs(interval.batteryW), state.batteryWh],
    inverter: [acV, acV ? interval.deliveredW / acV : 0, interval.deliveredW, totals.inverterAcWh],
    fridge: [acV, acV ? fridge.demandW / acV : 0, interval.energy.fridgeWh * 60 / STEP_MINUTES, totals.fridgeWh],
    tv: [interval.tvOn ? acV : 0, interval.tvOn ? tv.demandW / acV : 0, interval.energy.tvWh * 60 / STEP_MINUTES, totals.tvWh],
  };
  return output[id];
}

function updateInspector(interval) {
  const units = ['V', 'A', 'W', 'Wh'];
  meterValues(selected, interval).forEach((value, index) => {
    setText(valueNodes[index], `${(index < 2 ? decimal : integer).format(value)} ${units[index]}`);
  });
}

function selectComponent(id) {
  selected = id;
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.component === id)));
  setText(get('component-name'), componentInfo[id][0]);
  setText(get('component-spec'), componentInfo[id][1]);
  const values = get('component-values');
  values.replaceChildren();
  valueNodes = ['Tegangan', 'Arus', 'Daya', id === 'battery' ? 'Energi tersimpan' : 'Energi selama misi'].map(label => {
    const group = document.createElement('div');
    const term = document.createElement('dt');
    const value = document.createElement('dd');
    term.textContent = label;
    group.append(term, value);
    values.append(group);
    return value;
  });
  const interval = measureMission(state);
  updateInspector(interval);
  scene?.update(interval, selected, state.tick * STEP_MINUTES);
}

function drawChart() {
  if (!chart) return;
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const scale = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.floor(width * scale) || canvas.height !== Math.floor(height * scale)) {
    canvas.width = Math.floor(width * scale);
    canvas.height = Math.floor(height * scale);
  }
  chart.setTransform(scale, 0, 0, scale, 0, 0);
  chart.clearRect(0, 0, width, height);
  const left = 41;
  const right = width - 23;
  const top = 12;
  const bottom = height - 27;
  const x = step => left + (right - left) * step / MISSION_STEPS;
  const y = percent => bottom - (bottom - top) * percent / 100;
  chart.font = '11px system-ui';
  chart.textBaseline = 'middle';
  chart.fillStyle = '#b8c9bf';
  chart.lineWidth = 1;
  for (const level of [0, battery.cutoffPercent, 50, 100]) {
    chart.strokeStyle = level === battery.cutoffPercent ? '#ad8247' : '#344943';
    chart.setLineDash(level === battery.cutoffPercent ? [4, 4] : []);
    chart.beginPath();
    chart.moveTo(left, y(level));
    chart.lineTo(right, y(level));
    chart.stroke();
    if (level !== 0) chart.fillText(`${level}%`, 1, y(level));
  }
  chart.setLineDash([]);
  chart.textAlign = 'center';
  for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
    chart.fillText(clockAt(DAY_MINUTES * fraction), x(MISSION_STEPS * fraction), bottom + 16);
  }
  chart.textAlign = 'start';
  chart.beginPath();
  history.forEach((wh, step) => chart.lineTo(x(step), y(wh / battery.capacityWh * 100)));
  chart.lineWidth = 2;
  chart.strokeStyle = '#9be2aa';
  chart.stroke();
  chart.fillStyle = '#bbf3b9';
  chart.beginPath();
  chart.arc(x(history.length - 1), y(history.at(-1) / battery.capacityWh * 100), 3.5, 0, Math.PI * 2);
  chart.fill();
}

function updateWarning(interval, elapsed) {
  let title = '';
  let message = '';
  let tone = 'forecast';
  if (phase !== 'ready' && phase !== 'complete') {
    if (state.firstOutageMinute !== null) {
      tone = 'outage';
      title = interval.fridgeOn ? 'Kulkas kembali menyala' : 'Kulkas kehilangan daya';
      message = `Pertama padam pukul ${clockAt(state.firstOutageMinute)}. Simulasi tetap berjalan sampai pukul 06.00.`;
    } else if (state.tvOn) {
      const estimated = forecastOutage(state);
      if (estimated !== null && estimated - elapsed <= WARNING_LEAD_MINUTES) {
        title = 'Baterai diperkirakan mencapai batas minimum';
        message = `Kulkas diperkirakan padam pukul ${clockAt(estimated)} jika TV tetap menyala. Jeda misi atau matikan TV sekarang.`;
      }
    } else {
      const withTv = forecastOutage({ ...state, tvOn: true });
      if (withTv !== null && withTv - elapsed <= WARNING_LEAD_MINUTES) {
        const withoutTv = forecastOutage(state);
        tone = withoutTv === null ? 'safe' : 'forecast';
        title = withoutTv === null ? 'Kulkas diperkirakan bertahan' : 'Baterai masih menipis';
        message = withoutTv === null
          ? 'Dengan TV dimatikan, baterai diperkirakan cukup sampai pukul 06.00.'
          : `Kulkas diperkirakan padam pukul ${clockAt(withoutTv)} meski TV sudah dimatikan.`;
      }
    }
  }
  warning.dataset.tone = tone;
  setText(get('warning-title'), title);
  setText(get('warning-text'), message);
  warning.hidden = !title;
  updateWarningShortcut();
}

function updateWarningShortcut() {
  const rect = warning.getBoundingClientRect();
  warningShortcut.hidden = warning.hidden || warning.dataset.tone !== 'forecast'
    || (rect.top >= 0 && rect.bottom <= document.documentElement.clientHeight);
}

function render() {
  const interval = measureMission(state);
  const elapsed = state.tick * STEP_MINUTES;
  const hour = (START_HOUR + elapsed / 60) % 24;
  const direction = interval.batteryW;
  setText(get('mission-day'), hour < START_HOUR || phase === 'complete' ? 'Hari 2' : 'Hari 1');
  setText(get('mission-time'), clockAt(elapsed));
  setText(get('scene-period'), hour < 6 || hour >= 19 ? 'Malam' : hour < 10 ? 'Pagi' : hour < 16 ? 'Siang' : 'Sore');
  setText(get('solar-power'), watts(interval.solarW));
  setText(get('load-power'), watts(interval.demandW));
  setText(get('battery-percent'), `${batteryPercent(state.batteryWh)}%`);
  setText(get('battery-direction'), direction > 0.5 ? 'Mengisi' : direction < -0.5 ? 'Memasok daya' : 'Tidak mengalir');
  setText(get('fridge-state'), interval.fridgeOn ? 'Menyala' : 'Padam');
  get('fridge-state').dataset.power = interval.fridgeOn ? 'on' : 'off';
  setText(get('tv-state'), state.tvOn ? (interval.tvOn ? 'Menyala' : 'Kehilangan daya') : 'Dimatikan');
  setText(get('toggle-tv'), state.tvOn ? 'Matikan TV' : 'Nyalakan TV');
  setText(get('mission-state'), { ready: 'Siap mulai', running: 'Berjalan', paused: 'Dijeda', complete: 'Selesai' }[phase]);
  setText(get('run'), { ready: 'Mulai misi', running: 'Jeda', paused: 'Lanjutkan', complete: 'Misi selesai' }[phase]);
  get('mission-progress').value = state.tick;
  get('run').disabled = phase === 'complete';
  get('restart').disabled = phase === 'ready';
  get('toggle-tv').disabled = phase === 'ready' || phase === 'complete';
  updateWarning(interval, elapsed);
  updateInspector(interval);
  drawChart();
  scene?.update(interval, selected, elapsed);
}

function showResult() {
  const success = state.firstOutageMinute === null;
  const status = get('result-state');
  status.dataset.outcome = success ? 'success' : 'failure';
  setText(status, success ? 'Berhasil' : 'Gagal');
  setText(get('result-description'), success
    ? 'Kulkas tetap mendapat daya selama 24 jam.'
    : 'Kulkas sempat kehilangan daya. Coba matikan TV lebih awal pada percobaan berikutnya.');
  for (const [prefix, result] of [['player', state], ['baseline', baseline]]) {
    setText(get(`${prefix}-first`), result.firstOutageMinute === null ? 'Tidak padam' : clockAt(result.firstOutageMinute));
    setText(get(`${prefix}-outage`), formatDuration(result.outageMinutes));
    setText(get(`${prefix}-battery`), `${batteryPercent(result.batteryWh)}%`);
  }
  get('hasil').hidden = false;
  get('result-heading').focus();
}

function advance() {
  if (phase !== 'running') return;
  const now = performance.now();
  while (state.tick < MISSION_STEPS && deadline <= now + 2) {
    state = advanceMission(state);
    history.push(state.batteryWh);
    deadline += tickMs;
  }
  if (state.tick === MISSION_STEPS) {
    phase = 'complete';
    render();
    showResult();
    return;
  }
  render();
  timer = setTimeout(advance, Math.max(0, deadline - performance.now()));
}

function pause() {
  clearTimeout(timer);
  phase = 'paused';
  render();
}

function reset() {
  clearTimeout(timer);
  state = createMission();
  phase = 'ready';
  history = [state.batteryWh];
  get('hasil').hidden = true;
  render();
  get('run').focus();
}

get('run').addEventListener('click', () => {
  if (phase === 'running') {
    pause();
    return;
  }
  phase = 'running';
  deadline = performance.now() + tickMs;
  render();
  timer = setTimeout(advance, tickMs);
});
get('toggle-tv').addEventListener('click', () => {
  state = { ...state, tvOn: !state.tvOn };
  render();
});
get('restart').addEventListener('click', reset);
get('retry').addEventListener('click', reset);
warningShortcut.addEventListener('click', () => get('warning-title').focus());
window.addEventListener('scroll', updateWarningShortcut, { passive: true });
window.addEventListener('resize', updateWarningShortcut);
buttons.forEach(button => button.addEventListener('click', () => selectComponent(button.dataset.component)));
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'running') pause();
});
new ResizeObserver(drawChart).observe(canvas);
selectComponent(selected);
render();

const stage = get('diorama');
import('./diorama.mjs').then(({ createDiorama }) => {
  scene = createDiorama(stage, get('scene-canvas'), selectComponent);
  stage.dataset.renderer = '3d';
  get('scene-fallback').hidden = true;
  render();
}).catch(() => {
  stage.dataset.renderer = 'fallback';
});
