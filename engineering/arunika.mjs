import {intervalCount, normalizeBasis, normalizeModel, solveDay, stepMinutes} from './project-model.mjs';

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
const numberField = (key, label, min, max) => ({key, label, min, max});

const fields = [numberField('factoryMW', 'Permintaan pabrik (MW)', 0, 25), numberField('capMW', 'Batas layanan pabrik (MW)', 0, 25),
  {key: 'feeder', label: 'Feeder F1', options: [['existing', 'Eksisting · 26 MVA ekuivalen'], ['upgraded', 'Diperkuat · 40 MVA ekuivalen']]}];

const labels = {
  minimumVoltage: ['Tegangan bus minimum', 'p.u.'], maximumVoltage: ['Tegangan bus maksimum', 'p.u.'],
  feederLoad: ['Loading feeder maksimum', '%'], transformerLoad: ['Loading trafo maksimum', '%'],
  peakSupply: ['Impor sumber maksimum', 'MW'], lossPower: ['Rugi daya maksimum', 'MW'], losses: ['Rugi energi', 'MWh'],
  factoryRequested: ['Energi pabrik diminta', 'MWh'], factoryServed: ['Energi pabrik terlayani menurut model', 'MWh'],
  cityEns: ['Energi kota tidak terlayani', 'MWh'], factoryEns: ['Energi pabrik tidak terlayani', 'MWh'],
  outage: ['Durasi kekurangan layanan', 'menit'],
};
const criteria = [{metric: 'minimumVoltage', min: 0.95}, {metric: 'maximumVoltage', max: 1.05},
  {metric: 'feederLoad', max: 100}, {metric: 'transformerLoad', max: 100}, {metric: 'cityEns', max: 0}, {metric: 'factoryEns', max: 0}];

export function arunikaTemplate(factoryMW = 14, feeder = 'existing') {
  const model = normalizeModel({source: fixture.sourceBus, sourcePu: fixture.sourcePu, baseKV: fixture.baseKV, baseMVA: fixture.baseMVA,
    buses: buses.map(id => ({id, label: 'Bus'})),
    branches: branches.map(branch => ({...(branch.id === 'F1' && feeder === 'upgraded'
      ? {...branch, rOhm: 0.07, xOhm: 0.15, ratingMVA: 40} : branch), kind: branch.id === 'T1' ? 'transformer' : 'feeder'})),
    loads: [{id: 'KOTA-BEBAN', label: 'Beban kota', bus: 'Kota'}, {id: 'PABRIK-BEBAN', label: 'Beban pabrik', bus: 'Pabrik'}]});
  const samples = (profile, pf) => Array.from({length: intervalCount}, (_, index) => {
    const p = profile(Math.floor(index * stepMinutes / 60)) * 1000;
    return [p, p * Math.tan(Math.acos(pf))];
  });
  const basis = normalizeBasis({start: '2026-12-11T00:00:00+07:00', stepMinutes, intervals: intervalCount,
    provenance: 'Profil sintetis Arunika dalam WIB', demands: [
      {id: 'KOTA-BEBAN', critical: true, samples: samples(hour => cityProfile[hour], fixture.cityPowerFactor)},
      {id: 'PABRIK-BEBAN', critical: false, samples: samples(hour => hour >= fixture.factoryStartHour && hour < fixture.factoryEndHour ? factoryMW : 0, fixture.factoryPowerFactor)},
    ], criteria: {minPu: 0.95, maxPu: 1.05, maxLoading: 100, maxEns: 0}}, model);
  return {model, basis};
}

function runArunika(input) {
  const {model, basis} = arunikaTemplate(input.factoryMW, input.feeder);
  const cap = {id: 'PABRIK-BEBAN', kw: input.capMW * 1000};
  let scenario = {type: 'normal', cap};
  if (input.cityFactor !== undefined) scenario = {type: 'sensitivity', load: 'KOTA-BEBAN', factor: input.cityFactor, cap};
  if (input.drop && input.drop !== 'none') scenario = {type: 'outage', asset: input.drop, start: input.dropStart * 4, end: input.dropEnd * 4, cap};
  const result = solveDay(model, basis, scenario);
  const metadata = {model, factoryMW: input.factoryMW, capMW: input.capMW};
  if (!result.loadTotals) return {...result, ...metadata};
  const city = result.loadTotals['KOTA-BEBAN'];
  const factory = result.loadTotals['PABRIK-BEBAN'];
  const intervals = new Map(result.rows.filter(row => row.asset === undefined).map(row => [row.minute, row]));
  for (const row of result.rows) {
    if (!['KOTA-BEBAN', 'PABRIK-BEBAN'].includes(row.asset)) continue;
    const aggregate = intervals.get(row.minute);
    const prefix = row.asset === 'KOTA-BEBAN' ? 'city' : 'factory';
    aggregate[`${prefix}Request_MW`] = row.request_kW / 1000;
    aggregate[`${prefix}Served_MW`] = row.served_kW / 1000;
    aggregate[`${prefix}ENS_MWh`] = row.ENS_MWh;
  }
  return {...result, ...metadata, metrics: {...result.metrics, cityEns: {value: city.ens}, factoryEns: {value: factory.ens},
    factoryRequested: {value: factory.requested}, factoryServed: {value: factory.served}}};
}

export const arunikaStudy = {
  id: 'sambungan-arunika', title: 'Uji sambungan pabrik 14 MW di Arunika', shortTitle: 'Sambungan Pabrik Arunika',
  description: 'Periksa tegangan bus dan rating feeder sebelum menyambungkan pabrik. Bandingkan sambungan langsung, batas daya, dan penguatan feeder.',
  group: 'Jaringan distribusi', version: '1.1.0', legacyVersions: ['1.0.0'], lockedDemand: true, startMinute: 0, stepMinutes: dayStep, horizonMinutes: 1440,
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
