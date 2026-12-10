import {radialNetwork, solveRadial} from './radial.mjs';

export const stepMinutes = 15;
export const intervalCount = 96;
export const hoursPerStep = stepMinutes / 60;
export const solverVersion = 'radial-balanced/1.0.0';
export const projectMetrics = {
  minimumVoltage: ['Tegangan bus minimum', 'p.u.'], maximumVoltage: ['Tegangan bus maksimum', 'p.u.'],
  feederLoad: ['Loading feeder maksimum', '%'], transformerLoad: ['Loading trafo maksimum', '%'],
  peakSupply: ['Impor sumber maksimum', 'MW'], lossPower: ['Rugi daya maksimum', 'MW'], losses: ['Rugi energi', 'MWh'],
  requested: ['Energi diminta', 'MWh'], served: ['Energi terlayani menurut model', 'MWh'],
  ens: ['Energi tidak terlayani (ENS)', 'MWh'], criticalEns: ['ENS beban kritis', 'MWh'], outage: ['Durasi kekurangan layanan', 'menit'],
};

function limitedList(value, label, maximum) {
  if (!Array.isArray(value) || value.length > maximum) throw new RangeError(`${label} harus berupa daftar dengan paling banyak ${maximum} entri.`);
  return value;
}

function ordered(items) {
  return items.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function assetId(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(value)) throw new RangeError('ID harus memakai 1–40 huruf ASCII, angka, titik, garis bawah, atau tanda hubung.');
  return value;
}

export function shortLabel(value, subject = 'Nama') {
  if (typeof value !== 'string' || !value.trim() || value.length > 120 || /[\u0000-\u001f\u007f]/.test(value)) throw new RangeError(`${subject} harus terdiri dari 1–120 karakter dalam satu baris.`);
  return value.trim();
}

function number(value, subject, min = 0, max = Number.MAX_VALUE) {
  if (!Number.isFinite(value) || value < min || value > max) throw new RangeError(`${subject} di luar rentang yang sah.`);
  return value === 0 ? 0 : value;
}

function uniqueIds(items, subject) {
  const ids = new Set(items.map(item => item.id));
  if (ids.size !== items.length) throw new RangeError(`ID ${subject} ganda.`);
  return ids;
}

export function normalizeModel(raw) {
  const buses = ordered(limitedList(raw?.buses, 'Bus', 80).map(bus => ({id: assetId(bus?.id), label: shortLabel(bus?.label)})));
  const busIds = uniqueIds(buses, 'bus');
  const source = assetId(raw.source);
  if (!busIds.has(source)) throw new RangeError('Bus sumber harus ada dalam model.');
  const branches = ordered(limitedList(raw.branches, 'Cabang', 79).map(branch => {
    const kind = branch?.kind;
    if (kind !== 'feeder' && kind !== 'transformer') throw new RangeError('Jenis cabang harus feeder atau trafo ekuivalen.');
    return {id: assetId(branch.id), label: shortLabel(branch.label), from: assetId(branch.from), to: assetId(branch.to), kind,
      rOhm: number(branch.rOhm, 'R (Ω)'), xOhm: number(branch.xOhm, 'X (Ω)'), ratingMVA: number(branch.ratingMVA, 'Rating (MVA)', 0.000001)};
  }));
  const branchIds = uniqueIds(branches, 'cabang');
  const loads = ordered(limitedList(raw.loads, 'Beban', 120).map(load => {
    const bus = assetId(load?.bus);
    if (!busIds.has(bus)) throw new RangeError(`Bus ${bus} pada beban tidak ditemukan.`);
    const id = assetId(load.id);
    if (busIds.has(id) || branchIds.has(id)) throw new RangeError(`ID aset ${id} sudah dipakai.`);
    return {id, bus, label: shortLabel(load.label)};
  }));
  if (!loads.length) throw new RangeError('Tambahkan minimal satu beban.');
  uniqueIds(loads, 'beban');
  const model = {source, sourcePu: number(raw.sourcePu, 'Tegangan sumber (p.u.)', 0.01, 2),
    baseKV: number(raw.baseKV, 'Basis tegangan (kV line-to-line)', 0.000001), baseMVA: number(raw.baseMVA, 'Basis daya (MVA)', 0.000001), buses, branches, loads};
  radialNetwork({...model, buses: [...busIds]});
  return model;
}

export function timestamp(value) {
  const match = typeof value === 'string' && value.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(00))?(Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/);
  const epoch = match && Date.parse(value);
  if (!match || !Number.isFinite(epoch) || epoch % (60_000 * stepMinutes)) throw new RangeError('Timestamp harus ISO 8601 ber-offset pada batas 15 menit.');
  const offset = match[3] === 'Z' ? 0 : (match[3][0] === '+' ? 1 : -1) * (Number(match[3].slice(1, 3)) * 60 + Number(match[3].slice(4)));
  if (Math.abs(offset) > 840 || new Date(epoch + offset * 60_000).toISOString().slice(0, 16) !== match[1]) throw new RangeError('Tanggal atau offset waktu di luar rentang yang sah.');
  return epoch;
}

export function normalizeBasis(raw, model) {
  const start = timestamp(raw?.start);
  if (raw.stepMinutes !== stepMinutes || raw.intervals !== intervalCount) throw new RangeError('Gunakan profil 24 jam dengan 96 interval 15 menit.');
  const ids = new Set(model.loads.map(load => load.id));
  const demands = ordered(limitedList(raw.demands, 'Profil beban', 120).map(entry => {
    const id = assetId(entry?.id);
    if (!ids.has(id)) throw new RangeError(`Beban ${id} tidak ditemukan pada model.`);
    if (!Array.isArray(entry.samples) || entry.samples.length !== intervalCount) throw new RangeError(`Profil ${id} harus memiliki 96 interval.`);
    return {id, critical: entry.critical === true, samples: entry.samples.map((sample, i) => {
      if (!Array.isArray(sample) || sample.length !== 2) throw new RangeError(`Profil ${id} interval ${i + 1} harus memuat P dan Q.`);
      return [number(sample[0], `P ${id} interval ${i + 1} (kW)`, 0, 10_000_000), number(sample[1], `Q ${id} interval ${i + 1} (kvar)`, -10_000_000, 10_000_000)];
    })};
  }));
  uniqueIds(demands, 'profil beban');
  if (demands.length !== ids.size) throw new RangeError('Pasang profil untuk setiap ID beban.');
  const {minPu, maxPu, maxLoading, maxEns} = raw.criteria ?? {};
  const criteria = {minPu: number(minPu, 'Tegangan minimum (p.u.)', 0, 2), maxPu: number(maxPu, 'Tegangan maksimum (p.u.)', 0, 2),
    maxLoading: number(maxLoading, 'Batas pembebanan (%)', 0.01, 1000), maxEns: number(maxEns, 'Batas ENS (MWh)')};
  if (criteria.minPu > criteria.maxPu) throw new RangeError('Tegangan minimum harus lebih kecil atau sama dengan tegangan maksimum.');
  return {start: new Date(start).toISOString().replace('.000Z', 'Z'), stepMinutes, intervals: intervalCount,
    provenance: shortLabel(raw.provenance, 'Asal profil'), demands, criteria};
}

export function normalizeScenario(raw, model) {
  if (!['normal', 'outage', 'sensitivity'].includes(raw?.type)) throw new RangeError('Jenis studi tidak dikenal.');
  const type = raw.type;
  let cap = null;
  if (raw.cap != null) {
    const id = assetId(raw.cap.id);
    if (!model.loads.some(load => load.id === id)) throw new RangeError(`Beban ${id} untuk batas layanan tidak ada.`);
    cap = {id, kw: number(raw.cap.kw, 'Batas layanan (kW)', 0, 10_000_000)};
  }
  if (type === 'normal') return {type, cap};
  if (type === 'outage') {
    const id = assetId(raw.asset);
    if (!model.branches.some(branch => branch.id === id)) throw new RangeError(`Cabang ${id} untuk gangguan tidak ada.`);
    if (!Number.isInteger(raw.start) || !Number.isInteger(raw.end) || raw.start < 0 || raw.start >= raw.end || raw.end > intervalCount) throw new RangeError('Jendela pemutusan harus berada dalam 96 interval, dengan waktu pulih setelah waktu mulai.');
    return {type, cap, asset: id, start: raw.start, end: raw.end};
  }
  const id = raw.load === '' ? '' : assetId(raw.load);
  if (id && !model.loads.some(load => load.id === id)) throw new RangeError(`Beban ${id} untuk sensitivitas tidak ada.`);
  return {type, cap, load: id, factor: number(raw.factor, 'Pengali beban', 0, 5)};
}

export function scenarioBasis(basis, scenario) {
  if (scenario.type !== 'sensitivity' || scenario.factor === 1) return basis;
  return {...basis, demands: basis.demands.map(load => !scenario.load || load.id === scenario.load
    ? {...load, samples: load.samples.map(([p, q]) => [p * scenario.factor, q * scenario.factor])} : load)};
}

export function projectCriteria({minPu, maxPu, maxLoading, maxEns}) {
  return [{metric: 'minimumVoltage', min: minPu}, {metric: 'maximumVoltage', max: maxPu}, {metric: 'loading', max: maxLoading}, {metric: 'ens', max: maxEns}];
}

export function solveDay(model, suppliedBasis, rawScenario) {
  const scenario = normalizeScenario(rawScenario, model);
  const basis = scenarioBasis(suppliedBasis, scenario);
  const topology = [...model.buses, ...model.branches];
  const networkInput = {...model, buses: model.buses.map(bus => bus.id)};
  const network = radialNetwork(networkInput);
  const interrupted = scenario.type === 'outage' ? radialNetwork({...networkInput,
    branches: model.branches.map(branch => ({...branch, open: branch.id === scenario.asset}))}) : network;
  const profileById = new Map(basis.demands.map(item => [item.id, item]));
  const rows = [];
  const metrics = {};
  const totals = {requested: 0, served: 0, ens: 0, criticalEns: 0, outage: 0, losses: 0};
  const loadTotals = Object.fromEntries(model.loads.map(load => [load.id, {requested: 0, served: 0, ens: 0}]));
  let failures = 0;
  const start = timestamp(basis.start);

  function extreme(metric, value, minute, asset, lowest = false) {
    if (!metrics[metric] || (lowest ? value < metrics[metric].value : value > metrics[metric].value)) metrics[metric] = {value, asset, minute};
  }

  for (let interval = 0; interval < intervalCount; interval++) {
    const minute = interval * stepMinutes;
    const stamp = new Date(start + minute * 60_000).toISOString();
    const active = interval >= scenario.start && interval < scenario.end ? interrupted : network;
    const busPowers = Object.create(null);
    const services = model.loads.map(load => {
      const profile = profileById.get(load.id);
      const [pKw, qKvar] = profile.samples[interval];
      const connected = active.reachable.has(load.bus);
      const capped = scenario.cap?.id === load.id;
      const served = !connected ? 0 : capped ? Math.min(pKw, scenario.cap.kw) : pKw;
      const ratio = connected ? pKw ? served / pKw : 1 : 0;
      if (connected) {
        const bus = busPowers[load.bus] ??= {mw: 0, mvar: 0};
        bus.mw += served / 1000;
        bus.mvar += qKvar * ratio / 1000;
      }
      return {load, profile, pKw, qKvar, connected, served, qServed: qKvar * ratio};
    });
    const solution = solveRadial(active, busPowers, {sourcePu: model.sourcePu});
    const demandMW = services.reduce((sum, service) => sum + service.pKw / 1000, 0);
    if (!solution.converged) {
      failures++;
      rows.push({minute, timestamp: stamp, status: 'gagal konvergen', request_MW: demandMW});
      continue;
    }
    let servedMW = 0;
    let ensMWh = 0;
    const loadRows = services.map(({load, profile, pKw, qKvar, connected, served, qServed}) => {
      const requested = pKw / 1000 * hoursPerStep;
      const delivered = served / 1000 * hoursPerStep;
      const ens = requested - delivered;
      loadTotals[load.id].requested += requested;
      loadTotals[load.id].served += delivered;
      loadTotals[load.id].ens += ens;
      totals.criticalEns += profile.critical ? ens : 0;
      servedMW += served / 1000;
      ensMWh += ens;
      return {minute, timestamp: stamp, asset: load.id, bus: load.bus, status: connected ? 'tersambung' : 'terisolasi',
        request_kW: pKw, request_kvar: qKvar, served_kW: served, served_kvar: qServed, ENS_MWh: ens};
    });
    totals.requested += demandMW * hoursPerStep;
    totals.served += servedMW * hoursPerStep;
    totals.ens += ensMWh;
    if (ensMWh > 0) totals.outage += stepMinutes;
    totals.losses += solution.lossMw * hoursPerStep;
    const loading = Math.max(0, ...solution.branches.map(branch => branch.loading));
    const maxFeeder = Math.max(0, ...solution.branches.filter(line => model.branches.find(branch => branch.id === line.id).kind === 'feeder').map(line => line.loading));
    rows.push({minute, timestamp: stamp, status: active === network ? 'normal' : 'gangguan', supply_MW: solution.supplyMw,
      loss_MW: solution.lossMw, maxFeeder_pct: maxFeeder, maxLoading_pct: loading, request_MW: demandMW, served_MW: servedMW, ENS_MWh: ensMWh});
    extreme('peakSupply', solution.supplyMw, minute, model.source);
    extreme('lossPower', solution.lossMw, minute, 'Jaringan');
    for (const bus of model.buses) {
      const pu = solution.voltage[bus.id];
      rows.push({minute, timestamp: stamp, asset: bus.id, status: pu === undefined ? 'terisolasi' : 'bertegangan', voltage_pu: pu ?? null});
      if (pu === undefined) continue;
      extreme('minimumVoltage', pu, minute, bus.id, true);
      extreme('maximumVoltage', pu, minute, bus.id);
    }
    for (const branch of model.branches) {
      const line = solution.branches.find(item => item.id === branch.id);
      rows.push({minute, timestamp: stamp, asset: branch.id, status: line ? 'tersambung' : 'terputus', rating_MVA: branch.ratingMVA,
        p_MW: line?.mw ?? null, q_MVAr: line?.mvar ?? null, loading_pct: line?.loading ?? null, current_A: line?.currentA ?? null, loss_MW: line?.lossMw ?? null});
      if (!line) continue;
      extreme(branch.kind === 'transformer' ? 'transformerLoad' : 'feederLoad', line.loading, minute, line.id);
      extreme('loading', line.loading, minute, line.id);
    }
    rows.push(...loadRows);
  }
  const coverage = {completed: intervalCount - failures, expected: intervalCount};
  if (failures) return {basis, scenario, coverage, topology, status: 'incomplete', metrics: {}, rows,
    message: `${failures} interval gagal konvergen. Metrik seluruh hari belum dapat dinilai.`};
  metrics.loading ??= {value: 0};
  for (const [metric, value] of Object.entries(totals)) metrics[metric] = {value};
  return {basis, scenario, coverage, topology, metrics, rows, loadTotals};
}
