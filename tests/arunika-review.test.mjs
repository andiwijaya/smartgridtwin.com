import assert from 'node:assert/strict';
import {test} from 'node:test';
import {arunikaTemplate} from '../engineering/arunika.mjs';
import {evaluateProject, importProject, newProject, newRevision, projectFileText, reopenRun, summarizeRun} from '../engineering/project-files.mjs';
import {solveDay} from '../engineering/project-model.mjs';
import {reviewCsv, reviewProjectSchema, verifyReview} from '../engineering/review-archive.mjs';
import {pairObservations, parseMeasurements, summarizeObservations} from '../engineering/review-observations.mjs';
import {assessRules, defaultRules, normalizePlan, normalizeRule, timeAt} from '../engineering/review-rules.mjs';
import {runReview} from '../engineering/review-run.mjs';
import {checksum} from '../engineering/study.mjs';

async function fixture() {
  const project = await newProject('Arunika QA P2');
  const reference = project.revisions[0];
  const alternative = await newRevision('F1 40 MVA', arunikaTemplate(14, 'upgraded'), reference.id);
  project.revisions.push(alternative);
  project.activeId = alternative.id;
  const plan = await normalizePlan({id: 'PLAN-1', name: 'Penerimaan', rules: defaultRules(reference.basis.criteria)});
  project.reviewPlans = [plan];
  const request = {referenceId: reference.id, alternativeId: alternative.id,
    referencePlanId: plan.id, alternativePlanId: plan.id, screen: true, start: 68, end: 76, exclusions: [], datasetIds: []};
  return {project, reference, alternative, plan, request};
}

const close = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
const fitRule = (id, metric, scope, asset, limit) => ({id, title: id, source: 'Fixture QA A', family: 'normal',
  metric, scope, asset, limit, evidence: 'both', window: 'window', start: 0, end: 3});

test('P2 screens all four Arunika branches and reconciles per-case evidence with P1', async () => {
  const {project, alternative, request} = await fixture();
  const packageFile = await runReview(project, request);
  assert.equal(packageFile.cases.length, 5);
  const normal = packageFile.cases[0].results.alternative;
  assert.equal(normal.status, 'pass');
  close(normal.metrics.loading.value, 90.48124655336952);
  const f1 = packageFile.cases.find(item => item.asset === 'F1').results.alternative;
  assert.equal(f1.status, 'fail');
  assert.deepEqual([f1.service.covered, f1.service.ens, f1.service.criticalEns], [8, 68, 40]);
  assert.deepEqual(f1.service.loadTotals.map(item => [item.asset, item.ens]), [['KOTA-BEBAN', 40], ['PABRIK-BEBAN', 28]]);
  assert.equal(f1.service.after.status, 'normal');
  assert.ok(f1.service.isolated.includes('PABRIK-BEBAN'));
  assert.equal(f1.trace.find(row => row.minute === 1020).current_A, null);
  for (const id of ['F1', 'T1']) {
    const p1 = solveDay(alternative.model, alternative.basis, {type: 'outage', asset: id, start: 68, end: 76});
    const p2 = packageFile.cases.find(item => item.asset === id).results.alternative;
    assert.equal(p2.service.ens, p1.metrics.ens.value);
    assert.equal(p2.service.criticalEns, p1.metrics.criticalEns.value);
  }
  assert.equal(packageFile.summary.alternative.executed, 4);
  assert.equal(packageFile.comparison, 'comparable');
  assert.equal(await verifyReview(packageFile), packageFile);
});

test('P2 holds comparison on changed demand, criteria and unmatched assets; cancellation leaves declared coverage', async () => {
  const {project, reference, alternative, request, plan} = await fixture();
  const plan2 = await normalizePlan({...plan, id: 'PLAN-2', parentId: plan.id,
    rules: plan.rules.map(rule => rule.id === 'normal-ens' ? {...rule, limit: 1} : rule)});
  project.reviewPlans.push(plan2);
  const changedDemand = await newRevision('Kebutuhan 4 MW', arunikaTemplate(4), reference.id);
  const modified = structuredClone(alternative);
  modified.model.branches.find(branch => branch.id === 'F-PABRIK').id = 'F-NEW';
  const newBranch = await newRevision('Aset baru', modified, alternative.id);
  project.revisions.push(changedDemand, newBranch);
  const [demand, criteria, cases] = await Promise.all([
    runReview(project, {...request, screen: false, alternativeId: changedDemand.id}),
    runReview(project, {...request, screen: false, alternativePlanId: plan2.id}),
    runReview(project, {...request, alternativeId: newBranch.id, exclusions: [{asset: 'T1', reason: 'Contoh pengecualian terdokumentasi'}]})
  ]);
  assert.equal(demand.cases[0].comparison.status, 'different-basis');
  assert.equal(criteria.cases[0].comparison.status, 'different-plan');
  assert.equal(cases.cases.find(item => item.asset === 'F-NEW').comparison.status, 'different-scope');
  assert.equal(cases.cases.find(item => item.asset === 'F1').comparison.status, 'comparable');
  assert.equal(cases.cases.find(item => item.asset === 'T1').comparison.status, 'excluded');
  assert.equal(cases.summary.alternative.excluded, 1);
  const abort = new AbortController();
  const partial = await runReview(project, request, {signal: abort.signal, onProgress: ({completed}) => { if (completed === 3) abort.abort(); }});
  assert.equal(partial.cancelled, true);
  assert.equal(partial.summary.reference.executed, 1);
  assert.equal(partial.summary.alternative.unfinished, 4);
  assert.equal(partial.summary.alternative.status, 'unknown');
  await verifyReview(partial);
});

test('measurement CSV validates grid, asset, units and provenance, and computes signed residuals and coverage', async () => {
  const {alternative} = await fixture();
  const metadata = {id: 'DATA-1', revisionId: alternative.id, caseId: 'normal', label: 'Demo', source: 'Fixture QA', origin: 'synthetic'};
  const first = timeAt(alternative.basis, 0);
  const rows = ['2026-12-11T00:00:00+07:00,Sumber,voltage_ll_rms,20100,V',
    `${timeAt(alternative.basis, 1)},Sumber,voltage_ll_rms,20,kV`, `${timeAt(alternative.basis, 2)},Sumber,voltage_ll_rms,19.90,kV`,
    `${first},F1,current_rms,0.102,kA`, `${timeAt(alternative.basis, 1)},F1,current_rms,99,A`, `${timeAt(alternative.basis, 2)},F1,current_rms,104,A`];
  const text = list => ['timestamp,asset_id,metric,value,unit', ...list].join('\n');
  const dataset = await parseMeasurements(text(rows), metadata, alternative);
  const reordered = await parseMeasurements(text([...rows].reverse()), metadata, alternative);
  assert.equal(dataset.sha256, reordered.sha256);
  await assert.rejects(parseMeasurements(text([...rows, `${first},Sumber,voltage_ll_rms,20,kV`]), metadata, alternative), /Baris 8.*Duplikat/);
  await assert.rejects(parseMeasurements(text([`${first},F1,voltage_ll_rms,20,kV`]), metadata, alternative), /tidak cocok/);
  await assert.rejects(parseMeasurements(text([`${first},Sumber,voltage_ll_rms,20,A`]), metadata, alternative), /satuan/);
  await assert.rejects(parseMeasurements(text(['2026-12-11T00:01:00+07:00,F1,current_rms,100,A']), metadata, alternative), /15 menit/);
  const result = {rows: Array.from({length: 3}, (_, index) => [
    {timestamp: timeAt(alternative.basis, index), minute: index * 15, status: 'normal'},
    {timestamp: timeAt(alternative.basis, index), minute: index * 15, asset: 'Sumber', voltage_pu: 1},
    {timestamp: timeAt(alternative.basis, index), minute: index * 15, asset: 'F1', current_A: 100}
  ]).flat()};
  const rules = [fitRule('V', 'voltageError', 'bus', 'Sumber', 0.15), fitRule('I', 'currentError', 'branch', 'F1', 3)].map(normalizeRule);
  const context = {scenario: {type: 'normal'}, revision: alternative};
  const pairs = pairObservations(dataset, result, alternative.model);
  const summaries = summarizeObservations(pairs);
  const voltage = summaries.find(item => item.metric === 'voltage_ll_rms');
  const current = summaries.find(item => item.metric === 'current_rms');
  close(voltage.bias, 0); close(voltage.mae, 0.2 / 3); close(voltage.maximum, 0.1);
  close(current.bias, 5 / 3); close(current.mae, 7 / 3); close(current.maximum, 4);
  assert.deepEqual(assessRules(rules, context, result.rows, pairs).map(item => item.status), ['pass', 'fail']);
  const incomplete = assessRules(rules, context, result.rows, pairs.filter(pair => pair.measured !== 104));
  assert.deepEqual([incomplete[1].status, incomplete[1].agreement.covered, incomplete[1].agreement.expected], ['unknown', 2, 3]);
  const disconnected = pairObservations(dataset, {rows: result.rows.filter(row => row.asset !== 'F1')}, alternative.model);
  assert.ok(disconnected.filter(pair => pair.asset === 'F1').every(pair => pair.simulated === null && pair.reason));
});

test('P2 retains proven violations when intervals or asset-specific samples are missing', async () => {
  const {alternative} = await fixture();
  const context = {scenario: {type: 'normal'}, revision: alternative};
  const timestamp = timeAt(alternative.basis, 0);
  const shared = {source: 'QA cakupan', evidence: 'simulation', family: 'normal', window: 'window', start: 0, end: 3};
  const rules = [
    normalizeRule({...shared, id: 'ENS', title: 'ENS', scope: 'network', metric: 'ens', limit: 0}),
    normalizeRule({...shared, id: 'V', title: 'Bus wajib', scope: 'bus', asset: 'Kota', metric: 'minVoltage', limit: 0.95})
  ];
  const rows = [{minute: 0, timestamp, ENS_MWh: 2}, {minute: 0, timestamp, asset: 'Kota', voltage_pu: null},
    {minute: 15, timestamp: timeAt(alternative.basis, 1), status: 'gagal konvergen'}];
  const result = assessRules(rules, context, rows, []);
  assert.deepEqual(result.map(entry => [entry.status, entry.simulation.covered, entry.simulation.expected]), [['fail', 1, 3], ['unknown', 0, 3]]);
  const draft = structuredClone(alternative);
  draft.model.branches.find(branch => branch.id === 'F1').rOhm = 100;
  const nonConverging = solveDay(draft.model, draft.basis, {type: 'normal'});
  assert.equal(nonConverging.status, 'incomplete');
  assert.ok(nonConverging.coverage.completed < nonConverging.coverage.expected);
});

test('archive opening preserves captured results across engine changes, supports replay and validates tamper and legacy summaries', async () => {
  const {project, reference, alternative, request} = await fixture();
  const fresh = await runReview(project, {...request, screen: false}, {build: 'candidate-A'});
  const {sha256: dropped, ...copy} = fresh;
  copy.solverVersion = 'radial-balanced/0.9.0';
  copy.evaluatorVersion = 'arunika-review/0.9.0';
  const historical = {...copy, sha256: await checksum(copy)};
  const fromFile = await importProject(JSON.stringify(historical));
  assert.equal(fromFile.schema, reviewProjectSchema);
  assert.equal(fromFile.reviews[0].sha256, historical.sha256);
  assert.equal(fromFile.reviews[0].cases[0].results.alternative.metrics.loading.value, fresh.cases[0].results.alternative.metrics.loading.value);
  const reopenedProject = await importProject(projectFileText(fromFile));
  assert.equal(reopenedProject.reviews[0].solverVersion, 'radial-balanced/0.9.0');
  const replay = await runReview(fromFile, request, {build: 'candidate-B', replayOf: historical.id});
  assert.equal(replay.replayOf, historical.id);
  assert.notEqual(replay.id, historical.id);
  assert.notEqual(replay.solverVersion, historical.solverVersion);
  assert.ok(reviewCsv(replay).includes('"normal-ens","ens","MWh","simulation","pass"'));
  const tampered = structuredClone(historical);
  tampered.cases[0].results.alternative.status = 'unknown';
  await assert.rejects(importProject(JSON.stringify(tampered)), /Checksum/);
  const p1 = summarizeRun(await evaluateProject(project, {referenceId: reference.id, alternativeId: alternative.id,
    referenceScenario: {type: 'normal'}, alternativeScenario: {type: 'normal'}}));
  project.runs = [{...p1, solverVersion: 'radial-balanced/0.9.0'}];
  delete project.reviewPlans;
  const legacy = await importProject(projectFileText(project));
  const view = await reopenRun(legacy, legacy.runs[0]);
  assert.equal(view.historical, true);
  assert.equal(view.alternative.rows.length, 0);
  assert.equal(view.alternative.metrics.loading.value, fresh.cases[0].results.alternative.metrics.loading.value);
  assert.equal(view.comparison.verdict, null);
});
