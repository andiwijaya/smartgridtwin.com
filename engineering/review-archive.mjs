import {assetId, normalizeBasis, normalizeModel, shortLabel} from './project-model.mjs';
import {decisions, evaluatorVersion, metrics, normalizePlan} from './review-rules.mjs';
import {normalizeDataset, observationMetrics} from './review-observations.mjs';
import {acceptance, applicable, checkVersions, gap} from './acceptance.mjs';
import {summaryDecision} from './review-rules.mjs';
import {numericComparison, legacyReview, summarizeCases, caseComparison, prepareReview, reviewSchema, reviewSides} from './review-run.mjs';
import {canonicalJson, checksum, csvValue} from './study.mjs';

export const reviewProjectSchema = 'smartgridtwin-project/3';
const same = (a, b) => canonicalJson(a) === canonicalJson(b);
const verdict = value => Object.hasOwn(decisions, value);
const finiteOrNull = value => value === null || Number.isFinite(value);

export async function verifyReview(record) {
  if (![reviewSchema, legacyReview].includes(record?.schema) || !record.input || !Array.isArray(record.input.datasets) || !Array.isArray(record.cases) ||
      !record.summary || !Number.isFinite(Date.parse(record.createdAt))) throw new RangeError('Skema atau struktur paket review tidak sah.');
  const {sha256, ...content} = record;
  if (sha256 !== await checksum(content) || record.inputSha256 !== await checksum(record.input)) {
    throw new RangeError('Checksum paket review tidak cocok.');
  }
  assetId(record.id);
  assetId(record.project?.id);
  shortLabel(record.project.name, 'Nama proyek asal');
  shortLabel(record.project.origin, 'Asal proyek');
  if (record.replayOf !== null) assetId(record.replayOf);
  for (const key of ['build', 'solverVersion', 'evaluatorVersion']) shortLabel(record[key], 'Versi paket');
  const {revisions, plans, datasets, request} = record.input;
  for (const side of reviewSides) {
    const rev = revisions[side];
    assetId(rev.id);
    if (rev.parentId !== null) assetId(rev.parentId);
    shortLabel(rev.label, 'Label revisi');
    if (!Number.isFinite(Date.parse(rev.createdAt))) throw new RangeError('Waktu revisi paket tidak sah.');
    const model = normalizeModel(rev.model);
    const basis = normalizeBasis(rev.basis, model);
    const identity = {modelSha256: await checksum(model), basisSha256: await checksum(basis)};
    if (!same(rev.identity, identity) || !same(rev.model, model) || !same(rev.basis, basis) ||
        !same(plans[side], await normalizePlan(plans[side]))) throw new RangeError('Identitas revisi, basis atau rencana paket tidak cocok.');
  }
  if ((revisions.reference.id === revisions.alternative.id && !same(revisions.reference, revisions.alternative)) ||
      (plans.reference.id === plans.alternative.id && !same(plans.reference, plans.alternative))) {
    throw new RangeError('ID input paket merujuk konten yang berbeda.');
  }
  for (const dataset of datasets) {
    const revision = Object.values(revisions).find(item => item.id === dataset.revisionId);
    if (!revision || !same(dataset, await normalizeDataset(dataset, revision))) throw new RangeError('Identitas dataset paket tidak cocok.');
  }
  const current = record.schema === reviewSchema;
  const baselines = current && record.input.baseline ? await checkVersions([record.input.baseline]) : [];
  const prepared = prepareReview({baselines, revisions: Object.values(revisions), reviewPlans: Object.values(plans), reviewDatasets: datasets}, request);
  if (!same(prepared.request, request) || prepared.cases.length !== record.cases.length) throw new RangeError('Cakupan kasus paket tidak cocok.');
  for (const [index, item] of record.cases.entries()) {
    const {comparison, numeric, results, ...scope} = item;
    if (!same(scope, prepared.cases[index]) || !comparison || !results ||
        !['comparable', 'excluded', 'different-basis', 'different-plan', 'different-scope', 'different-evidence'].includes(comparison.status) ||
        (record.evaluatorVersion === evaluatorVersion && !same(comparison, caseComparison(prepared, prepared.cases[index])))) {
      throw new RangeError('Referensi kasus paket tidak sah.');
    }
    for (const side of reviewSides) {
      const result = results[side];
      if (!result) {
        if (item[side] && !item.reason && !record.cancelled) throw new RangeError('Paket lengkap kehilangan hasil kasus wajib.');
        continue;
      }
      if (!item[side] || item.reason || !verdict(result.status) || !verdict(result.simulation) ||
          (result.measurement !== null && !verdict(result.measurement)) || !Array.isArray(result.assessments) ||
          !Array.isArray(result.pairs) || !Array.isArray(result.observations) || !Array.isArray(result.trace) ||
          !result.coverage || !result.metrics || !Array.isArray(result.service?.isolated)) {
        throw new RangeError('Isi hasil kasus tidak sah.');
      }
      if (current) {
        const {mandatory, service, coverage} = result;
        const incomplete = coverage.completed < coverage.expected;
        const family=item.asset?'outage':'normal';
        const applicableRules=applicable(record.input.baseline,{type:family,asset:item.asset,start:item.start,end:item.end});
        if(!same(mandatory.map(r=>r.ruleId),applicableRules.map(r=>r.id)) ||
            !Number.isInteger(service.covered) || service.covered<0 || service.covered>service.expected ||
            service.expected!==(item.asset?item.end-item.start:96) ||
            mandatory.some((m,i)=>m.difference!==gap(applicableRules[i],plans[side].rules.find(r=>r.id===m.ruleId)) ||
              m.pending!==record.input.baseline.pending.includes(m.ruleId))) throw new RangeError('Syarat paket atau cakupan tidak cocok.');
        if (!Array.isArray(mandatory) || result.projectStatus !== summaryDecision(mandatory) ||
            result.status !== summaryDecision([...result.assessments, ...(incomplete ? [{status:'unknown'}] : [])]) ||
            (service.covered < service.expected ? service.ens !== null || service.criticalEns !== null :
              !Number.isFinite(service.ens) || !Number.isFinite(service.criticalEns))) throw new RangeError('Keputusan atau cakupan paket tidak konsisten.');
        for (const assessment of [...mandatory, ...result.assessments]) {
          const rule=(mandatory.includes(assessment)?applicableRules:plans[side].rules).find(r=>r.id===assessment.ruleId);
          if(!rule) throw new RangeError('Aturan paket tidak ditemukan.');
          const parts = [assessment.simulation, assessment.measured, assessment.agreement].filter(Boolean);
          for (const part of parts) {
            const measured=part.value??part.subtotal;
            const margin=measured==null?null:(rule.limit-measured)*(metrics[rule.metric].operator==='≤'?1:-1);
            if (part.limit!==rule.limit || part.margin!==margin || !Number.isInteger(part.covered) ||
                part.covered<0 || part.covered>part.expected || (part.covered>0&&!Number.isFinite(measured))) throw new RangeError('Nilai atau margin tidak konsisten.');
            const expected = part.margin < 0 ? 'fail' : part.covered === part.expected && part.expected > 0 ? 'pass' : 'unknown';
            if (part.status !== expected) throw new RangeError('Margin tidak cocok dengan keputusan.');
          }
          if (assessment.difference || assessment.pending) parts.push({status: 'unknown'});
          if (assessment.status !== summaryDecision(parts)) throw new RangeError('Keputusan aturan tidak konsisten.');
        }
      }
      const selected = plans[side].rules.filter(rule => rule.family === (item.asset ? 'outage' : 'normal'));
      if (!same(result.assessments.map(row => row.ruleId), selected.map(rule => rule.id)) ||
          result.assessments.some(entry => !verdict(entry.status) || !Array.isArray(entry.evidenceRows) ||
            [entry.simulation, entry.measured, entry.agreement].some(check => check !== null &&
              (!check || !verdict(check.status) || !finiteOrNull(check.value) || !finiteOrNull(check.margin)))) ||
          result.pairs.some(pair => !Object.hasOwn(observationMetrics, pair.metric) ||
            !Number.isFinite(pair.measured) || !finiteOrNull(pair.simulated) || !finiteOrNull(pair.residual))) {
        throw new RangeError('Temuan kriteria atau observasi paket tidak sah.');
      }
      if (result.datasetId !== null && !datasets.some(dataset => dataset.id === result.datasetId &&
          dataset.revisionId === revisions[side].id && dataset.caseId === item.id)) {
        throw new RangeError('Rujukan observasi kasus hilang.');
      }
    }
    if(current && item.numeric!==numericComparison(item)) throw new RangeError('Status pembandingan tidak cocok.');
  }
  for (const side of reviewSides) {
    if (current && (!same(record.summary[side], summarizeCases(record.cases, side)) ||
        !same(record.acceptance?.[side], acceptance(record.input.baseline, record.cases, side)))) throw new RangeError('Ringkasan berbeda dari hasil kasus.');
    if (!record.summary[side] || !verdict(record.summary[side].status)) throw new RangeError('Ringkasan paket tidak sah.');
  }
  return record;
}

export async function validateReviewCollections(raw, project) {
  const plans = [];
  const datasets = [];
  const reviews = [];
  for (const list of [raw.reviewPlans, raw.reviewDatasets, raw.reviews]) {
    if (!Array.isArray(list)) throw new RangeError('Koleksi paket review tidak sah.');
  }
  for (const entry of raw.reviewPlans) {
    const plan = await normalizePlan(entry);
    if (!same(plan, entry) || plans.some(item => item.id === plan.id)) throw new RangeError('Versi rencana proyek tidak sah.');
    plans.push(plan);
  }
  for (const entry of raw.reviewDatasets) {
    const revision = project.revisions.find(item => item.id === entry.revisionId);
    if (!revision) throw new RangeError('Revisi dataset proyek tidak ditemukan.');
    const dataset = await normalizeDataset(entry, revision);
    if (!same(dataset, entry) || datasets.some(item => item.id === dataset.id)) throw new RangeError('Dataset proyek tidak sah.');
    datasets.push(dataset);
  }
  for (const entry of raw.reviews) {
    const review = await verifyReview(entry);
    if (reviews.some(item => item.id === review.id)) throw new RangeError('ID paket review ganda.');
    reviews.push(review);
  }
  return {baselines: await checkVersions(raw.baselines ?? []), reviewPlans: plans, reviewDatasets: datasets, reviews};
}

export async function projectFromReview(raw) {
  const record = await verifyReview(raw);
  const {project, input} = record;
  const unique = items => [...new Map(items.map(item => [item.id, item])).values()];
  return {schema: reviewProjectSchema, id: crypto.randomUUID(), name: project.name, origin: project.origin,
    copiedFrom: project.id, generation: 0, activeId: input.revisions.alternative.id,
    revisions: unique(Object.values(input.revisions)).map(item => ({...item, parentId: null})), runs: [],
    baselines: input.baseline ? [input.baseline] : [], reviewPlans: unique(Object.values(input.plans)), reviewDatasets: input.datasets, reviews: [record]};
}

export function reviewCsv(record) {
  const rows = [['package_id', 'solver', 'evaluator', 'side', 'case_id', 'comparison', 'revision_id', 'plan_sha256',
    'rule_id', 'metric', 'unit', 'evidence', 'decision', 'value', 'limit', 'margin', 'asset', 'timestamp', 'covered', 'expected', 'reason',
    'layer','study','case_acceptance','project_acceptance','baseline_sha256','ens_MWh','critical_MWh','subtotal_MWh','comparable','missing']];
  for (const item of record.cases) {
    for (const side of reviewSides) {
      const plan = record.input.plans[side];
      const base = [record.id, record.solverVersion, record.evaluatorVersion, side, item.id, item.comparison.status,
        record.input.revisions[side].id, plan.sha256];
      const result = item.results[side];
      const tail = layer => [layer, result?.status, result?.projectStatus, record.acceptance?.[side]?.status, record.input.baseline?.sha256,
        result?.service.ens, result?.service.criticalEns, result?.service.subtotal?.ens, item.numeric, record.acceptance?.[side]?.missing.join(' ')];
      if (!result || (!result.assessments.length && !result.mandatory?.length)) {
        rows.push([...base, '', '', '', '', result?.status ?? 'unknown', '', '', '', item.asset, '', '', '',
          item.reason ?? (!item[side] ? 'Kasus tidak ada pada revisi ini.' : 'Belum ada penilaian kasus.'), ...tail('study')]);
        continue;
      }
      for (const entry of [...result.assessments, ...(result.mandatory ?? [])]) {
        const mandatory = result.mandatory?.includes(entry);
        const rule = (mandatory ? record.input.baseline : plan).rules.find(rule => rule.id === entry.ruleId);
        for (const evidence of ['simulation', 'measured', 'agreement']) {
          const check = entry[evidence];
          if (check) rows.push([...base, rule.id, rule.metric, metrics[rule.metric].unit, evidence, check.status, check.value,
            check.limit, check.margin, check.asset ?? rule.asset, check.timestamp, check.covered, check.expected, [check.reason,entry.difference,entry.pending ? 'Belum ditinjau' : ''].filter(Boolean).join(' · '),
            ...tail(mandatory ? 'mandatory' : 'study')]);
        }
      }
    }
  }
  return rows.map(row => row.map(csvValue).join(',')).join('\r\n') + '\r\n';
}
