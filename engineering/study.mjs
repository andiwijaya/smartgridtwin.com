export const evidenceSchema = 'smartgridtwin-study/2';

export function csvRecords(text) {
  return text.replace(/^\uFEFF/, '').trimEnd().split(/\r\n|\r|\n/).map((line, index) => {
    const pieces = line.match(/(?:"(?:[^"\r\n]|"")*"|[^,\"]*)(?:,|$)/g) ?? [];
    if (pieces.join('') !== line) throw new RangeError(`Baris ${index + 1}: format CSV tidak sah.`);
    if (pieces.at(-1) === '' && !line.endsWith(',')) pieces.pop();
    return pieces.map(value => value.replace(/,$/, '').replace(/^"(.*)"$/, '$1').replaceAll('""', '"').trim());
  });
}

export function normalizeInput(study, raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new TypeError('Konfigurasi studi tidak valid.');
  return Object.fromEntries(study.fields.map(field => {
    const value = raw[field.key];
    const supported = field.options ? field.options.some(([key]) => key === value)
      : Number.isFinite(value) && value >= field.min && value <= field.max && (!field.integer || Number.isInteger(value));
    if (!supported) throw new RangeError(`${field.label} berada di luar batas input.`);
    return [field.key, value];
  }));
}

function criterionStatus(rule, metric, completed) {
  if (!completed || !Number.isFinite(metric?.value)) return 'unknown';
  const {value} = metric;
  return (rule.min === undefined || value >= rule.min) && (rule.max === undefined || value <= rule.max) ? 'pass' : 'fail';
}

export function runStudy(study, raw) {
  const input = normalizeInput(study, raw);
  const result = study.run(input);
  const status = result.status ?? 'completed';
  return assessRun({...result, input, status}, study.criteriaFor?.(input) ?? study.criteria);
}

export function assessRun(result, rules) {
  const status = result.status ?? 'completed';
  const criteria = rules.map(rule => ({...rule, status: criterionStatus(rule, result.metrics[rule.metric], status === 'completed')}));
  const verdict = status !== 'completed' || criteria.some(rule => rule.status === 'unknown') ? 'unknown'
    : criteria.some(rule => rule.status === 'fail') ? 'fail' : 'pass';
  return {...result, status, criteria, verdict};
}

export function comparisonOf(reference, alternative) {
  const comparable = (!reference.basis && !alternative.basis) || (reference.basis && alternative.basis
    && canonicalJson(reference.basis) === canonicalJson(alternative.basis));
  if (!comparable) return {status: 'different-basis', verdict: null};
  if (reference.verdict === 'unknown' || alternative.verdict === 'unknown') return {status: 'incomplete', verdict: null};
  return {status: 'comparable', verdict: alternative.verdict};
}

export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export async function checksum(value) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonicalJson(value)));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export function fixtureChecksum(study) {
  return checksum({profile: study.fixture, reference: study.reference, step: study.stepMinutes, horizon: study.horizonMinutes});
}

export async function runIdentity(run) {
  if (!run.basis) return null;
  const [basisSha256, modelSha256, scenarioSha256] = await Promise.all([checksum(run.basis), checksum(run.model), checksum(run.scenario)]);
  return {basisSha256, modelSha256, scenarioSha256};
}

export async function createEvidence(study, reference, alternative) {
  return {
    schema: evidenceSchema, caseId: study.id, modelVersion: study.version, fixtureSha256: await fixtureChecksum(study),
    fixture: study.fixture, clock: {type: 'synthetic-local', startMinute: study.startMinute,
      horizonMinutes: study.horizonMinutes, stepMinutes: study.stepMinutes},
    exportedAt: new Date().toISOString(),
    comparison: comparisonOf(reference, alternative),
    reference: {...reference, identity: await runIdentity(reference)}, alternative: {...alternative, identity: await runIdentity(alternative)},
  };
}

export async function restoreComparison(study, json) {
  const data = JSON.parse(json);
  const legacy = data?.schema === 'smartgridtwin-study/1';
  if ((!legacy && data?.schema !== evidenceSchema) || data.caseId !== study.id
    || (data.modelVersion !== study.version && !(legacy && study.legacyVersions?.includes(data.modelVersion)))) {
    throw new RangeError('Pilih ekspor dari kasus dan versi model yang sama.');
  }
  if (data.fixtureSha256 !== await fixtureChecksum(study) || canonicalJson(data.fixture) !== canonicalJson(study.fixture)) {
    throw new RangeError('Profil di berkas berbeda dari profil kasus ini.');
  }
  const alternative = normalizeInput(study, data.alternative?.input);
  let reference = study.reference;
  let rebased = false;
  if (study.lockedDemand) {
    const saved = normalizeInput(study, data.reference?.input);
    if (saved.factoryMW !== alternative.factoryMW && !legacy) throw new RangeError('Berkas membandingkan dua kebutuhan pabrik yang berbeda.');
    rebased = saved.factoryMW !== alternative.factoryMW;
    reference = {...study.reference, factoryMW: alternative.factoryMW, capMW: alternative.factoryMW};
    if (!legacy && canonicalJson(saved) !== canonicalJson(reference)) throw new RangeError('Acuan pada berkas tidak cocok dengan skenario studi.');
    if (!legacy) {
      for (const [label, input] of [['reference', reference], ['alternative', alternative]]) {
        const identity = await runIdentity(runStudy(study, input));
        if (canonicalJson(identity) !== canonicalJson(data[label]?.identity)) throw new RangeError('Identitas input di berkas tidak cocok.');
      }
    }
  }
  return {reference, alternative, rebased};
}

export async function restoreInput(study, json) {
  return (await restoreComparison(study, json)).alternative;
}

export function columnNames(reference, alternative) {
  return [...new Set([...reference.rows, ...alternative.rows].flatMap(Object.keys))];
}

export function csvValue(value) {
  if (value == null) return '';
  if (typeof value !== 'string') return String(value);
  const text = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${text.replaceAll('"', '""')}"`;
}

export function exportCsv(study, reference, alternative, fixtureSha256, identities = {}) {
  const fields = columnNames(reference, alternative);
  const comparison = comparisonOf(reference, alternative);
  const lines = [['case_id', 'model_version', 'fixture_sha256', 'run', 'comparison', 'design_verdict', 'basis_sha256', 'model_sha256', 'scenario_sha256', ...fields].join(',')];
  for (const [label, result] of [['reference', reference], ['alternative', alternative]]) {
    const identity = identities[label];
    for (const row of result.rows) {
      lines.push([study.id, study.version, fixtureSha256, label, comparison.status, comparison.verdict,
        identity?.basisSha256, identity?.modelSha256, identity?.scenarioSha256, ...fields.map(field => row[field])].map(csvValue).join(','));
    }
  }
  return `${lines.join('\r\n')}\r\n`;
}
