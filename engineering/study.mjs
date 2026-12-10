export const evidenceSchema = 'smartgridtwin-study/1';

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
  return {
    ...result, input, status,
    criteria: (study.criteriaFor?.(input) ?? study.criteria).map(rule => ({...rule, status: criterionStatus(rule, result.metrics[rule.metric], status === 'completed')})),
  };
}

export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export async function fixtureChecksum(study) {
  const contents = canonicalJson({profile: study.fixture, reference: study.reference, step: study.stepMinutes, horizon: study.horizonMinutes});
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(contents));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function createEvidence(study, reference, alternative) {
  return {
    schema: evidenceSchema, caseId: study.id, modelVersion: study.version, fixtureSha256: await fixtureChecksum(study),
    fixture: study.fixture, clock: {type: 'synthetic-local', startMinute: study.startMinute,
      horizonMinutes: study.horizonMinutes, stepMinutes: study.stepMinutes},
    exportedAt: new Date().toISOString(),
    reference, alternative,
  };
}

export async function restoreInput(study, json) {
  const data = JSON.parse(json);
  if (data?.schema !== evidenceSchema || data.caseId !== study.id || data.modelVersion !== study.version) {
    throw new RangeError('Pilih ekspor dari kasus dan versi model yang sama.');
  }
  if (data.fixtureSha256 !== await fixtureChecksum(study) || canonicalJson(data.fixture) !== canonicalJson(study.fixture)) {
    throw new RangeError('Profil di berkas berbeda dari profil kasus ini.');
  }
  return normalizeInput(study, data.alternative?.input);
}

export function columnNames(reference, alternative) {
  return [...new Set([...reference.rows, ...alternative.rows].flatMap(Object.keys))];
}

function csvValue(value) {
  if (value == null) return '';
  return typeof value === 'string' ? `"${value.replaceAll('"', '""')}"` : String(value);
}

export function exportCsv(study, reference, alternative, fixtureSha256) {
  const fields = columnNames(reference, alternative);
  const lines = [['case_id', 'model_version', 'fixture_sha256', 'run', ...fields].join(',')];
  for (const [label, result] of [['reference', reference], ['alternative', alternative]]) {
    for (const row of result.rows) {
      lines.push([study.id, study.version, fixtureSha256, label, ...fields.map(field => row[field])].map(csvValue).join(','));
    }
  }
  return `${lines.join('\r\n')}\r\n`;
}
