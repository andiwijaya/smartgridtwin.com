import {applyGridAction, DAY_TICKS, gridProfiles, initialGridState, stepGrid} from '../play/microgrid.mjs';

const quarterHours = Array.from({length: DAY_TICKS + 1}, (_, tick) => {
  const hour = String(Math.floor(tick / 4)).padStart(2, '0');
  const minute = String(tick % 4 * 15).padStart(2, '0');
  return [tick, `${hour}.${minute}`];
});

const reference = {start: 72, end: 88, battery: 'hold'};
const shift = {start: 44, end: 60, battery: 'hold'};

function runEv(input) {
  if (input.start >= input.end) throw new RangeError('Jam selesai harus sesudah jam mulai.');
  let state = initialGridState();
  const initialWh = state.batteryWh;
  state = applyGridAction(state, {type: 'schedule-ev', startTick: input.start, endTick: input.end}).state;
  state = applyGridAction(state, {type: 'battery-mode', mode: input.battery}).state;
  const rows = [];
  for (let tick = 0; tick < DAY_TICKS; tick++) {
    state = stepGrid(state);
    const {gridWh, solarWh, houseWh, evWh, lossWh, spillWh} = state.last;
    rows.push({minute: tick * 15, import_kW: gridWh / 250, solar_kW: solarWh / 250, house_kW: houseWh / 250,
      ev_kWh: evWh / 1000, battery_kWh: state.batteryWh / 1000, loss_kWh: lossWh / 1000, unusedSolar_kWh: spillWh / 1000});
  }
  const peak = rows.find(row => row.import_kW === state.totals.peakW / 1000);
  return {
    rows,
    metrics: {
      peak: {value: peak.import_kW, minute: peak.minute},
      grid: {value: state.totals.gridWh / 1000}, ev: {value: state.evWh / 1000},
      initialBattery: {value: initialWh / 1000}, finalBattery: {value: state.batteryWh / 1000},
      loss: {value: state.totals.lossWh / 1000}, spill: {value: state.totals.spillWh / 1000},
    },
  };
}

export const evStudy = {
  id: 'ev-baterai', version: '1.0.0', title: 'Atur jadwal EV untuk menurunkan puncak impor', shortTitle: 'Jadwal EV dan baterai',
  description: 'Bandingkan jadwal pengisian EV pada rumah dengan surya dan baterai. Ukur penurunan puncak impor sambil memenuhi kebutuhan EV 12 kWh.',
  group: 'Mikrogrid', startMinute: 0, stepMinutes: 15, horizonMinutes: 1440, precision: 2, chartKey: 'import_kW', chartLabel: 'Daya impor jaringan (kW)', chartLimit: 5,
  fixture: {id: 'rooftop-day-v1', source: 'Profil rumah dan surya sintetis dari SmartGridTwin',
    profiles: gridProfiles, initialBattery_kWh: 2, battery_kWh: 10, battery_kW: 4, efficiencyEachWay: 0.9, evMax_kW: 7.2, evTarget_kWh: 12},
  method: 'Daya adalah rata-rata 15 menit. Puncak ditandai pada interval pertama di antara nilai yang sama. Energi baterai dibaca pada akhir tiap interval.',
  fields: [
    {key: 'start', label: 'Pengisian mulai', options: quarterHours.slice(0, -1)},
    {key: 'end', label: 'Pengisian selesai', options: quarterHours.slice(1)},
    {key: 'battery', label: 'Mode baterai', options: [['hold', 'Siaga'], ['auto', 'Otomatis']]},
  ],
  reference,
  alternatives: [{label: 'Pindahkan pengisian ke 11.00–15.00', input: shift},
    {label: 'Jadwal malam dengan baterai otomatis', input: {...reference, battery: 'auto'}}],
  metrics: {peak: ['Puncak impor', 'kW'], grid: ['Energi impor', 'kWh'], ev: ['Energi yang diterima EV', 'kWh'],
    initialBattery: ['Baterai awal', 'kWh'], finalBattery: ['Baterai akhir', 'kWh'], loss: ['Rugi energi baterai', 'kWh'], spill: ['Surya tidak terpakai', 'kWh']},
  criteria: [{metric: 'peak', max: 5}, {metric: 'ev', min: 12}],
  compareNote: (a, b) => a.metrics.finalBattery.value === b.metrics.finalBattery.value ? '' :
    'Energi akhir baterai kedua run berbeda. Perbandingan impor mencakup perubahan energi tersimpan. Tambahkan pengisian kembali atau bandingkan pada kondisi akhir yang sama untuk menilai penghematan.',
  run: runEv,
};
