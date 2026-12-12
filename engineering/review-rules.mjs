import {assetId, hoursPerStep, intervalCount, shortLabel, stepMinutes} from './project-model.mjs';
import {checksum} from './study.mjs';

export const evaluatorVersion = 'arunika-review/2.0.0';
export const decisions = {pass: 'Memenuhi', fail: 'Melanggar', unknown: 'Belum dapat dinilai'};
export const metrics = {
  minVoltage: {label: 'Tegangan minimum', unit: 'p.u.', scope: ['network', 'bus'], operator: '≥', observation: 'voltage_ll_rms'},
  maxVoltage: {label: 'Tegangan maksimum', unit: 'p.u.', scope: ['network', 'bus'], operator: '≤', observation: 'voltage_ll_rms'},
  loading: {label: 'Pembebanan maksimum', unit: '%', scope: ['network', 'branch'], operator: '≤'},
  current: {label: 'Arus maksimum', unit: 'A', scope: ['network', 'branch'], operator: '≤', observation: 'current_rms'},
  ens: {label: 'Energi tidak terlayani', unit: 'MWh', scope: ['network'], operator: '≤'},
  criticalEns: {label: 'ENS beban kritis', unit: 'MWh', scope: ['critical'], operator: '≤'},
  voltageError: {label: 'Selisih tegangan absolut maksimum', unit: 'kV', scope: ['bus'], operator: '≤', observation: 'voltage_ll_rms', fit: true},
  currentError: {label: 'Selisih arus absolut maksimum', unit: 'A', scope: ['branch'], operator: '≤', observation: 'current_rms', fit: true}
};

export function intervalWindow(start, end) {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > intervalCount || start >= end) {
    throw new RangeError('Jendela harus berada pada grid 15 menit dengan akhir sesudah awal.');
  }
  return {start, end};
}

export function timeAt(basis, interval) {
  return new Date(Date.parse(basis.start) + interval * stepMinutes * 60_000).toISOString();
}

export function normalizeRule(raw) {
  const metric = Object.hasOwn(metrics, raw?.metric) && metrics[raw.metric];
  if (!metric || !metric.scope.includes(raw.scope) || !['normal', 'outage'].includes(raw.family)) {
    throw new RangeError('Metrik, cakupan aset atau keluarga uji tidak sesuai.');
  }
  if (!['simulation', 'measurement', 'both'].includes(raw.evidence) ||
      (!metric.observation && raw.evidence !== 'simulation') || (metric.fit && raw.evidence !== 'both') ||
      (raw.evidence !== 'simulation' && !['bus', 'branch'].includes(raw.scope))) {
    throw new RangeError('Pilih sumber bukti yang sesuai. Pengukuran wajib merujuk satu aset.');
  }
  const limit = raw.limit;
  if (!Number.isFinite(limit) || limit < 0) throw new RangeError('Ambang harus berupa bilangan terhingga dan nonnegatif.');
  if (!['window', 'event'].includes(raw.window) || (raw.family === 'normal' && raw.window === 'event')) {
    throw new RangeError('Jendela kejadian hanya tersedia untuk gangguan.');
  }
  const window = raw.window === 'event' ? null : intervalWindow(raw.start, raw.end);
  return {id: assetId(raw.id), title: shortLabel(raw.title, 'Judul kriteria'), source: shortLabel(raw.source, 'Rujukan kriteria'),
    family: raw.family, scope: raw.scope, asset: ['bus', 'branch'].includes(raw.scope) ? assetId(raw.asset) : null,
    metric: raw.metric, limit, evidence: raw.evidence, window: raw.window, start: window?.start ?? null, end: window?.end ?? null};
}

export function defaultRules({minPu, maxPu, maxLoading, maxEns}) {
  const defaults = [
    ['vmin', 'minVoltage', minPu], ['vmax', 'maxVoltage', maxPu],
    ['loading', 'loading', maxLoading], ['ens', 'ens', maxEns]
  ];
  return ['normal', 'outage'].flatMap(family => [...defaults, ...(family === 'outage' ? [['critical', 'criticalEns', maxEns]] : [])]
    .map(([id, metric, limit]) => normalizeRule({
      id: `${family}-${id}`, title: metrics[metric].label, source: 'Batas contoh Arunika · P1',
      family, scope: metric === 'criticalEns' ? 'critical' : 'network', metric, limit, evidence: 'simulation',
      window: family === 'outage' ? 'event' : 'window', start: 0, end: intervalCount
    })));
}

export async function normalizePlan(raw) {
  if (!Array.isArray(raw?.rules) || !raw.rules.length) throw new RangeError('Rencana memerlukan setidaknya satu kriteria.');
  const rules = raw.rules.map(normalizeRule).sort((a, b) => a.id.localeCompare(b.id, 'en'));
  if (new Set(rules.map(rule => rule.id)).size !== rules.length) throw new RangeError('ID kriteria harus unik.');
  const content = {name: shortLabel(raw.name, 'Nama rencana'), rules};
  return {id: assetId(raw.id), parentId: raw.parentId == null ? null : assetId(raw.parentId), ...content, sha256: await checksum(content)};
}

export function summaryDecision(items) {
  if (items.some(item => item.status === 'fail')) return 'fail';
  return !items.length || items.some(item => item.status !== 'pass') ? 'unknown' : 'pass';
}

function resultFor(rule, samples, expected, sum = false) {
  const {operator} = metrics[rule.metric];
  const maximum = operator === '≤';
  let selected = null;
  let total = 0;
  for (const sample of samples) {
    total += sample.value;
    if (!selected || (maximum ? sample.value > selected.value : sample.value < selected.value)) selected = sample;
  }
  const value = selected ? sum ? total : selected.value : null;
  const margin = value === null ? null : maximum ? rule.limit - value : value - rule.limit;
  const status = margin < 0 ? 'fail' : expected > 0 && samples.length === expected ? 'pass' : 'unknown';
  const partial = sum && samples.length < expected;
  return {status, value: partial ? null : value, subtotal: partial ? value : null, limit: rule.limit, margin, covered: samples.length, expected,
    asset: selected?.asset ?? null, timestamp: selected?.timestamp ?? null,
    reason: samples.length < expected ? 'Cakupan interval atau pengukuran belum lengkap.' :
      !expected ? 'Aset belum punya sampel yang berlaku.' : ''};
}

function simulationSamples(rule, context, rows) {
  const {revision} = context;
  const [start, end] = rule.window === 'event' ? [context.scenario.start, context.scenario.end] : [rule.start, rule.end];
  const network = rule.scope === 'network';
  const energy = ['ens', 'criticalEns'].includes(rule.metric);
  const voltage = ['minVoltage', 'maxVoltage'].includes(rule.metric);
  const candidates = voltage ? revision.model.buses : revision.model.branches;
  const ids = new Set(candidates.map(item => item.id));
  const criticalIds = new Set(revision.basis.demands.filter(item => item.critical).map(item => item.id));
  const totals = new Map();
  const samplesByTime = new Map();
  for (const row of rows) {
    const index = row.minute / stepMinutes;
    if (index < start || index >= end) continue;
    if (energy) {
      if (rule.metric === 'ens' && !row.asset && Number.isFinite(row.ENS_MWh)) totals.set(row.timestamp, row.ENS_MWh);
      if (rule.metric === 'criticalEns') {
        if (!row.asset && Number.isFinite(row.ENS_MWh)) totals.set(row.timestamp, 0);
        if (criticalIds.has(row.asset) && Number.isFinite(row.ENS_MWh)) totals.set(row.timestamp, (totals.get(row.timestamp) ?? 0) + row.ENS_MWh);
      }
      continue;
    }
    const value = row[voltage ? 'voltage_pu' : rule.metric === 'current' ? 'current_A' : 'loading_pct'];
    if ((network ? ids.has(row.asset) : row.asset === rule.asset) && Number.isFinite(value)) {
      const previous = samplesByTime.get(row.timestamp);
      if (!previous || (rule.metric === 'minVoltage' ? value < previous.value : value > previous.value)) {
        samplesByTime.set(row.timestamp, {value, timestamp: row.timestamp, asset: row.asset, row});
      }
    }
  }
  const samples = energy ? [...totals].map(([timestamp, value]) => ({timestamp, value, asset: rule.scope})) : [...samplesByTime.values()];
  return {start, end, samples, sum: energy};
}

export function assessRules(rules, context, rows, pairs) {
  return rules.filter(rule => rule.family === context.scenario.type).map(rule => {
    const metric = metrics[rule.metric];
    const {start, end, samples, sum} = simulationSamples(rule, context, rows);
    const expected = end - start;
    const from = timeAt(context.revision.basis, start);
    const to = timeAt(context.revision.basis, end);
    const observations = pairs.filter(pair => pair.asset === rule.asset && pair.metric === metric.observation &&
      pair.timestamp >= from && pair.timestamp < to);
    const timed = (pair, value) => ({asset: pair.asset, timestamp: pair.timestamp, value});
    const simulation = !metric.fit && rule.evidence !== 'measurement' ? resultFor(rule, samples, expected, sum) : null;
    const measured = !metric.fit && rule.evidence !== 'simulation' ? resultFor(rule, observations.map(pair =>
      timed(pair, metric.unit === 'p.u.' ? pair.measured / context.revision.model.baseKV : pair.measured)), expected) : null;
    const agreement = metric.fit ? resultFor(rule, observations.filter(pair => pair.residual !== null).map(pair =>
      timed(pair, Math.abs(pair.residual))), expected) : null;
    const status = summaryDecision([simulation, measured, agreement].filter(Boolean));
    const evidenceRows = samples.filter(sample => sample.timestamp === simulation?.timestamp)
      .map(sample => sample.row ?? {timestamp: sample.timestamp, asset: sample.asset, ENS_MWh: sample.value});
    return {ruleId: rule.id, status, simulation, measured, agreement, from, to, evidenceRows};
  });
}

export function relatedIntervals(result, context) {
  const {scenario, revision} = context;
  const start = scenario.start ?? 0;
  const end = scenario.end ?? intervalCount;
  const graph = result.rows.filter(row => row.minute >= start * stepMinutes && row.minute < end * stepMinutes);
  const isolated = [...new Set(graph.filter(row => row.status === 'terisolasi').map(row => row.asset))].sort();
  const network = graph.filter(row => !row.asset && Number.isFinite(row.ENS_MWh));
  const critical = new Set(revision.basis.demands.filter(load => load.critical).map(load => load.id));
  const loads = new Map();
  for (const row of graph) {
    if (!Number.isFinite(row.request_kW)) continue;
    const totals = loads.get(row.asset) ?? {asset: row.asset, bus: row.bus, critical: critical.has(row.asset), requested: 0, served: 0, ens: 0};
    totals.requested += row.request_kW / 1000 * hoursPerStep;
    totals.served += row.served_kW / 1000 * hoursPerStep;
    totals.ens += row.ENS_MWh;
    loads.set(row.asset, totals);
  }
  const loadTotals = [...loads.values()];
  const criticalEns = loadTotals.reduce((value, item) => value + (item.critical ? item.ens : 0), 0);
  const before = result.rows.find(row => !row.asset && row.minute === (start - 1) * stepMinutes);
  const after = result.rows.find(row => !row.asset && row.minute === end * stepMinutes);
  const complete = network.length === end - start;
  const ens = network.reduce((sum, row) => sum + row.ENS_MWh, 0);
  return {from: timeAt(revision.basis, start), to: timeAt(revision.basis, end), minutes: (end - start) * stepMinutes,
    requested: complete ? network.reduce((sum, row) => sum + row.request_MW * hoursPerStep, 0) : null,
    served: complete ? network.reduce((sum, row) => sum + row.served_MW * hoursPerStep, 0) : null,
    ens: complete ? ens : null, criticalEns: complete ? criticalEns : null,
    subtotal: !complete && network.length ? {ens, criticalEns, loadTotals} : null,
    loadTotals: complete ? loadTotals : [], isolated, covered: network.length,
    expected: end - start, before: before ?? null, after: after ?? null};
}
