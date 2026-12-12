import {assetId, shortLabel, solveDay, solverVersion, stepMinutes} from './project-model.mjs';
import {assessRules, evaluatorVersion, intervalWindow, relatedIntervals, summaryDecision, timeAt} from './review-rules.mjs';
import {caseScenario, pairObservations, summarizeObservations} from './review-observations.mjs';
import {checksum} from './study.mjs';

import {acceptance, mandatoryChecks} from './acceptance.mjs';

export const reviewSchema = 'smartgridtwin-arunika-review/2';
export const legacyReview = 'smartgridtwin-arunika-review/1';
export const reviewSides = ['reference', 'alternative'];

export function reviewScope(reference, alternative, request) {
  if (typeof request.screen !== 'boolean') throw new RangeError('Pilih cakupan studi yang sah.');
  const window = request.screen ? intervalWindow(request.start, request.end) : {start: null, end: null};
  const maps = [reference, alternative].map(revision => new Map(revision.model.branches.map(branch => [branch.id, branch])));
  const ids = request.screen ? [...new Set(maps.flatMap(map => [...map.keys()]))].sort() : [];
  if (!Array.isArray(request.exclusions)) throw new RangeError('Daftar pengecualian tidak sah.');
  const exclusions = new Map();
  for (const item of request.exclusions) {
    const id = assetId(item.asset);
    if (!ids.includes(id) || exclusions.has(id)) throw new RangeError(`Pengecualian ${id} tidak cocok dengan cakupan.`);
    exclusions.set(id, shortLabel(item.reason, 'Alasan pengecualian'));
  }
  return [{id: 'normal', asset: null, reason: null, reference: 'normal', alternative: 'normal', ...window},
    ...ids.map(asset => ({id: `outage:${asset}`, asset, reason: exclusions.get(asset) ?? null,
      reference: maps[0].get(asset)?.kind ?? null, alternative: maps[1].get(asset)?.kind ?? null, ...window}))];
}

function matchDatasets(ids, stored, revisions, cases) {
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length) throw new RangeError('Daftar dataset review tidak sah.');
  return ids.map(id => {
    const dataset = stored.find(item => item.id === id);
    const item = cases.find(entry => entry.id === dataset?.caseId);
    const applies = reviewSides.some(side => revisions[side].id === dataset?.revisionId && item?.[side]);
    if (!dataset || !item || !applies || item.reason ||
      (item.asset && (item.start !== dataset.start || item.end !== dataset.end))) {
      throw new RangeError(`Dataset ${id} tidak cocok dengan kasus, revisi atau jendela.`);
    }
    return dataset;
  }).sort((a, b) => a.id.localeCompare(b.id, 'en'));
}

export function prepareReview(project, raw) {
  const revisions = {};
  const plans = {};
  for (const side of reviewSides) {
    const revision = project.revisions.find(item => item.id === raw[`${side}Id`]);
    const plan = (project.reviewPlans ?? []).find(item => item.id === raw[`${side}PlanId`]);
    if (!revision || !plan) throw new RangeError('Simpan revisi dan pilih versi rencana uji pada kedua sisi.');
    revisions[side] = revision;
    plans[side] = plan;
  }
  const cases = reviewScope(revisions.reference, revisions.alternative, raw);
  const datasets = matchDatasets(raw.datasetIds, project.reviewDatasets ?? [], revisions, cases);
  const contexts = datasets.map(item => `${item.revisionId}|${item.caseId}`);
  if (new Set(contexts).size !== contexts.length) throw new RangeError('Gunakan satu dataset per kombinasi revisi dan kasus dalam paket.');
  const request = {referenceId: revisions.reference.id, alternativeId: revisions.alternative.id,
    referencePlanId: plans.reference.id, alternativePlanId: plans.alternative.id,
    screen: raw.screen, start: raw.screen ? raw.start : null, end: raw.screen ? raw.end : null,
    exclusions: cases.filter(item => item.reason).map(item => ({asset: item.asset, reason: item.reason})),
    datasetIds: datasets.map(item => item.id)};
  return {revisions, plans, cases, datasets, request, baseline: project.baselines?.at(-1) ?? null};
}

function selection(item, plan) {
  return plan.rules.filter(rule => rule.family === (item.asset ? 'outage' : 'normal'));
}

function datasetFor(prepared, item, side) {
  return prepared.datasets.find(dataset => dataset.caseId === item.id && dataset.revisionId === prepared.revisions[side].id);
}

export function caseComparison(prepared, item) {
  if (item.reason) return {status: 'excluded', reason: item.reason};
  const {revisions, plans} = prepared;
  if (revisions.reference.identity.basisSha256 !== revisions.alternative.identity.basisSha256) {
    return {status: 'different-basis', reason: 'Basis kebutuhan atau kriteria dasar berbeda.'};
  }
  if (plans.reference.sha256 !== plans.alternative.sha256) return {status: 'different-plan', reason: 'Versi persyaratan berbeda.'};
  if (!item.reference || !item.alternative || item.reference !== item.alternative) {
    return {status: 'different-scope', reason: 'Aset atau jenis kasus tidak punya pasangan setara.'};
  }
  if (item.asset) {
    const [a,b] = reviewSides.map(side => revisions[side].model.branches.find(branch => branch.id === item.asset));
    if (a.from !== b.from || a.to !== b.to) return {status: 'different-scope', reason: 'Titik sambung aset berbeda.'};
  }
  if ([...selection(item, plans.reference), ...selection(item, prepared.baseline ?? {rules: []})].some(rule => rule.evidence !== 'simulation') &&
      datasetFor(prepared, item, 'reference')?.observationSha256 !== datasetFor(prepared, item, 'alternative')?.observationSha256) {
    return {status: 'different-evidence', reason: 'Cakupan atau sumber bukti pengukuran berbeda.'};
  }
  return {status: 'comparable', reason: ''};
}

function caseResult(result, context, plan, dataset, baseline) {
  const {scenario, revision} = context;
  const pairs = pairObservations(dataset, result, revision.model);
  const assessments = assessRules(plan.rules, context, result.rows, pairs);
  const simChecks = assessments.map(item => item.simulation).filter(Boolean);
  const measuredChecks = assessments.flatMap(item => [item.measured, item.agreement]).filter(Boolean);
  const trace = scenario.type === 'outage' ? result.rows.filter(row => row.asset === scenario.asset &&
    [scenario.start - 1, scenario.start, scenario.end - 1, scenario.end].includes(row.minute / stepMinutes)) : [];
  const metrics = Object.fromEntries(Object.entries(result.metrics).map(([key, value]) => [key,
    {...value, timestamp: Number.isFinite(value.minute) ? timeAt(revision.basis, value.minute / stepMinutes) : null}]));
  const status = summaryDecision([...assessments, ...(result.coverage.completed < result.coverage.expected ? [{status: 'unknown'}] : [])]);
  const mandatory = mandatoryChecks(baseline, plan, context, result, pairs);
  return {scenario, mandatory, projectStatus: summaryDecision(mandatory), coverage: result.coverage, status, reason: result.message ?? '', metrics, service: relatedIntervals(result, context),
    simulation: summaryDecision([...simChecks, ...(result.coverage.completed < result.coverage.expected ? [{status: 'unknown'}] : [])]),
    measurement: measuredChecks.length ? summaryDecision(measuredChecks) : null, assessments, trace,
    datasetId: dataset?.id ?? null, pairs, observations: summarizeObservations(pairs)};
}

export function summarizeCases(cases, side) {
  const contingencies = cases.filter(item => item.asset && item[side]);
  const included = contingencies.filter(item => !item.reason);
  const executed = included.filter(item => item.results[side]);
  const results = included.map(item => item.results[side] ?? {status: 'unknown'});
  const counts = {candidates: contingencies.length, excluded: contingencies.length - included.length, included: included.length,
    executed: executed.length, unfinished: included.length - executed.length, pass: 0, fail: 0, unknown: 0};
  for (const result of results) counts[result.status] += 1;
  return {...counts, status: summaryDecision(results)};
}

export function numericComparison(item){
  return item.comparison.status === 'comparable' && reviewSides.every(side => {
    const r=item.results[side];
    return !!r && r.coverage.completed===r.coverage.expected && r.service.ens!==null &&
      r.measurement!=='unknown' && !r.mandatory.some(v=>v.status==='unknown');
  });
}

export async function runReview(project, request, {build, replayOf = null, onProgress = () => {}, signal} = {}) {
  const prepared = prepareReview(project, request);
  const cases = prepared.cases.map(item => ({...item, comparison: caseComparison(prepared, item), results: {}}));
  const steps = cases.flatMap(item => item.reason ? [] : reviewSides.filter(side => item[side]).map(side => ({item, side})));
  let completed = 0;
  onProgress({completed, total: steps.length});
  for (const {item, side} of steps) {
    // Yield between solves so rendering and cancellation can run even for a full 79-branch screen.
    await new Promise(resolve => setTimeout(resolve, 0));
    if (signal?.aborted) break;
    const revision = prepared.revisions[side];
    const plan = prepared.plans[side];
    const scenario = caseScenario(item.id, item.start, item.end, revision.model);
    const dataset = datasetFor(prepared, item, side);
    const shared = side === 'alternative' && prepared.revisions.reference.id === revision.id &&
      prepared.plans.reference.id === plan.id && item.results.reference;
    item.results[side] = shared || caseResult(solveDay(revision.model, revision.basis, scenario), {scenario, revision}, plan, dataset, prepared.baseline);
    completed += 1;
    onProgress({completed, total: steps.length, caseId: item.id});
  }
  const cancelled = completed < steps.length;
  const differences = cases.filter(item => item.comparison.status !== 'comparable' && item.comparison.status !== 'excluded');
  for (const item of cases) {
    item.numeric = numericComparison(item);
  }
  const input = {baseline: prepared.baseline, request: prepared.request, revisions: prepared.revisions, plans: prepared.plans, datasets: prepared.datasets};
  const record = {schema: reviewSchema, id: crypto.randomUUID(), createdAt: new Date().toISOString(),
    project: {id: project.id, name: project.name, origin: project.origin}, build: build ?? 'local',
    solverVersion, evaluatorVersion, replayOf, input, inputSha256: await checksum(input), cancelled,
    comparison: differences.length ? 'not-comparable' : cancelled ? 'incomplete' : 'comparable', cases,
    acceptance: Object.fromEntries(reviewSides.map(side => [side, acceptance(input.baseline, cases, side)])),
    summary: Object.fromEntries(reviewSides.map(side => [side, summarizeCases(cases, side)]))};
  return {...record, sha256: await checksum(record)};
}
