import {arunikaTemplate} from './arunika.mjs';
import {assetId, hoursPerStep, intervalCount, normalizeBasis, normalizeModel, normalizeScenario, projectCriteria,
  shortLabel, solveDay, solverVersion, stepMinutes, timestamp} from './project-model.mjs';
import {assessRun, canonicalJson, checksum, columnNames, comparisonOf, csvValue, runIdentity} from './study.mjs';

export const projectSchema = 'smartgridtwin-project/1';
const exportLimit = 20_000_000;

export function projectFileText(project) {
  const json = JSON.stringify(project, null, 2);
  if (json.length > exportLimit) throw new RangeError('Proyek melebihi batas ukuran berkas 20 MB.');
  return json;
}

export async function newRevision(label, draft, parentId = null) {
  const model = normalizeModel(draft.model);
  const basis = normalizeBasis(draft.basis, model);
  return {id: crypto.randomUUID(), parentId, label: shortLabel(label, 'Nama revisi'), createdAt: new Date().toISOString(), model, basis,
    identity: {modelSha256: await checksum(model), basisSha256: await checksum(basis)}};
}

export async function newProject(name) {
  const initial = await newRevision('Arunika awal', arunikaTemplate());
  return {schema: projectSchema, id: crypto.randomUUID(), name: shortLabel(name, 'Nama proyek'), origin: 'arunika-20kv-v1', generation: 0,
    activeId: initial.id, revisions: [initial], runs: []};
}

export function revisionById(project, id) {
  const revision = project.revisions.find(item => item.id === id);
  if (!revision) throw new RangeError('Revisi proyek tidak ditemukan.');
  return revision;
}

const runLabels = {normal: 'Normal dan sambungan', outage: 'Gangguan satu aset', sensitivity: 'Sensitivitas'};

export async function evaluateProject(project, request) {
  const a = revisionById(project, request.referenceId);
  const b = revisionById(project, request.alternativeId);
  const referenceScenario = normalizeScenario(request.referenceScenario, a.model);
  const alternativeScenario = normalizeScenario(request.alternativeScenario, b.model);
  const reference = assessRun({...solveDay(a.model, a.basis, referenceScenario), model: a.model}, projectCriteria(a.basis.criteria));
  const alternative = assessRun({...solveDay(b.model, b.basis, alternativeScenario), model: b.model}, projectCriteria(b.basis.criteria));
  const comparison = comparisonOf(reference, alternative);
  const [referenceIdentity, alternativeIdentity] = await Promise.all([runIdentity(reference), runIdentity(alternative)]);
  return {schema: 'smartgridtwin-project-run/1', id: crypto.randomUUID(), createdAt: new Date().toISOString(), solverVersion,
    label: runLabels[alternativeScenario.type], referenceId: a.id, alternativeId: b.id, referenceScenario, alternativeScenario,
    referenceIdentity, alternativeIdentity, comparison, reference, alternative};
}

export function summarizeRun(run) {
  const {reference, alternative, ...identity} = run;
  return {...identity, summaries: [reference, alternative].map(result => ({status: result.status, coverage: result.coverage,
    verdict: result.verdict, metrics: result.metrics, criteria: result.criteria}))};
}

export async function reopenRun(project, run) {
  if (run.solverVersion !== solverVersion) throw new RangeError('Versi solver arsip berbeda. Jalankan studi baru untuk versi saat ini.');
  const fresh = await evaluateProject(project, run);
  for (const key of ['referenceIdentity', 'alternativeIdentity']) {
    if (canonicalJson(fresh[key]) !== canonicalJson(run[key])) throw new RangeError('Identitas run tidak cocok dengan revisi proyek.');
  }
  return {...fresh, id: run.id, createdAt: run.createdAt};
}

function dateText(input) {
  if (typeof input !== 'string' || !Number.isFinite(Date.parse(input))) throw new RangeError('Waktu rekaman tidak sah.');
  return new Date(input).toISOString();
}

export async function importProject(text) {
  if (typeof text !== 'string' || text.length > exportLimit) throw new RangeError('Berkas proyek melebihi batas 20 MB.');
  const raw = JSON.parse(text);
  if (raw?.schema !== projectSchema) throw new RangeError('Skema berkas proyek belum didukung.');
  if (!Array.isArray(raw.revisions) || !raw.revisions.length || raw.revisions.length > 100 || !Array.isArray(raw.runs) || raw.runs.length > 100) {
    throw new RangeError('Gunakan proyek dengan 1–100 revisi dan paling banyak 100 bukti.');
  }
  assetId(raw.id);
  const revisions = [];
  for (const entry of raw.revisions) {
    const id = assetId(entry.id);
    if (revisions.some(revision => revision.id === id)) throw new RangeError(`Revisi ${id} ganda.`);
    if (entry.parentId !== null && !revisions.some(revision => revision.id === entry.parentId)) throw new RangeError('Induk revisi harus tercantum sebelum turunannya.');
    const normalized = await newRevision(entry.label, entry, entry.parentId);
    if (canonicalJson(normalized.identity) !== canonicalJson(entry.identity)) throw new RangeError(`Identitas revisi ${entry.label} tidak cocok.`);
    revisions.push({...normalized, id, createdAt: dateText(entry.createdAt)});
  }
  const project = {schema: projectSchema, id: crypto.randomUUID(), name: shortLabel(raw.name, 'Nama proyek'), origin: shortLabel(raw.origin, 'Asal proyek'),
    copiedFrom: raw.id, generation: 0, activeId: assetId(raw.activeId), revisions, runs: []};
  revisionById(project, project.activeId);
  for (const entry of raw.runs) {
    const id = assetId(entry.id);
    if (project.runs.some(run => run.id === id)) throw new RangeError(`ID bukti ${id} ganda.`);
    // Recompute all results rather than accepting verdicts from the file.
    project.runs.push(summarizeRun(await reopenRun(project, {...entry, id, createdAt: dateText(entry.createdAt)})));
  }
  return project;
}

export function projectCsv(project, run) {
  const names = columnNames(run.reference, run.alternative);
  const lines = [['project_id', 'run_id', 'solver_version', 'variant', 'revision_id', 'basis_sha256', 'model_sha256', 'scenario_sha256',
    'assessment', ...names].join(',')];
  for (const [variant, result, identity, revision] of [['reference', run.reference, run.referenceIdentity, run.referenceId],
    ['alternative', run.alternative, run.alternativeIdentity, run.alternativeId]]) {
    for (const row of result.rows) lines.push([project.id, run.id, run.solverVersion, variant, revision, identity.basisSha256,
      identity.modelSha256, identity.scenarioSha256, run.comparison.status, ...names.map(key => row[key])].map(csvValue).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

// A cell can be quoted, including escaped double quotes. Each data record has exactly four cells.
function csvRecords(text) {
  return text.replace(/^\uFEFF/, '').trimEnd().split(/\r\n|\r|\n/).map((line, index) => {
    const pieces = line.match(/(?:"(?:[^"\r\n]|"")*"|[^,\"]*)(?:,|$)/g) ?? [];
    if (pieces.join('') !== line) throw new RangeError(`Baris ${index + 1}: format CSV tidak sah.`);
    if (pieces.at(-1) === '' && !line.endsWith(',')) pieces.pop();
    return pieces.map(value => value.replace(/,$/, '').replace(/^"(.*)"$/, '$1').replaceAll('""', '"').trim());
  });
}

export function parseProfiles(text, model, prior, name) {
  if (typeof text !== 'string' || text.length > 2_000_000) throw new RangeError('CSV melebihi batas 2 MB.');
  const [header, ...records] = csvRecords(text);
  if (header.join(',') !== 'timestamp,load_id,p_kw,q_kvar') throw new RangeError('Header wajib timestamp,load_id,p_kw,q_kvar.');
  const ids = new Set(model.loads.map(load => load.id));
  if (records.length !== ids.size * intervalCount) throw new RangeError(`Diharapkan ${ids.size * intervalCount} baris profil untuk ${ids.size} beban.`);
  const byId = new Map(model.loads.map(load => [load.id, new Map()]));
  const toPower = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i;
  let start = Infinity;
  records.forEach(([time, id, p, q, ...remaining], index) => {
    try {
      if (remaining.length || !toPower.test(p) || !toPower.test(q)) throw new RangeError('P dan Q harus angka desimal dan setiap baris harus memiliki empat kolom.');
      const profile = byId.get(id);
      if (!profile) throw new RangeError(`Beban ${id} tidak ditemukan.`);
      const epoch = timestamp(time);
      if (profile.has(epoch)) throw new RangeError(`Timestamp ganda untuk ${id}.`);
      profile.set(epoch, [Number(p), Number(q)]);
      start = Math.min(start, epoch);
    } catch (error) {
      throw new RangeError(`Baris ${index + 2}: ${error.message}`);
    }
  });
  const demands = [...byId].map(([id, profile]) => ({id, critical: prior.demands.find(load => load.id === id)?.critical ?? false,
    samples: Array.from({length: intervalCount}, (_, i) => {
      const epoch = start + i * stepMinutes * 60_000;
      if (!profile.has(epoch)) throw new RangeError(`Profil ${id} kehilangan interval ${new Date(epoch).toISOString()}.`);
      return profile.get(epoch);
    })}));
  return normalizeBasis({...prior, start: new Date(start).toISOString().replace('.000Z', 'Z'), provenance: shortLabel(name, 'Nama profil'), demands}, model);
}

export function profileCsv(basis) {
  const start = timestamp(basis.start);
  const lines = ['timestamp,load_id,p_kw,q_kvar'];
  for (let interval = 0; interval < intervalCount; interval++) {
    const stamp = new Date(start + interval * stepMinutes * 60_000).toISOString().replace('.000Z', 'Z');
    for (const load of basis.demands) lines.push([stamp, load.id, ...load.samples[interval]].join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

export function profilePreview(basis) {
  const totals = Array.from({length: intervalCount}, (_, interval) => basis.demands.reduce((sum, load) => sum + load.samples[interval][0], 0));
  return {peakKW: Math.max(...totals), energyKWh: totals.reduce((sum, p) => sum + p * hoursPerStep, 0)};
}
