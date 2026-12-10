import assert from 'node:assert/strict';
import {test} from 'node:test';
import {arunikaStudy, arunikaTemplate} from '../engineering/arunika.mjs';
import {evaluateProject, importProject, newProject, newRevision, parseProfiles, profileCsv, profilePreview,
  projectCsv, projectFileText, reopenRun, summarizeRun} from '../engineering/project-files.mjs';
import {intervalCount, normalizeBasis, normalizeModel, solveDay} from '../engineering/project-model.mjs';
import {checksum, comparisonOf, createEvidence, restoreComparison, runStudy} from '../engineering/study.mjs';

const normal = {type: 'normal'};
const baseRun = (id, scenario = normal) => ({referenceId: id, alternativeId: id, referenceScenario: normal, alternativeScenario: scenario});

test('Arunika keeps a 14 MW design comparison distinct from a lower-demand scenario', async () => {
  const a = runStudy(arunikaStudy, arunikaStudy.reference);
  const b = runStudy(arunikaStudy, {...a.input, capMW: 4});
  const c = runStudy(arunikaStudy, {...a.input, factoryMW: 4, capMW: 4});
  const d = runStudy(arunikaStudy, {...a.input, feeder: 'upgraded'});
  assert.equal(a.metrics.feederLoad.value.toFixed(2), '139.88');
  assert.deepEqual(comparisonOf(a, b), {status: 'comparable', verdict: 'fail'});
  assert.equal(b.metrics.feederLoad.value.toFixed(2), '96.98');
  assert.deepEqual([b.metrics.factoryRequested.value, b.metrics.factoryServed.value, b.metrics.factoryEns.value], [168, 48, 120]);
  assert.equal(c.metrics.factoryEns.value, 0);
  assert.deepEqual(comparisonOf(a, c), {status: 'different-basis', verdict: null});
  assert.deepEqual(comparisonOf(c, c), {status: 'comparable', verdict: 'pass'});
  assert.deepEqual(comparisonOf(a, d), {status: 'comparable', verdict: 'pass'});
  assert.equal(d.metrics.feederLoad.value.toFixed(2), '90.48');
  const exportOld = {...await createEvidence(arunikaStudy, a, c), schema: 'smartgridtwin-study/1', modelVersion: '1.0.0'};
  const migrated = await restoreComparison(arunikaStudy, JSON.stringify(exportOld));
  assert.equal(migrated.rebased, true);
  assert.equal(migrated.reference.factoryMW, 4);
  const switched = await createEvidence(arunikaStudy, a, c);
  await assert.rejects(restoreComparison(arunikaStudy, JSON.stringify(switched)), /berbeda/);
  const forged = await createEvidence(arunikaStudy, a, b);
  forged.alternative.input.capMW = 13;
  await assert.rejects(restoreComparison(arunikaStudy, JSON.stringify(forged)), /Identitas/);
});

test('CSV profiles normalize timing and order and reject missing, duplicate, or unsupported input', async () => {
  const {model, basis} = arunikaTemplate();
  const text = profileCsv(basis);
  const [header, ...rows] = text.trim().split('\r\n');
  const importedA = parseProfiles(text, model, basis, 'fixture.csv');
  const importedB = parseProfiles(`${header}\n${rows.slice().reverse().join('\n')}`, model, basis, 'fixture.csv');
  assert.equal(await checksum(importedA), await checksum(importedB));
  assert.equal(importedA.start, '2026-12-10T17:00:00Z');
  assert.equal(profilePreview(importedB).peakKW, 34_000);
  assert.throws(() => parseProfiles(`${header}\n${rows.slice(1).join('\n')}`, model, basis, 'missing'), /baris profil/);
  const invalid = [...rows];
  invalid[1] = invalid[0];
  assert.throws(() => parseProfiles(`${header}\n${invalid.join('\n')}`, model, basis, 'duplicate'), /ganda/);
  assert.throws(() => parseProfiles(text.replace('KOTA-BEBAN', 'Unknown'), model, basis, 'wrong'), /tidak ditemukan/);
  assert.throws(() => parseProfiles(text.replace('17:00:00Z', '17:00:00'), model, basis, 'wrong'), /ISO 8601/);
  assert.throws(() => parseProfiles(text.replace('2026-12-10', '2026-02-30'), model, basis, 'wrong'), /Tanggal/);
  const changedQ = structuredClone(importedA);
  changedQ.demands[0].samples[1][1] += 5;
  assert.notEqual(await checksum(changedQ), await checksum(importedA));
});

test('a two-bus user project matches a closed-form reference and accounts for multiple loads on the same bus', () => {
  const model = normalizeModel({source: 'Root', sourcePu: 1, baseKV: 1, baseMVA: 1,
    buses: [{id: 'Root', label: 'Root'}, {id: 'End', label: 'End'}],
    branches: [{id: 'Line', label: 'Line', kind: 'feeder', from: 'Root', to: 'End', rOhm: 0.1, xOhm: 0, ratingMVA: 1}],
    loads: [{id: 'A', label: 'A', bus: 'End'}, {id: 'B', label: 'B', bus: 'End'}]});
  const {basis} = arunikaTemplate();
  const input = normalizeBasis({...basis, demands: [{id: 'A', critical: true, samples: Array.from({length: 96}, () => [400, 0])},
    {id: 'B', critical: false, samples: Array.from({length: 96}, () => [200, 0])}]}, model);
  const actual = solveDay(model, input, normal);
  const voltage = (1 + Math.sqrt(1 - 4 * 0.1 * 0.6)) / 2;
  assert.ok(Math.abs(actual.metrics.minimumVoltage.value - voltage) < 1e-9);
  assert.ok(Math.abs(actual.metrics.losses.value - 24 * 0.1 * (0.6 / voltage) ** 2) < 1e-8);
  const off = solveDay(model, input, {type: 'outage', asset: 'Line', start: 0, end: 8});
  assert.ok(Math.abs(off.metrics.ens.value - 1.2) < 1e-9);
  assert.ok(Math.abs(off.metrics.criticalEns.value - 0.8) < 1e-9);
  assert.throws(() => normalizeModel({...model, branches: [{...model.branches[0], to: 'Root'}]}), /induk/);
});

test('one project revision anchors design, outage, sensitivity and reopens archived evidence from a portable copy', async () => {
  const project = await newProject('Contoh QA');
  const original = project.revisions[0];
  const model = structuredClone(original.model);
  Object.assign(model.branches.find(branch => branch.id === 'F1'), {ratingMVA: 40, rOhm: 0.07, xOhm: 0.15});
  const reinforced = await newRevision('Penguatan', {...original, model}, original.id);
  project.revisions.push(reinforced);
  project.activeId = reinforced.id;
  assert.equal(original.identity.basisSha256, reinforced.identity.basisSha256);
  assert.notEqual(original.identity.modelSha256, reinforced.identity.modelSha256);
  const runA = await evaluateProject(project, {...baseRun(reinforced.id), referenceId: original.id});
  assert.equal(runA.reference.verdict, 'fail');
  assert.equal(runA.alternative.verdict, 'pass');
  const runB = await evaluateProject(project, baseRun(reinforced.id, {type: 'outage', asset: 'F1', start: 68, end: 76}));
  assert.deepEqual([runB.alternative.loadTotals['KOTA-BEBAN'].ens, runB.alternative.loadTotals['PABRIK-BEBAN'].ens, runB.alternative.metrics.outage.value], [40, 28, 120]);
  assert.equal(runB.referenceIdentity.basisSha256, runB.alternativeIdentity.basisSha256);
  const sensitivity = {type: 'sensitivity', load: 'KOTA-BEBAN', factor: 1.4};
  const runC = await evaluateProject(project, baseRun(reinforced.id, sensitivity));
  assert.equal(runC.comparison.status, 'different-basis');
  assert.equal(runC.alternativeIdentity.modelSha256, runB.alternativeIdentity.modelSha256);
  const paired = await evaluateProject(project, {...baseRun(reinforced.id, sensitivity), referenceId: original.id, referenceScenario: sensitivity});
  assert.equal(paired.comparison.status, 'comparable');
  project.runs.push(summarizeRun(runA), summarizeRun(runB), summarizeRun(runC));
  const restored = await importProject(projectFileText(project));
  assert.notEqual(restored.id, project.id);
  assert.equal(restored.copiedFrom, project.id);
  const reproduced = await reopenRun(restored, restored.runs[1]);
  assert.deepEqual(reproduced.alternative.metrics, runB.alternative.metrics);
  assert.match(projectCsv(restored, reproduced), /run_id,solver_version,variant,revision_id,basis_sha256/);
  const modified = structuredClone(project);
  modified.revisions[1].model.baseKV = 19;
  await assert.rejects(importProject(projectFileText(modified)), /Identitas revisi/);
  modified.revisions[1] = project.revisions[1];
  modified.runs[1].alternativeScenario.asset = 'F-KOTA';
  await assert.rejects(importProject(projectFileText(modified)), /Identitas run/);
});
