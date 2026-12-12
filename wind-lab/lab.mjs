import {
  DAY_MINUTES, MISSION_REAL_SECONDS, MISSION_STEPS, START_MINUTE, STEP_MINUTES,
  advanceMission, batteryPercent, createMission, equipment, measureMission, runBaseline, setPump, windAt,
} from './model.mjs';

const get = id => document.getElementById(id);
const { turbine, controller, battery, inverter, lamp, pump, tank } = equipment;
const integer = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const windNumber = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const tickMs = MISSION_REAL_SECONDS * 1000 / MISSION_STEPS;
const baseline = runBaseline();
const chartCanvas = get('history-chart');
const chart = chartCanvas.getContext('2d');
const historyPanel = get('history');
const componentButtons = Array.from(document.querySelectorAll('[data-component]'));
const names = {
  turbine: 'Turbin dan generator', controller: 'Kontroler angin', battery: 'Baterai', inverter: 'Inverter',
  lamp: 'Lampu penanda', pump: 'Pompa air', tank: 'Tangki air',
};
const phases = {
  ready: ['Siap mulai', 'Mulai misi'], running: ['Berjalan', 'Jeda'],
  paused: ['Dijeda', 'Lanjutkan'], complete: ['Selesai', 'Misi selesai'],
};

let mission = createMission();
let samples = [{ speed: windAt(0), wh: mission.batteryWh }];
let phase = 'ready';
let selected = 'turbine';
let meterValues = [];
let controlVisible = true;
let timer;
let deadline;
let remainingMs = tickMs;
let scene;

function write(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

function clockAt(elapsed) {
  const minutes = (START_MINUTE + Math.floor(elapsed)) % DAY_MINUTES;
  return [Math.floor(minutes / 60), minutes % 60].map(part => String(part).padStart(2, '0')).join(document.documentElement.lang === 'en' ? ':' : '.');
}

function duration(minutes) {
  if (minutes === 0) return '0 menit';
  if (minutes < 1) return 'Kurang dari 1 menit';
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return [hours && `${hours} jam`, (rest || !hours) && `${rest} menit`].filter(Boolean).join(' ');
}

const watts = power => `${integer.format(power)} W`;
const wholeLiters = liters => integer.format(Math.floor(liters));
const water = liters => `${wholeLiters(liters)} / ${tank.targetLiters} L`;
const wh = energy => `${decimal.format(energy)} Wh`;
const percent = (energy, formatter = integer) => `${formatter.format(batteryPercent(energy))}%`;

function meterFor(interval) {
  const observed = phase === 'paused' && mission.last ? mission.last : interval;
  const { generatorWh, busWh, lampWh, pumpWh, curtailedWh } = mission.totals;
  const lampW = observed.energy.lampWh * 60 / STEP_MINUTES;
  const pumpW = observed.energy.pumpWh * 60 / STEP_MINUTES;
  return {
    turbine: [`${turbine.ratedW} W pada ${turbine.ratedSpeed} m/s · Mulai ${turbine.cutIn} m/s · Proteksi ${turbine.cutOut} m/s`,
      ['Angin', `${windNumber.format(interval.speed)} m/s`], ['Daya tersedia', watts(interval.generatorW)], ['Energi dihasilkan', wh(generatorWh)]],
    controller: [`Bus ${controller.busV} V DC · Efisiensi ${controller.efficiency * 100}%`,
      ['Daya masuk bus DC', watts(observed.busW)], ['Energi tersalur', wh(busWh)], ['Potensi tak terpakai', wh(curtailedWh)]],
    battery: [`${battery.capacityWh} Wh · Batas pelepasan ${battery.cutoffPercent}%`,
      ['Energi tersimpan', wh(mission.batteryWh)], ['Daya di bus DC', watts(Math.abs(observed.batteryW))], ['Sisa baterai', percent(mission.batteryWh)]],
    inverter: [`${inverter.ratedW} W · ${inverter.acV} V AC · Efisiensi ${inverter.efficiency * 100}%`,
      ['Daya keluar', watts(lampW + pumpW)], ['Daya tetap', watts(observed.lampOn ? inverter.idleW : 0)],
      ['Energi tersalur', wh(lampWh + pumpWh)]],
    lamp: [`${lamp.demandW} W · Beban prioritas sepanjang misi`,
      ['Daya diterima', watts(lampW)], ['Energi diterima', wh(lampWh)], ['Durasi padam', duration(mission.outageMinutes)]],
    pump: [`${pump.demandW} W · Debit ${pump.litersPerMinute} L per menit saat bekerja`,
      ['Daya diterima', watts(pumpW)], ['Energi diterima', wh(pumpWh)], ['Air yang dipompa', water(mission.liters)]],
    tank: [`Target pengisian ${tank.targetLiters} L`,
      ['Isi sekarang', water(mission.liters)], ['Sisa target', `${integer.format(Math.ceil(tank.targetLiters - mission.liters))} L`]],
  }[selected];
}

function updateMeter(interval) {
  meterFor(interval).slice(1).forEach(([, value], index) => write(meterValues[index], value));
}

function selectComponent(id) {
  selected = id;
  const interval = measureMission(mission);
  const [spec, ...rows] = meterFor(interval);
  write(get('component-name'), names[id]);
  write(get('component-spec'), spec);
  componentButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.component === id)));
  const meter = get('component-values');
  meter.replaceChildren();
  meterValues = rows.map(([label, value]) => {
    const pair = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    pair.append(term, detail);
    meter.append(pair);
    return detail;
  });
  updateScene(interval);
}

function addEvent(elapsed, text) {
  const line = document.createElement('li');
  const time = document.createElement('time');
  time.textContent = clockAt(elapsed);
  line.append(time, document.createTextNode(text));
  get('events').append(line);
  get('no-events').hidden = true;
}

function drawHistory() {
  if (!chart || !historyPanel.open) return;
  const { width, height } = chartCanvas.getBoundingClientRect();
  if (!width || !height) return;
  const scale = Math.min(devicePixelRatio, 2);
  if (chartCanvas.width !== Math.floor(width * scale) || chartCanvas.height !== Math.floor(height * scale)) {
    chartCanvas.width = Math.floor(width * scale);
    chartCanvas.height = Math.floor(height * scale);
  }
  chart.setTransform(scale, 0, 0, scale, 0, 0);
  chart.clearRect(0, 0, width, height);
  const left = 28;
  const right = width - 32;
  const top = 13;
  const bottom = height - 27;
  const x = tick => left + (right - left) * tick / MISSION_STEPS;
  const y = ratio => bottom - (bottom - top) * ratio;
  chart.font = '11px system-ui';
  chart.textBaseline = 'middle';
  chart.lineWidth = 1;
  chart.strokeStyle = '#2e5062';
  for (const ratio of [0, 0.5, 1]) {
    chart.beginPath();
    chart.moveTo(left, y(ratio));
    chart.lineTo(right, y(ratio));
    chart.stroke();
    chart.fillStyle = '#8bdaf0';
    chart.textAlign = 'left';
    chart.fillText(String(ratio * 20), 3, y(ratio));
    chart.fillStyle = '#f7d382';
    chart.textAlign = 'right';
    chart.fillText(String(ratio * 100), width - 2, y(ratio));
  }
  chart.fillStyle = '#aec4cf';
  chart.textAlign = 'center';
  for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
    chart.fillText(clockAt(DAY_MINUTES * fraction), x(MISSION_STEPS * fraction), bottom + 16);
  }
  for (const [metric, max, color] of [['speed', 20, '#8bdaf0'], ['wh', battery.capacityWh, '#f7d382']]) {
    chart.beginPath();
    chart.lineWidth = 2;
    chart.strokeStyle = color;
    samples.forEach((entry, tick) => {
      if (tick && metric === 'speed') chart.lineTo(x(tick), y(samples[tick - 1][metric] / max));
      chart.lineTo(x(tick), y(entry[metric] / max));
    });
    chart.stroke();
    chart.fillStyle = color;
    chart.beginPath();
    chart.arc(x(samples.length - 1), y(samples.at(-1)[metric] / max), 3, 0, Math.PI * 2);
    chart.fill();
  }
}

function hintFor(view) {
  if (phase === 'ready') return ['normal', 'Pilih waktu dengan daya angin yang cukup untuk mengisi tangki.'];
  if (phase === 'complete') return ['normal', 'Misi berakhir pukul 06.00. Lihat hasil percobaanmu di bawah.'];
  if (!view.lampOn) return ['danger', `Lampu padam sejak pukul ${clockAt(mission.firstOutageMinute ?? view.firstOutageMinute)}. Misi tetap berjalan sampai pagi.`];
  if (mission.pumpMode === 'held') return ['warning', 'Pompa tertahan karena daya kurang. Lampu mendapat prioritas.'];
  if (view.protected) return ['warning', 'Turbin berhenti karena angin kuat. Baterai memasok beban yang tersedia.'];
  if (phase === 'paused' && mission.pumpMode === 'on') return ['normal', 'Pilihan pompa berlaku saat kamu menekan Lanjutkan.'];
  if (mission.liters >= tank.targetLiters) return ['good', 'Tangki penuh. Jaga lampu tetap menyala sampai pukul 06.00.'];
  if (view.pumpUsesBattery) return ['warning', 'Pompa sedang memakai cadangan baterai. Perhatikan sisa daya untuk lampu.'];
  if (view.windCanRunPump && mission.pumpMode === 'off') return ['good', 'Angin cukup untuk menjalankan pompa.'];
  if (view.pumpOn) return ['good', 'Pompa mengisi tangki dengan daya angin.'];
  return ['normal', 'Daya angin rendah. Simpan baterai untuk lampu atau gunakan sebagian untuk pompa.'];
}

function updateQuickControls() {
  get('quick-controls').hidden = controlVisible || phase === 'ready' || phase === 'complete';
}

function updateScene(view) {
  const observed = phase === 'paused' && mission.last ? mission.last : view;
  scene?.update({ ...view, lampOn: observed.lampOn, pumpOn: observed.pumpOn }, mission, phase, selected);
}

function render() {
  const view = measureMission(mission);
  const elapsed = mission.tick * STEP_MINUTES;
  const minuteOfDay = (START_MINUTE + elapsed) % DAY_MINUTES;
  const full = mission.liters >= tank.targetLiters;
  const active = phase === 'running' || phase === 'paused';
  const pumpOn = active && mission.pumpMode === 'on';
  const pumpStatus = full ? `Tangki penuh · ${tank.targetLiters} L` : mission.pumpMode === 'held' ? 'Tertahan · daya kurang'
    : pumpOn ? (phase === 'paused' ? 'Dipilih · mulai saat lanjut' : 'Mengisi tangki') : 'Mati';
  const lampStatus = view.lampOn ? 'Menyala' : 'Padam';
  const pumpLabel = pumpOn ? 'Matikan pompa' : mission.pumpMode === 'held' ? 'Nyalakan kembali' : 'Nyalakan pompa';
  write(get('clock'), clockAt(elapsed));
  write(get('day'), START_MINUTE + elapsed >= DAY_MINUTES ? 'Hari 2' : 'Hari 1');
  write(get('wind'), `${windNumber.format(view.speed)} m/s`);
  write(get('generation'), watts(view.generatorW));
  write(get('turbine-status'), view.protected ? 'Proteksi aktif' : view.generatorW > 0 ? 'Berproduksi' : 'Angin lemah');
  write(get('charge'), percent(mission.batteryWh));
  const batteryFlow = phase === 'paused' && mission.last ? mission.last.batteryW : view.batteryW;
  write(get('battery-status'), batteryFlow > 0.05 ? 'Mengisi' : batteryFlow < -0.05 ? 'Memasok daya'
    : mission.batteryWh >= battery.capacityWh - 0.01 ? 'Penuh' : 'Siaga');
  write(get('volume'), wholeLiters(mission.liters));
  write(get('scene-period'), minuteOfDay < 6 * 60 || minuteOfDay >= 18 * 60 ? 'Malam'
    : minuteOfDay < 10 * 60 ? 'Pagi' : minuteOfDay < 15 * 60 ? 'Siang' : 'Sore');
  write(get('lamp-status'), lampStatus);
  get('lamp-status').dataset.condition = view.lampOn ? 'good' : 'danger';
  write(get('pump-status'), pumpStatus);
  get('pump-status').dataset.condition = mission.pumpMode === 'held' ? 'warning' : full || pumpOn ? 'good' : '';
  write(get('phase'), phases[phase][0]);
  for (const id of ['play', 'quick-play']) {
    const button = get(id);
    write(button, phases[phase][1]);
    button.disabled = phase === 'complete';
    button.classList.toggle('primary', phase === 'ready');
  }
  for (const id of ['pump', 'quick-pump']) {
    const button = get(id);
    write(button, full ? 'Tangki penuh' : pumpLabel);
    button.disabled = !active || full || (!pumpOn && !view.canStartPump);
  }
  write(get('quick-status'), `Lampu ${lampStatus.toLowerCase()} · Tangki ${water(mission.liters)}`);
  const [tone, hint] = hintFor(view);
  get('hint').dataset.tone = tone;
  write(get('hint'), hint);
  get('tank-progress').value = mission.liters;
  get('mission-progress').value = mission.tick;
  get('restart').hidden = !active;
  document.body.dataset.active = String(active);
  updateQuickControls();
  updateMeter(view);
  drawHistory();
  updateScene(view);
}

function showResult() {
  const full = mission.liters >= tank.targetLiters;
  const outages = mission.outageMinutes > 0;
  const success = full && !outages;
  write(get('outcome'), success ? 'Berhasil' : 'Gagal');
  get('outcome').dataset.condition = success ? 'good' : 'danger';
  const light = outages ? `Lampu pertama padam pukul ${clockAt(mission.firstOutageMinute)} selama total ${duration(mission.outageMinutes)}.`
    : 'Lampu menyala sepanjang 24 jam.';
  write(get('result-summary'), `${light} ${full ? 'Tangki mencapai target 600 L.' : `Tangki terisi ${water(mission.liters)}.`}`);
  for (const [prefix, result] of [['your', mission], ['night', baseline]]) {
    write(get(`${prefix}-outage`), duration(result.outageMinutes));
    write(get(`${prefix}-water`), water(result.liters));
    write(get(`${prefix}-battery`), `${percent(result.batteryWh, decimal)} · ${wh(result.batteryWh)}`);
  }
  get('hasil').hidden = false;
  get('result-title').focus();
}

function advance() {
  if (phase !== 'running') return;
  const now = performance.now();
  while (mission.tick < MISSION_STEPS && deadline <= now + 2) {
    const previous = mission;
    mission = advanceMission(mission);
    const elapsed = previous.tick * STEP_MINUTES;
    if (previous.protected !== mission.protected) {
      addEvent(elapsed, mission.protected ? 'Proteksi turbin aktif' : 'Turbin kembali berproduksi');
    }
    if (previous.pumpMode === 'on' && mission.pumpMode === 'held') addEvent(elapsed, 'Pompa tertahan karena daya kurang');
    if (previous.liters < tank.targetLiters && mission.liters >= tank.targetLiters) addEvent(elapsed + STEP_MINUTES, 'Tangki penuh');
    if (previous.firstOutageMinute === null && mission.firstOutageMinute !== null) addEvent(mission.firstOutageMinute, 'Lampu pertama padam');
    samples.push({ speed: windAt(mission.tick * STEP_MINUTES), wh: mission.batteryWh });
    deadline += tickMs;
  }
  if (mission.tick === MISSION_STEPS) {
    phase = 'complete';
    render();
    showResult();
    return;
  }
  render();
  timer = setTimeout(advance, Math.max(0, deadline - performance.now()));
}

function play() {
  if (phase === 'running') {
    clearTimeout(timer);
    remainingMs = Math.min(tickMs, Math.max(0, deadline - performance.now()));
    phase = 'paused';
  } else {
    phase = 'running';
    deadline = performance.now() + remainingMs;
    timer = setTimeout(advance, remainingMs);
  }
  render();
}

function togglePump() {
  mission = setPump(mission, mission.pumpMode !== 'on');
  render();
}

function reset() {
  clearTimeout(timer);
  phase = 'ready';
  remainingMs = tickMs;
  mission = createMission();
  samples = [{ speed: windAt(0), wh: mission.batteryWh }];
  get('events').replaceChildren();
  get('no-events').hidden = false;
  get('hasil').hidden = true;
  render();
  get('play').focus();
}

for (const id of ['play', 'quick-play']) get(id).addEventListener('click', play);
for (const id of ['pump', 'quick-pump']) get(id).addEventListener('click', togglePump);
for (const id of ['restart', 'retry']) get(id).addEventListener('click', reset);
componentButtons.forEach(button => button.addEventListener('click', () => selectComponent(button.dataset.component)));
get('show-history').addEventListener('click', () => {
  historyPanel.open = true;
  historyPanel.querySelector('summary').focus();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'running') play();
});
new IntersectionObserver(([entry]) => {
  controlVisible = entry.isIntersecting && entry.intersectionRatio >= 0.95;
  updateQuickControls();
}, { threshold: [0, 0.95, 1] }).observe(get('actions'));
historyPanel.open = !matchMedia('(max-width: 760px)').matches;
historyPanel.addEventListener('toggle', drawHistory);
new ResizeObserver(drawHistory).observe(chartCanvas);
selectComponent(selected);
render();

const stage = get('diorama');
const switchView = get('switch-view');
import('./diorama.mjs').then(({ createDiorama }) => {
  scene = createDiorama(stage, get('scene-canvas'), selectComponent, (use3D, available) => {
    write(switchView, use3D ? 'Tampilan 2D' : 'Tampilan 3D');
    switchView.hidden = !available;
  });
  switchView.addEventListener('click', () => scene.toggleView());
  updateScene(measureMission(mission));
}).catch(error => {
  console.info('Wind Lab menampilkan diorama 2D.', error.message);
});
