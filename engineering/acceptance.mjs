import {assetId, shortLabel} from './project-model.mjs';
import {assessRules, defaultRules, intervalWindow, metrics, normalizePlan, summaryDecision} from './review-rules.mjs';
import {canonicalJson, checksum} from './study.mjs';

export async function baselineVersion(raw) {
  const plan = await normalizePlan(raw);
  const {start, end} = intervalWindow(raw.start, raw.end);
  const assets = [...new Set(raw.assets.map(assetId))].sort();
  const pending = [...new Set(raw.pending.map(assetId))].sort();
  if (!assets.length || !['window', 'sweep'].includes(raw.mode) ||
      pending.some(id => !plan.rules.some(rule => rule.id === id)) ||
      !['normal','outage'].every(family => plan.rules.some(rule => rule.family === family))) {
    throw new RangeError('Lengkapi aset dan syarat normal serta gangguan.');
  }
  const content = {id: plan.id, parentId: plan.parentId, name: plan.name, rules: plan.rules,
    reason: shortLabel(raw.reason), assets, pending, start, end, mode: raw.mode};
  return {...content, sha256: await checksum(content)};
}

export function arunikaBaseline(revision) {
  return baselineVersion({id: 'arunika-required-v1', name: 'Arunika · dasar 14 MW',
    reason: 'Batas awal proyek dan empat gangguan puncak', mode: 'window', start: 68, end: 76,
    assets: revision.model.branches.map(b => b.id), pending: [], rules: defaultRules(revision.basis.criteria)});
}

export async function checkVersions(versions) {
  const ids = new Set();
  if (!Array.isArray(versions)) throw new RangeError('Daftar persyaratan tidak sah.');
  for (const [index, item] of versions.entries()) {
    if (canonicalJson(await baselineVersion(item)) !== canonicalJson(item) || ids.has(item.id) ||
        (index && item.parentId !== versions[index-1].id)) throw new RangeError('Versi persyaratan tidak cocok.');
    ids.add(item.id);
  }
  return versions;
}

export function gap(required, selected) {
  if (!selected) return 'dihapus dari studi';
  if (['scope','family','metric','asset'].some(key => required[key] !== selected[key])) return 'aset atau metrik berubah';
  if (required.window !== selected.window || selected.start > required.start || selected.end < required.end) return 'periode berubah';
  if (required.evidence !== selected.evidence && selected.evidence !== 'both') return 'bukti berubah';
  if (metrics[required.metric].operator === '≤' ? selected.limit > required.limit : selected.limit < required.limit) return 'batas dilonggarkan';
  return '';
}

export function applicable(baseline,scenario) {
  const applies = baseline && (scenario.type === 'normal' || (baseline.assets.includes(scenario.asset) &&
    (baseline.mode === 'sweep' ? scenario.end-scenario.start === baseline.end-baseline.start :
      scenario.start === baseline.start && scenario.end === baseline.end)));
  return applies ? baseline.rules.filter(rule=>rule.family===scenario.type) : [];
}

export function mandatoryChecks(baseline, plan, context, result, pairs) {
  if (!applicable(baseline,context.scenario).length) return [];
  return assessRules(baseline.rules, context, result.rows, pairs).map(check => {
    const rule = baseline.rules.find(r => r.id === check.ruleId);
    const difference = gap(rule, plan.rules.find(r => r.id === rule.id));
    const pending = baseline.pending.includes(rule.id);
    return {...check, difference, pending,
      status: check.status === 'fail' ? 'fail' : pending || difference ? 'unknown' : check.status};
  });
}

export function acceptance(baseline, cases, side) {
  const missing = [];
  const expected = baseline?.assets ?? [];
  const checks = id => cases.find(item => item.id === id)?.results[side]?.mandatory ?? [];
  const status = id => {
    const rows = checks(id);
    if (!rows.length) missing.push(id);
    return summaryDecision(rows);
  };
  const normal = status('normal');
  const outage = expected.map(asset => ({status: status('outage:' + asset)}));
  if (baseline?.mode === 'sweep') {
    missing.push('Sapuan seluruh waktu wajib diperiksa di studi P3');
    outage.push({status: 'unknown'});
  }
  const contingency = summaryDecision(outage);
  return {normal, contingency, missing, status: summaryDecision([{status: normal},{status: contingency}])};
}
