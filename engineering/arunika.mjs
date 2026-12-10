import {radialNetwork, solveRadial} from './radial.mjs';

const buses = ['Sumber', 'Gardu', 'Percabangan', 'Kota', 'Pabrik'];
const branches = [
  {id: 'T1', label: 'Trafo ekuivalen', from: 'Sumber', to: 'Gardu', rOhm: 0.08, xOhm: 0.35, ratingMVA: 40},
  {id: 'F1', label: 'Feeder bersama', from: 'Gardu', to: 'Percabangan', rOhm: 0.11, xOhm: 0.19, ratingMVA: 26},
  {id: 'F-KOTA', label: 'Feeder kota', from: 'Percabangan', to: 'Kota', rOhm: 0.08, xOhm: 0.13, ratingMVA: 28},
  {id: 'F-PABRIK', label: 'Feeder pabrik', from: 'Percabangan', to: 'Pabrik', rOhm: 0.09, xOhm: 0.12, ratingMVA: 20},
];
const cityProfile = [16, 16, 16, 16, 16, 16, 17, 18, 19, 19, 19, 19, 19, 19, 19, 19, 19, 20, 20, 20, 20, 19, 18, 17];
const fixture = {id: 'arunika-20kv-v1', source: 'Jaringan dan profil beban sintetis Lembah Arunika', sourcePu: 1,
  sourceBus: 'Sumber', baseKV: 20, baseMVA: 40, buses, branches, cityProfile_MW: cityProfile,
  cityPowerFactor: 0.98, factoryPowerFactor: 0.95, factoryStartHour: 9, factoryEndHour: 21};
const reference = {factoryMW: 14, capMW: 14, feeder: 'existing'};
const strengthened = {factoryMW: 14, capMW: 14, feeder: 'upgraded'};
const dayStep = 15;
const hoursPerStep = dayStep / 60;
const numberField = (key, label, min, max) => ({key, label, min, max});

const fields = [numberField('factoryMW', 'Permintaan pabrik (MW)', 0, 25), numberField('capMW', 'Batas layanan pabrik (MW)', 0, 25),
  {key: 'feeder', label: 'Feeder F1', options: [['existing', 'Eksisting · 26 MVA ekuivalen'], ['upgraded', 'Diperkuat · 40 MVA ekuivalen']]}];

const labels = {
  minimumVoltage: ['Tegangan bus minimum', 'p.u.'], maximumVoltage: ['Tegangan bus maksimum', 'p.u.'],
  feederLoad: ['Loading feeder maksimum', '%'], transformerLoad: ['Loading trafo maksimum', '%'],
  peakSupply: ['Impor sumber maksimum', 'MW'], lossPower: ['Rugi daya maksimum', 'MW'], losses: ['Rugi energi', 'MWh'],
  cityEns: ['Energi kota tidak terlayani', 'MWh'], factoryEns: ['Energi pabrik tidak terlayani', 'MWh'],
  outage: ['Durasi kekurangan layanan', 'menit'],
};
const criteria = [{metric: 'minimumVoltage', min: 0.95}, {metric: 'maximumVoltage', max: 1.05},
  {metric: 'feederLoad', max: 100}, {metric: 'transformerLoad', max: 100}, {metric: 'cityEns', max: 0}, {metric: 'factoryEns', max: 0}];

function power(mw, pf) {
  return {mw, mvar: mw * Math.tan(Math.acos(pf))};
}

function runArunika(input) {
  if (input.dropStart !== undefined && input.dropEnd <= input.dropStart) {
    throw new RangeError('Jam pemulihan harus sesudah jam gangguan.');
  }
  const lines = branches.map(branch => branch.id === 'F1' && input.feeder === 'upgraded'
    ? {...branch, rOhm: 0.07, xOhm: 0.15, ratingMVA: 40} : branch);
  const network = radialNetwork({...fixture, source: fixture.sourceBus, branches: lines});
  const interrupted = input.drop === undefined ? network : radialNetwork({...fixture, source: fixture.sourceBus,
    branches: lines.map(line => ({...line, open: line.id === input.drop}))});
  const rows = [];
  const metrics = {};
  let losses = 0;
  let cityEns = 0;
  let factoryEns = 0;
  let outage = 0;
  let failures = 0;

  function extreme(key, value, minute, asset, lowest = false) {
    if (!metrics[key] || (lowest ? value < metrics[key].value : value > metrics[key].value)) metrics[key] = {value, asset, minute};
  }

  for (let minute = 0; minute < 1440; minute += dayStep) {
    const hour = Math.floor(minute / 60);
    const active = hour >= input.dropStart && hour < input.dropEnd ? interrupted : network;
    const cityMw = cityProfile[hour] * (input.cityFactor ?? 1);
    const factoryMw = hour >= fixture.factoryStartHour && hour < fixture.factoryEndHour ? input.factoryMW : 0;
    const cityServed = active.reachable.has('Kota') ? cityMw : 0;
    const factoryServed = active.reachable.has('Pabrik') ? Math.min(factoryMw, input.capMW) : 0;
    const demand = {};
    if (active.reachable.has('Kota')) demand.Kota = power(cityServed, fixture.cityPowerFactor);
    if (active.reachable.has('Pabrik')) demand.Pabrik = power(factoryServed, fixture.factoryPowerFactor);
    const solution = solveRadial(active, demand, {sourcePu: fixture.sourcePu});
    if (!solution.converged) {
      failures++;
      rows.push({minute, status: 'gagal konvergen', cityRequest_MW: cityMw, factoryRequest_MW: factoryMw});
      continue;
    }
    const lostCity = (cityMw - cityServed) * hoursPerStep;
    const lostFactory = (factoryMw - factoryServed) * hoursPerStep;
    cityEns += lostCity;
    factoryEns += lostFactory;
    if (lostCity > 0 || lostFactory > 0) outage += dayStep;
    losses += solution.lossMw * hoursPerStep;
    const feederLoads = solution.branches.filter(line => line.id !== 'T1').map(line => line.loading);
    rows.push({minute, status: active === network ? 'normal' : 'gangguan', supply_MW: solution.supplyMw, loss_MW: solution.lossMw,
      maxFeeder_pct: Math.max(0, ...feederLoads), cityRequest_MW: cityMw, cityServed_MW: cityServed,
      factoryRequest_MW: factoryMw, factoryServed_MW: factoryServed, cityENS_MWh: lostCity, factoryENS_MWh: lostFactory});
    extreme('peakSupply', solution.supplyMw, minute, fixture.sourceBus);
    extreme('lossPower', solution.lossMw, minute, 'Jaringan');
    for (const bus of buses) {
      const pu = solution.voltage[bus];
      rows.push({minute, asset: bus, status: pu === undefined ? 'terisolasi' : 'bertegangan', voltage_pu: pu ?? null});
      if (pu === undefined) continue;
      extreme('minimumVoltage', pu, minute, bus, true);
      extreme('maximumVoltage', pu, minute, bus);
    }
    for (const branch of lines) {
      const line = solution.branches.find(item => item.id === branch.id);
      rows.push({minute, asset: branch.id, status: line ? 'tersambung' : 'terputus', rating_MVA: branch.ratingMVA,
        p_MW: line?.mw ?? null, q_MVAr: line?.mvar ?? null, loading_pct: line?.loading ?? null, current_A: line?.currentA ?? null,
        loss_MW: line?.lossMw ?? null});
      if (line) extreme(line.id === 'T1' ? 'transformerLoad' : 'feederLoad', line.loading, minute, line.id);
    }
  }
  if (failures) return {status: 'incomplete', metrics: {}, rows, message: `${failures} interval gagal konvergen. Metrik seluruh hari belum dapat dinilai.`};
  const topology = [...buses.map(id => ({id, label: 'Bus'})), ...lines];
  return {topology, rows, metrics: {...metrics, losses: {value: losses}, cityEns: {value: cityEns}, factoryEns: {value: factoryEns}, outage: {value: outage}}};
}

export const arunikaStudy = {
  id: 'sambungan-arunika', title: 'Uji sambungan pabrik 14 MW di Arunika', shortTitle: 'Sambungan Pabrik Arunika',
  description: 'Periksa tegangan bus dan rating feeder sebelum menyambungkan pabrik. Bandingkan sambungan langsung, batas daya, dan penguatan feeder.',
  group: 'Jaringan distribusi', version: '1.0.0', startMinute: 0, stepMinutes: dayStep, horizonMinutes: 1440,
  chartKey: 'maxFeeder_pct', chartLabel: 'Loading feeder maksimum (%)', chartLimit: 100, precision: 4, fixture, fields, reference,
  alternatives: [{label: 'Batasi layanan pabrik ke 4 MW', input: {...reference, capMW: 4}},
    {label: 'Perkuat feeder F1 dan layani 14 MW', input: strengthened}, {label: 'Sambungkan langsung 14 MW', input: reference}],
  metrics: labels, criteria,
  method: 'Power flow seimbang radial dengan backward–forward sweep, beban P/Q konstan, sumber 1 p.u., dan impedansi seri direferensikan ke basis 20 kV. Konvensi P dan Q positif menuju beban. Loading memakai arus aktual terhadap rating pada tegangan nominal. Tegangan 0,95–1,05 p.u. dan rating 100% adalah kriteria kasus sintetis. Kelebihan rating muncul sebagai pelanggaran. ENS mengikuti pembatasan atau isolasi yang ditetapkan pada kasus. Model mengecualikan kontrol tap dinamis dan arus gangguan.',
  run: runArunika,
};

const outageInput = {...strengthened, drop: 'F1', dropStart: 17, dropEnd: 19};
export const contingencyStudy = {
  ...arunikaStudy, id: 'gangguan-arunika', title: 'Uji kehilangan satu feeder di Arunika', shortTitle: 'Kehilangan Satu Feeder', group: 'Ketahanan',
  description: 'Lepaskan satu aset pada jam yang ditentukan dan lihat bus terisolasi, daya yang tersalur, serta energi yang tidak terlayani.',
  chartKey: 'supply_MW', chartLabel: 'Daya dari sumber (MW)', chartLimit: null,
  fields: [...fields, {key: 'drop', label: 'Aset yang terputus', options: [['F1', 'F1 · feeder bersama'], ['F-PABRIK', 'Feeder pabrik'], ['F-KOTA', 'Feeder kota']]},
    {...numberField('dropStart', 'Gangguan mulai (jam)', 0, 23), integer: true}, {...numberField('dropEnd', 'Pulih (jam)', 1, 24), integer: true}],
  reference: {...outageInput, dropStart: 0, dropEnd: 24, drop: 'none'},
  alternatives: [{label: 'Lepas F1 pukul 17.00–19.00', input: outageInput},
    {label: 'Lepas feeder pabrik pukul 17.00–19.00', input: {...outageInput, drop: 'F-PABRIK'}}],
  method: `${arunikaStudy.method} Gangguan membuka tepat satu aset. Bagian hilir yang terisolasi tidak disuplai hingga aset kembali, dengan ENS diukur pada interval 15 menit.`,
};
contingencyStudy.fields = contingencyStudy.fields.map(field => field.key === 'drop' ? {...field, options: [['none', 'Tanpa gangguan'], ...field.options]} : field);

export const sensitivityStudy = {
  ...arunikaStudy, id: 'sensitivitas-arunika', title: 'Uji sensitivitas Arunika terhadap pertumbuhan beban', shortTitle: 'Sensitivitas Beban Arunika', group: 'Ketahanan',
  description: 'Ubah pengali profil beban kota dengan basis yang tetap dan telusuri pelanggaran yang muncul.',
  fields: [...fields, numberField('cityFactor', 'Pengali beban kota', 0.3, 2.5)],
  reference: {...strengthened, cityFactor: 1},
  alternatives: [{label: 'Beban kota naik 40%', input: {...strengthened, cityFactor: 1.4}},
    {label: 'Beban kota naik 15%', input: {...strengthened, cityFactor: 1.15}}],
  method: `${arunikaStudy.method} Pengali berlaku pada seluruh profil beban kota. Hasil merujuk pada alternatif yang disimulasikan.`,
};
