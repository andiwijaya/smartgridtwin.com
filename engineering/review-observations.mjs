import {assetId, intervalCount, shortLabel, stepMinutes, timestamp} from './project-model.mjs';
import {checksum, csvRecords} from './study.mjs';
import {intervalWindow, timeAt} from './review-rules.mjs';

export const observationHeader = 'timestamp,asset_id,metric,value,unit';
export const observationMetrics = {
  voltage_ll_rms: {type: 'buses', column: 'voltage_pu', unit: 'kV', factors: {V: 0.001, kV: 1}},
  current_rms: {type: 'branches', column: 'current_A', unit: 'A', factors: {A: 1, kA: 1000}}
};
const decimal = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i;

export function caseScenario(caseId, start, end, model) {
  if (caseId === 'normal') return {type: 'normal', cap: null};
  if (typeof caseId !== 'string' || !caseId.startsWith('outage:')) throw new RangeError('Kasus pengukuran tidak dikenal.');
  const asset = assetId(caseId.slice(7));
  if (!model.branches.some(branch => branch.id === asset)) throw new RangeError(`Aset gangguan ${asset} tidak ada pada revisi ini.`);
  return {type: 'outage', asset, ...intervalWindow(start, end), cap: null};
}

function normalizer(revision) {
  const assetIds = Object.fromEntries(['buses', 'branches'].map(type => [type, new Set(revision.model[type].map(asset => asset.id))]));
  const seen = new Set();
  const epoch = timestamp(revision.basis.start);
  return ({timestamp: time, asset, metric, value, unit}) => {
    const definition = Object.hasOwn(observationMetrics, metric) && observationMetrics[metric];
    if (!definition || !Object.hasOwn(definition.factors, unit)) throw new RangeError('Metrik atau satuan pengukuran tidak didukung.');
    if (!assetIds[definition.type].has(asset)) throw new RangeError(`Aset ${asset} tidak cocok dengan metrik pada revisi ini.`);
    const stampInput = typeof time === 'string' ? time.replace(/\.0{1,3}(?=Z$|[+-]\d{2}:\d{2}$)/, '') : time;
    const index = (timestamp(stampInput) - epoch) / (stepMinutes * 60_000);
    if (!Number.isInteger(index) || index < 0 || index >= intervalCount) throw new RangeError('Timestamp di luar horizon atau grid 15 menit.');
    if (!Number.isFinite(value) || value < 0 || !Number.isFinite(value * definition.factors[unit])) {
      throw new RangeError('Nilai pengukuran harus terhingga dan nonnegatif.');
    }
    const stamp = timeAt(revision.basis, index);
    const key = `${stamp}|${asset}|${metric}`;
    if (seen.has(key)) throw new RangeError('Duplikat waktu, aset, dan metrik setelah normalisasi zona.');
    seen.add(key);
    return {timestamp: stamp, asset, metric, value: value * definition.factors[unit], unit: definition.unit};
  };
}

export async function normalizeDataset(raw, revision) {
  if (!['synthetic', 'field'].includes(raw?.origin) || raw.revisionId !== revision.id || !Array.isArray(raw.rows) ||
      !raw.rows.length || raw.rows.length > (revision.model.buses.length + revision.model.branches.length) * intervalCount) {
    throw new RangeError('Metadata atau jumlah observasi tidak sah untuk revisi yang dipilih.');
  }
  const context = caseScenario(raw.caseId, raw.start, raw.end, revision.model);
  const canon = normalizer(revision);
  const rows = raw.rows.map(canon).sort((a, b) => a.timestamp.localeCompare(b.timestamp) ||
    a.asset.localeCompare(b.asset, 'en') || a.metric.localeCompare(b.metric));
  const provenance = {label: shortLabel(raw.label, 'Nama dataset'), source: shortLabel(raw.source, 'Rujukan alat atau dokumen'), origin: raw.origin};
  const observationSha256 = await checksum({rows, context, origin: raw.origin, source: provenance.source});
  const data = {id: assetId(raw.id), revisionId: revision.id, caseId: raw.caseId, start: context.start ?? null, end: context.end ?? null,
    ...provenance, rows, observationSha256};
  return {...data, sha256: await checksum(data)};
}

export async function parseMeasurements(text, metadata, revision) {
  if (typeof text !== 'string' || text.length > 2_000_000) throw new RangeError('CSV pengukuran melebihi batas 2 MB.');
  const [header, ...records] = csvRecords(text);
  if (header.join(',') !== observationHeader) throw new RangeError(`Header wajib ${observationHeader}.`);
  const canon = normalizer(revision);
  const errors = [];
  const rows = [];
  for (const [index, record] of records.entries()) {
    try {
      const [time, asset, metric, value, unit] = record;
      if (record.length !== 5 || !decimal.test(value)) throw new RangeError('Diperlukan lima kolom dan angka desimal.');
      rows.push(canon({timestamp: time, asset, metric, value: Number(value), unit}));
    } catch (error) {
      errors.push(`Baris ${index + 2}: ${error.message}`);
    }
  }
  if (errors.length) throw new RangeError(`${errors.length} baris bermasalah. ${errors.slice(0, 8).join(' ')}`);
  return normalizeDataset({...metadata, rows}, revision);
}

export function pairObservations(dataset, result, model) {
  if (!dataset) return [];
  const grid = new Map();
  const solved = new Set();
  for (const row of result.rows) {
    if (row.asset) grid.set(`${row.timestamp}|${row.asset}`, row);
    else if (row.status !== 'gagal konvergen') solved.add(row.timestamp);
  }
  return dataset.rows.map(observation => {
    const {asset, timestamp: time, metric, value, unit} = observation;
    const {column} = observationMetrics[metric];
    const sample = grid.get(`${time}|${asset}`)?.[column];
    const simulated = Number.isFinite(sample) ? sample * (metric === 'voltage_ll_rms' ? model.baseKV : 1) : null;
    return {asset, timestamp: time, metric, unit, simulated, measured: value,
      residual: simulated === null ? null : value - simulated,
      reason: simulated === null ? solved.has(time) ? 'Aset tidak bertegangan atau cabang terputus.' : 'Interval gagal konvergen.' : ''};
  });
}

export function summarizeObservations(pairs) {
  const groups = new Map();
  for (const pair of pairs) {
    const key = `${pair.asset}|${pair.metric}`;
    const group = groups.get(key) ?? {asset: pair.asset, metric: pair.metric, unit: pair.unit, available: 0, paired: 0,
      sum: 0, absolute: 0, maximum: null, timestamp: null};
    group.available += 1;
    if (pair.residual !== null) {
      group.paired += 1;
      group.sum += pair.residual;
      group.absolute += Math.abs(pair.residual);
      if (group.maximum === null || Math.abs(pair.residual) > group.maximum) {
        group.maximum = Math.abs(pair.residual);
        group.timestamp = pair.timestamp;
      }
    }
    groups.set(key, group);
  }
  return [...groups.values()].map(({sum, absolute, ...group}) => ({...group,
    bias: group.paired ? sum / group.paired : null, mae: group.paired ? absolute / group.paired : null}));
}
