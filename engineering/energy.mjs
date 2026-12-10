import * as solar from '../solar-lab/model.mjs';
import * as wind from '../wind-lab/model.mjs';
import * as hydro from '../micro-hydro-lab/model.mjs';
import {gridProfiles} from '../play/microgrid.mjs';

const number = (key, label, min, max) => ({key, label, min, max});
const choice = (key, label, options) => ({key, label, options});
const result = value => ({value});
const common = {version: '1.0.0', startMinute: 360, stepMinutes: 5, horizonMinutes: 1440, precision: 4, group: 'Pembangkit terbarukan'};
const hours = Array.from({length: 25}, (_, h) => [h, `${String((h + 6) % 24).padStart(2, '0')}.00${h >= 18 ? ' · Hari 2' : ''}`]);

const solarReference = {panelW: 620, batteryWh: 2304, soc: 55, tvWatts: 90, offHour: 24, irradiance: 1};
export const solarStudy = {
  ...common, id: 'surya-baterai', shortTitle: 'Surya dan Baterai', title: 'Jaga kulkas tetap menyala sampai pagi',
  description: 'Bandingkan jadwal beban fleksibel, panel surya, dan baterai pada rumah off-grid.',
  chartKey: 'soc_pct', chartLabel: 'Energi baterai (% kapasitas)', chartLimit: 10,
  fixture: {id: 'solar-offgrid-v1', source: 'Profil matahari sintetis Solar Lab', profile: solar.sunProfile, equipment: solar.equipment},
  fields: [number('panelW', 'Daya nominal panel (Wp)', 100, 1500), number('batteryWh', 'Kapasitas baterai (Wh)', 500, 6000),
    number('soc', 'SOC awal (%)', 10, 100), number('tvWatts', 'Daya TV (W)', 0, 350), choice('offHour', 'Jam TV mulai dimatikan', hours),
    number('irradiance', 'Pengali profil matahari', 0.1, 1)],
  reference: solarReference,
  alternatives: [{label: 'Matikan TV pukul 18.00', input: {...solarReference, offHour: 12}},
    {label: 'Tambah baterai menjadi 3,5 kWh', input: {...solarReference, batteryWh: 3500}}],
  metrics: {minimumSoc: ['SOC minimum', '%'], ens: ['Energi kulkas tak terlayani', 'Wh'], downtime: ['Durasi tanpa layanan kulkas', 'menit'],
    loss: ['Rugi energi', 'Wh'], unused: ['Energi surya tidak terpakai', 'Wh']},
  criteria: [{metric: 'downtime', max: 0}],
  method: 'Beban dan photovoltaic dikonversi ke neraca energi interval lima menit. Profil surya diinterpolasi, lalu MPPT, inverter, SOC minimum, dan batas daya baterai membatasi layanan. Kulkas dimodelkan sebagai beban konstan 70 W dan kebutuhan tak terpenuhi dihitung dari waktu padam.',
  run(input) {
    const configuration = {...solar.equipment, solar: {...solar.equipment.solar, ratingW: input.panelW},
      battery: {...solar.equipment.battery, capacityWh: input.batteryWh, initialPercent: input.soc},
      tv: {...solar.equipment.tv, demandW: input.tvWatts}};
    const profile = solar.sunProfile.map(value => value * input.irradiance);
    let state = solar.createMission(configuration);
    let minimumSoc = {value: input.soc, minute: 0};
    const rows = [];
    for (let minute = 0; minute < 1440; minute += 5) {
      state = solar.advanceMission({...state, tvOn: minute < input.offHour * 60}, configuration, profile);
      const soc = 100 * state.batteryWh / input.batteryWh;
      if (soc < minimumSoc.value) minimumSoc = {value: soc, minute};
      rows.push({minute, pvAvailable_W: state.last.pvPotentialW, demand_W: state.last.demandW, delivered_W: state.last.deliveredW,
        soc_pct: soc, fridgeENS_Wh: state.last.outageMinutes * solar.equipment.fridge.demandW / 60,
        loss_Wh: state.last.energy.lossWh, unusedSolar_Wh: state.last.energy.unusedSolarWh});
    }
    return {rows, metrics: {minimumSoc, ens: result(state.outageMinutes * solar.equipment.fridge.demandW / 60),
      downtime: result(state.outageMinutes), loss: result(state.totals.lossWh), unused: result(state.totals.unusedSolarWh)}};
  },
};

const windReference = {start: 14, end: 16, batteryWh: 400, profile: 'standard'};
const coastalWind = [...wind.windPeriods, {end: 1440, speed: 2}];
const windProfiles = {standard: coastalWind, quieter: coastalWind.map(period => ({...period, speed: period.speed * 0.85}))};
export const windStudy = {
  ...common, id: 'angin-pompa', shortTitle: 'Angin dan Pompa', title: 'Isi tangki dengan angin dan jaga lampu menyala',
  description: 'Uji jam operasi pompa terhadap profil angin dan kapasitas baterai pada pos pesisir.',
  chartKey: 'tank_L', chartLabel: 'Volume tangki (L)', chartLimit: 600,
  fixture: {id: 'wind-pump-v1', source: 'Profil pesisir sintetis Wind Lab', profiles: windProfiles, equipment: wind.equipment},
  fields: [choice('start', 'Pompa mulai', hours.slice(0, -1)), choice('end', 'Pompa selesai', hours.slice(1)),
    number('batteryWh', 'Kapasitas baterai (Wh)', 100, 3000), choice('profile', 'Profil angin', [['standard', 'Acuan pesisir'], ['quieter', 'Angin 15% lebih rendah']])],
  reference: windReference,
  alternatives: [{label: 'Pompa pukul 11.00–13.00', input: {...windReference, start: 5, end: 7}},
    {label: 'Pompa siang saat angin lebih rendah', input: {...windReference, start: 5, end: 7, profile: 'quieter'}}],
  metrics: {volume: ['Volume air', 'L'], downtime: ['Lampu tidak terlayani', 'menit'], battery: ['Baterai akhir', 'Wh'], protection: ['Durasi proteksi aktif', 'menit']},
  criteria: [{metric: 'volume', min: 600}, {metric: 'downtime', max: 0}],
  method: 'Kurva turbin memakai fungsi kubik hingga daya nominal, ambang cut-in dan cut-out, serta penundaan mulai ulang. Model menyediakan energi untuk lampu sebelum pompa. Neraca tujuh komponen dihitung pada interval lima menit dengan efisiensi konstan dan laju pompa 5 L/menit.',
  run(input) {
    if (input.start >= input.end) throw new RangeError('Jam selesai pompa harus sesudah jam mulai.');
    const configuration = {...wind.equipment, battery: {...wind.equipment.battery, capacityWh: input.batteryWh}};
    let state = wind.createMission(configuration);
    let protection = 0;
    const rows = [];
    for (let minute = 0; minute < 1440; minute += 5) {
      state = wind.setPump(state, minute >= input.start * 60 && minute < input.end * 60, configuration);
      state = wind.advanceMission(state, configuration, windProfiles[input.profile]);
      const sample = state.last;
      if (sample.protected) protection += 5;
      rows.push({minute, wind_mps: sample.speed, generator_W: sample.generatorW, tank_L: state.liters,
        battery_Wh: state.batteryWh, lampOut_min: sample.outageMinutes, protection: sample.protected ? 'aktif' : 'siaga'});
    }
    return {rows, metrics: {volume: result(state.liters), downtime: result(state.outageMinutes), battery: result(state.batteryWh), protection: result(protection)}};
  },
};

const hydroReference = {gate0: 'medium', gate1: 'medium', gate2: 'medium', gate3: 'medium', head: 8, efficiency: 65, inflowFactor: 1, demandFactor: 1};
const gateChoices = Object.entries(hydro.GATES).map(([key, gate]) => [key, `${gate.label} · ${gate.flowLps} L/s`]);
export const hydroStudy = {
  ...common, id: 'mikrohidro-debit', shortTitle: 'Mikrohidro dan Debit Sungai', title: 'Layani listrik desa dan jaga aliran sungai',
  description: 'Bandingkan jadwal bukaan pintu air, tinggi jatuh, efisiensi, dan kondisi debit sungai.',
  chartKey: 'river_Lps', chartLabel: 'Debit tersisa di ruas alami (L/s)', chartLimit: 18,
  fixture: {id: 'hydro-river-v1', source: 'Profil debit dan beban sintetis Micro Hydro Lab', phases: hydro.PHASES, plant: hydro.PLANT, targetRiver_Lps: 18},
  fields: [...['06.00–10.00', '10.00–15.00', '15.00–20.00', '20.00–06.00'].map((label, i) => choice(`gate${i}`, `Bukaan ${label}`, gateChoices)),
    number('head', 'Tinggi jatuh bersih (m)', 1, 25), number('efficiency', 'Efisiensi total (%)', 25, 90),
    number('inflowFactor', 'Pengali debit sungai', 0.2, 2), number('demandFactor', 'Pengali beban desa', 0.2, 2)],
  reference: hydroReference,
  alternatives: [{label: 'Sesuaikan bukaan per fase', input: {...hydroReference, gate1: 'low', gate2: 'high'}},
    {label: 'Debit berkurang 20%', input: {...hydroReference, gate1: 'low', gate2: 'high', inflowFactor: 0.8}}],
  metrics: {minimumRiver: ['Debit tersisa minimum', 'L/s'], riverMinutes: ['Durasi debit di bawah target', 'menit'],
    powerMinutes: ['Durasi kekurangan listrik', 'menit'], ens: ['Energi desa tak terlayani', 'kWh']},
  criteria: [{metric: 'minimumRiver', min: 18}, {metric: 'ens', max: 0}],
  method: 'Debit masuk dibagi menjadi aliran turbin dan sisa di sungai. Daya dalam W dihitung dari 9,81 × debit turbin dalam L/s × tinggi jatuh dalam m × efisiensi. Batas 18 L/s adalah target kasus pada ruas sebelum aliran turbin kembali ke sungai.',
  run(input) {
    const plant = {...hydro.PLANT, headM: input.head, efficiency: input.efficiency / 100};
    let minimumRiver = {value: Infinity};
    let riverMinutes = 0;
    let powerMinutes = 0;
    let ens = 0;
    const rows = [];
    for (let minute = 0; minute < 1440; minute += 5) {
      const phase = hydro.phaseAt(minute);
      const gate = input[`gate${hydro.PHASES.indexOf(phase)}`];
      const reading = hydro.evaluateGate({inflowLps: phase.inflowLps * input.inflowFactor, demandW: phase.demandW * input.demandFactor}, gate, plant);
      const unserved = reading.powerShortfallW * 5 / 60 / 1000;
      if (reading.riverLps < minimumRiver.value) minimumRiver = {value: reading.riverLps, minute};
      if (reading.riverBelowTarget) riverMinutes += 5;
      if (reading.powerShortfallW > 0) powerMinutes += 5;
      ens += unserved;
      rows.push({minute, gate: hydro.GATES[gate].label, inflow_Lps: reading.inflowLps, turbine_Lps: reading.turbineLps, river_Lps: reading.riverLps,
        powerAvailable_W: reading.powerW, demand_W: reading.demandW, ens_kWh: unserved});
    }
    return {rows, metrics: {minimumRiver, riverMinutes: result(riverMinutes), powerMinutes: result(powerMinutes), ens: result(ens)}};
  },
};

const islandReference = {start: 18, end: 22, forming: 'no', batteryKWh: 0, batteryKW: 0, initialSoc: 60, criticalKW: 1.5, pvFactor: 1};
const islandBattery = {...islandReference, forming: 'yes', batteryKWh: 10, batteryKW: 4};
const intervalHours = 0.25;
const efficiency = 0.9;
const minimumSoc = 0.1;

export const islandStudy = {
  ...common, startMinute: 0, stepMinutes: 15, id: 'padam-mikrogrid', group: 'Ketahanan',
  shortTitle: 'Padam Mikrogrid PV dan Baterai', title: 'Berapa lama beban kritis bertahan saat jaringan padam?',
  description: 'Putuskan impor selama periode padam dan bandingkan layanan beban kritis pada PV dengan dan tanpa sistem baterai pembentuk jaringan.',
  chartKey: 'served_kW', chartLabel: 'Beban kritis terlayani (kW)',
  fixture: {id: 'microgrid-island-v1', source: 'Profil PV sintetis mikrogrid EV, beban kritis konstan', solar_W: gridProfiles.solarW, efficiency, minimumSoc},
  fields: [{...number('start', 'Padam mulai (jam)', 0, 23), integer: true}, {...number('end', 'Jaringan pulih (jam)', 1, 24), integer: true},
    choice('forming', 'Sumber pembentuk jaringan', [['yes', 'Inverter baterai grid-forming'], ['no', 'Tidak tersedia']]),
    number('batteryKWh', 'Kapasitas baterai (kWh)', 0, 100), number('batteryKW', 'Batas daya baterai (kW)', 0, 30),
    number('initialSoc', 'SOC awal (%)', 10, 100), number('criticalKW', 'Beban kritis (kW)', 0.1, 25), number('pvFactor', 'Pengali produksi PV', 0, 2)],
  reference: islandReference,
  alternatives: [{label: 'Inverter grid-forming dan baterai 10 kWh', input: islandBattery},
    {label: 'Inverter grid-forming dan baterai 20 kWh', input: {...islandBattery, batteryKWh: 20}}],
  metrics: {ens: ['Energi kritis tidak terlayani', 'kWh'], fullMinutes: ['Layanan penuh selama padam', 'menit'],
    finalBattery: ['Energi baterai akhir', 'kWh'], imported: ['Energi impor saat padam', 'kWh']},
  criteria: [{metric: 'ens', max: 0}, {metric: 'imported', max: 0}],
  method: 'Saat jaringan padam, impor menjadi nol. Mode pulau menerima PV dan baterai bila ada inverter pembentuk jaringan dengan kapasitas serta rating daya positif. PV memprioritaskan beban kritis, surplus mengisi baterai, dan baterai menyuplai defisit dengan rugi konversi. SOC cadangan 10% dijaga. Layanan penuh dihitung per interval; model memakai operasi pulau yang telah terbentuk dan meniadakan transien penyalaan atau penyambungan ulang.',
  run(input) {
    if (input.start >= input.end) throw new RangeError('Jam pemulihan harus sesudah jam padam.');
    let stored = input.batteryKWh * input.initialSoc / 100;
    const reserve = input.batteryKWh * minimumSoc;
    const viableIsland = input.forming === 'yes' && input.batteryKWh > 0 && input.batteryKW > 0;
    let ens = 0;
    let fullMinutes = 0;
    let islandImports = 0;
    const rows = [];
    for (let minute = 0; minute < 1440; minute += 15) {
      const hour = Math.floor(minute / 60);
      const offGrid = hour >= input.start && hour < input.end;
      const pv = !offGrid || viableIsland ? gridProfiles.solarW[hour] / 1000 * input.pvFactor : 0;
      const direct = Math.min(input.criticalKW, pv);
      const discharge = offGrid && viableIsland ? Math.min(input.criticalKW - direct, input.batteryKW,
        Math.max(0, stored - reserve) * efficiency / intervalHours) : 0;
      const kWImport = offGrid ? 0 : input.criticalKW - direct;
      const charge = Math.min(Math.max(0, pv - direct), input.batteryKW, Math.max(0, input.batteryKWh - stored) / (intervalHours * efficiency));
      stored += intervalHours * (charge * efficiency - discharge / efficiency);
      const served = Math.min(input.criticalKW, direct + discharge + kWImport);
      const unserved = (input.criticalKW - served) * intervalHours;
      if (offGrid) {
        islandImports += kWImport * intervalHours;
        ens += unserved;
        if (unserved === 0) fullMinutes += 15;
      }
      rows.push({minute, state: offGrid ? 'padam' : 'jaringan aktif', pv_kW: pv, criticalLoad_kW: input.criticalKW, gridImport_kW: kWImport,
        batteryCharge_kW: charge, batteryDischarge_kW: discharge, battery_kWh: stored, served_kW: served, ens_kWh: unserved});
    }
    return {rows, metrics: {ens: result(ens), fullMinutes: result(fullMinutes), finalBattery: result(stored), imported: result(islandImports)}};
  },
};
