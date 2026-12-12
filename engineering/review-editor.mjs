import {display as present} from '../locales/display.mjs';
import {baselineVersion} from './acceptance.mjs';
import {drawLineTree, el, saveFile} from './engineering-ui.mjs';
import {projectMetrics} from './project-model.mjs';
import {reviewCsv, verifyReview} from './review-archive.mjs';
import {observationHeader, parseMeasurements} from './review-observations.mjs';
import {defaultRules, decisions as decisionText, metrics, normalizePlan, normalizeRule, timeAt} from './review-rules.mjs';
import {reviewScope, reviewSides, runReview} from './review-run.mjs';

const decisions = Object.fromEntries(Object.entries(decisionText).map(([k,v]) => [k, present(v)]));
const get = id => document.getElementById(id);
const field = (form, key) => form.elements.namedItem(key);
const clock = value => value ? value.replace('T', ' ').replace(/:00\.000Z$/, ' UTC') : '—';
const numbers = new Intl.NumberFormat('id-ID', {maximumFractionDigits: 5});
const display = (value, unit = '') => Number.isFinite(value)
  ? `${numbers.format(value)}${unit ? ` ${unit}` : ''}` : '—';
const families = {normal: 'Normal', outage: 'Gangguan'};
const scopes = {network: 'Seluruh jaringan', bus: 'Bus', branch: 'Cabang', critical: 'Beban kritis'};
const evidenceNames = {simulation: 'Simulasi', measurement: 'Pengukuran', measured: 'Pengukuran', both: 'Keduanya', agreement: 'Kesesuaian model'};
const sideLabel = {reference: 'Acuan', alternative: 'Alternatif'};
const caseLabel = item => item.asset ? `Lepas ${item.asset}` : 'Operasi normal';
const originLabel = origin => origin === 'synthetic' ? 'Sintetis' : 'Pengukuran lapangan';
const rowsOf = value => Object.entries(value);

function options(select, list, current = select.value) {
  select.replaceChildren(...list.map(([value, label]) => new Option(present(label), value)));
  if (list.some(([value]) => value === current)) select.value = current;
}

function button(label, action) {
  const node = el('button', label);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function row(...cells) {
  const line = el('tr');
  for (const cell of cells) {
    const td = el('td');
    td.append(cell instanceof Node ? cell : document.createTextNode(String(present(cell) ?? '—')));
    line.append(td);
  }
  return line;
}

function optional(control, visible) {
  control.disabled = !visible;
  control.closest('label').hidden = !visible;
}

export function setupReview({state, persist, task, build}) {
  const planForm = get('review-rule');
  const runForm = get('review-run');
  const observationForm = get('review-observation');
  const status = message => { get('review-status').textContent = present(message); };
  let planParent = null;
  let rules = defaultRules(state().revision.basis.criteria);
  let planDirty = false;
  let editingRuleId = null;
  let pending = null;
  let controller = null;
  let active = null;
  let activeCase = 'normal';
  let activeAsset = null;
  let pairPage = 0;
  let priorRevisionId;
  const datasetSelection = new Set();
  const exclusions = new Map();

  function protectedTask(action) {
    void task(async () => {
      try { await action(); } catch (error) { status(error.message); }
    });
  }

  function renderPlans() {
    const {project} = state();
    const plans = (project.reviewPlans ?? []).map(plan => [plan.id, `${plan.name} · ${plan.sha256.slice(0, 10)}`]);
    options(get('review-plan-open'), [['', 'Templat batas proyek'], ...plans], planParent ?? '');
    for (const side of reviewSides) options(field(runForm, `${side}Plan`), plans);
    const current = project.reviewPlans?.find(item => item.id === planParent);
    get('review-plan-identity').textContent = planDirty ? 'Draf berubah. Simpan versi baru untuk menjalankan perubahan ini.' :
      current ? `Versi tersimpan ${current.id} · ${current.sha256.slice(0, 12)}.` : 'Templat dari batas P1 pada revisi aktif. Simpan sebagai versi rencana.';
    get('review-plan-rows').replaceChildren(...rules.map(rule => {
      const metric = metrics[rule.metric];
      const actions = el('div', undefined, 'project-actions');
      actions.append(button(`Ubah kriteria ${rule.id}`, () => editRule(rule)), button(`Hapus kriteria ${rule.id}`, () => {
        rules = rules.filter(item => item.id !== rule.id);
        planDirty = true;
        refresh();
      }));
      const window = rule.window === 'event' ? 'selama kejadian' : `${rule.start / 4}–${rule.end / 4} jam profil`;
      return row(`${rule.id} · ${rule.title} · ${rule.source}`, `${families[rule.family]} · ${scopes[rule.scope]} ${rule.asset ?? ''} · ${metric.operator} ${display(rule.limit, metric.unit)} · ${window}`,
        evidenceNames[rule.evidence], actions);
    }));
  }

  function updateRule() {
    const {revision} = state();
    const form = planForm;
    const metric = metrics[field(form, 'metric').value] ?? metrics.minVoltage;
    options(field(form, 'scope'), metric.scope.map(scope => [scope, scopes[scope]]));
    const scope = field(form, 'scope').value;
    const assets = scope === 'bus' ? revision.model.buses : scope === 'branch' ? revision.model.branches : [];
    options(field(form, 'asset'), assets.map(item => [item.id, `${item.id} · ${item.label}`]));
    optional(field(form, 'asset'), ['bus', 'branch'].includes(scope));
    const allowed = metric.fit ? ['both'] : metric.observation && assets.length ? ['simulation', 'measurement', 'both'] : ['simulation'];
    options(field(form, 'evidence'), allowed.map(item => [item, evidenceNames[item]]));
    if (field(form, 'family').value === 'normal') field(form, 'window').value = 'window';
    field(form, 'window').querySelector('option[value=event]').disabled = field(form, 'family').value === 'normal';
    const window = field(form, 'window').value === 'window';
    optional(field(form, 'start'), window);
    optional(field(form, 'end'), window);
    get('review-rule-unit').textContent = `${metric.operator} ${metric.unit}`;
  }

  function editRule(rule) {
    planForm.reset();
    editingRuleId = rule?.id ?? null;
    field(planForm, 'id').readOnly = Boolean(rule);
    if (rule) {
      for (const key of ['id', 'title', 'source', 'family', 'metric', 'window', 'limit']) field(planForm, key).value = rule[key];
      for (const key of ['start', 'end']) if (rule[key] !== null) field(planForm, key).value = rule[key] / 4;
    }
    updateRule();
    if (rule) {
      field(planForm, 'scope').value = rule.scope;
      updateRule();
      if (rule.asset) {
        const select = field(planForm, 'asset');
        if (![...select.options].some(item => item.value === rule.asset)) select.add(new Option(`${rule.asset} · aset historis`, rule.asset));
        select.value = rule.asset;
      }
      field(planForm, 'evidence').value = rule.evidence;
      get('review-rule-editor').open = true;
      field(planForm, 'id').focus();
    }
  }

  function inputs() {
    return {referenceId: field(runForm, 'reference').value, alternativeId: field(runForm, 'alternative').value,
      referencePlanId: field(runForm, 'referencePlan').value, alternativePlanId: field(runForm, 'alternativePlan').value,
      screen: field(runForm, 'screen').checked, start: field(runForm, 'start').valueAsNumber * 4,
      end: field(runForm, 'end').valueAsNumber * 4, exclusions: [], datasetIds: []};
  }

  function updateScope() {
    const {project} = state();
    const req = inputs();
    for (const name of ['start', 'end']) optional(field(runForm, name), req.screen);
    const reference = project.revisions.find(rev => rev.id === req.referenceId);
    const alternative = project.revisions.find(rev => rev.id === req.alternativeId);
    let cases = [];
    try {
      cases = reviewScope(reference, alternative, req);
      get('review-scope-time').textContent = req.screen
        ? `Jendela alternatif ${clock(timeAt(alternative.basis, req.start))} – ${clock(timeAt(alternative.basis, req.end))} · ${cases.length - 1} kandidat.`
        : 'Hanya operasi normal.';
    } catch (error) { get('review-scope-time').textContent = present(error.message); }
    get('review-scope').replaceChildren(...cases.filter(item => item.asset).map(item => {
      const li = el('li');
      const label = el('label', `Kecualikan ${item.asset}`);
      const select = document.createElement('input');
      select.type = 'checkbox';
      select.checked = exclusions.has(item.asset);
      label.prepend(select);
      const reason = document.createElement('input');
      reason.maxLength = 120;
      reason.placeholder = 'Alasan pengecualian';
      reason.setAttribute('aria-label', `Alasan pengecualian ${item.asset}`);
      reason.value = exclusions.get(item.asset) ?? '';
      reason.hidden = !select.checked;
      select.addEventListener('change', () => {
        reason.hidden = !select.checked;
        if (select.checked) { exclusions.set(item.asset, reason.value); reason.focus(); }
        else exclusions.delete(item.asset);
      });
      reason.addEventListener('input', () => exclusions.set(item.asset, reason.value));
      li.append(label, el('small', `Acuan ${item.reference ?? '—'} · alternatif ${item.alternative ?? '—'}`), reason);
      return li;
    }));
    const datasets = (project.reviewDatasets ?? []).filter(data =>
      [req.referenceId, req.alternativeId].includes(data.revisionId) && cases.some(item => item.id === data.caseId &&
        (!item.asset || (item.start === data.start && item.end === data.end))));
    get('review-datasets').replaceChildren(...(datasets.length ? datasets.map(data => {
      const li = el('li');
      const label = el('label', `${data.label} · ${originLabel(data.origin)} · ${data.caseId} · ${project.revisions.find(rev => rev.id === data.revisionId)?.label}`);
      const select = document.createElement('input');
      select.type = 'checkbox';
      select.dataset.datasetId = data.id;
      select.checked = datasetSelection.has(data.id);
      select.addEventListener('change', () => {
        if (select.checked) datasetSelection.add(data.id);
        else datasetSelection.delete(data.id);
      });
      label.prepend(select);
      li.append(label);
      return li;
    }) : [el('li', 'Belum ada dataset yang cocok dengan revisi dan kasus ini.')]));
    return cases;
  }

  function updateObservation() {
    const revision = state().project.revisions.find(rev => rev.id === field(observationForm, 'revision').value);
    options(field(observationForm, 'case'), [['normal', 'Operasi normal'],
      ...(revision?.model.branches ?? []).map(branch => [`outage:${branch.id}`, `Lepas ${branch.id}`])]);
    for (const name of ['start', 'end']) optional(field(observationForm, name), field(observationForm, 'case').value !== 'normal');
  }

  function renderArchive() {
    const {project, locked} = state();
    const records = project.reviews ?? [];
    get('review-archive').replaceChildren(...(records.length ? [...records].reverse().map(record => {
      const item = el('li');
      const open = button('Buka paket review', () => protectedTask(async () => {
        await verifyReview(record);
        show(record, true);
      }));
      open.disabled = locked;
      item.append(el('span', `${record.input.plans.alternative.name} · ${record.input.revisions.alternative.label}`),
        el('small', `${clock(record.createdAt)} · ${record.solverVersion}${record.cancelled ? ' · parsial' : ''}`), open);
      return item;
    }) : [el('li', 'Belum ada paket review tersimpan.')]));
  }

  function refresh() {
    const {project, revision, locked} = state();
    if (priorRevisionId !== revision.id && !planParent && !planDirty) rules = defaultRules(revision.basis.criteria);
    const baseline = project.baselines?.at(-1);
    get('baseline-version').textContent = baseline ? baseline.name + ' · ' + baseline.sha256.slice(0,12) + ' · ' + baseline.assets.join(', ') +
      ' · ' + (baseline.mode === 'sweep' ? 'seluruh waktu' : baseline.start / 4 + '–' + baseline.end / 4 + ' jam dari awal') :
      'Belum ditetapkan. Tinjau usulan dari basis proyek sebelum menyimpan.';
    get('baseline-history').replaceChildren(...(project.baselines ?? []).map(b =>
      el('li', b.sha256.slice(0,10) + ' · ' + b.reason + ' · ' + b.rules.map(r => r.id + ' ' + metrics[r.metric].operator + ' ' + r.limit + ' ' + metrics[r.metric].unit).join(', '))));
    get('baseline-save').disabled = locked;
    if (active && active.input.baseline?.sha256 !== baseline?.sha256) get('project-decision').textContent = 'Historis · persyaratan berubah. Jalankan kembali pengujian.';
    const revisionOptions = project.revisions.map(item => [item.id, item.label]);
    options(field(runForm, 'reference'), revisionOptions);
    options(field(runForm, 'alternative'), revisionOptions, priorRevisionId !== revision.id ? revision.id : field(runForm, 'alternative').value);
    options(field(observationForm, 'revision'), revisionOptions, priorRevisionId !== revision.id ? revision.id : field(observationForm, 'revision').value);
    priorRevisionId = revision.id;
    renderPlans();
    updateScope();
    updateObservation();
    renderArchive();
    for (const form of [planForm, runForm, observationForm]) form.querySelector('fieldset').disabled = locked;
    for (const id of ['review-plan-save', 'review-plan-open', 'review-plan-name', 'review-observation-save', 'review-replay']) get(id).disabled = locked;
    if (!project.reviewPlans?.length || planDirty) field(runForm, 'referencePlan').closest('fieldset').disabled = true;
  }

  function renderFindings(result, plan) {
    get('review-finding-rows').replaceChildren(...result.assessments.flatMap(entry => {
      const rule = plan.rules.find(item => item.id === entry.ruleId);
      const {unit, operator} = metrics[rule.metric];
      return ['simulation', 'measured', 'agreement'].filter(key => entry[key]).map(key => {
        const check = entry[key];
        const focus = check.asset && check.timestamp ? button(`${check.asset} · ${clock(check.timestamp)}`, () => selectAsset(check.asset)) : null;
        const detail = el('div', `${check.covered}/${check.expected} interval · ${clock(entry.from)} – ${clock(entry.to)} ${check.reason}`);
        if (focus) detail.append(focus);
        return row(`${rule.id} · ${rule.title} · ${rule.source}`, evidenceNames[key], decisions[check.status],
          `${display(check.value, unit)} · batas ${operator} ${display(check.limit, unit)} · margin ${display(check.margin, unit)}`, detail);
      });
    }));
  }

  function selectAsset(asset) {
    activeAsset = activeAsset === asset ? null : asset;
    pairPage = 0;
    renderDetail();
    get('review-detail-title').focus();
  }

  function renderDetail() {
    if (!active) return;
    const item = active.cases.find(entry => entry.id === activeCase);
    const side = get('review-detail-side').value;
    const result = item.results[side];
    const revision = active.input.revisions[side];
    get('review-detail-title').textContent = `${caseLabel(item)} · ${sideLabel[side]}${activeAsset ? ` · ${activeAsset}` : ''}`;
    drawLineTree(get('review-diagram'), [...revision.model.buses, ...revision.model.branches], asset => selectAsset(asset.id));
    for (const id of ['review-finding-rows', 'review-trace', 'review-pair-rows', 'review-observation-summary']) get(id).replaceChildren();
    get('review-pair-context').textContent = 'Belum ada dataset yang diarsipkan pada sisi ini.';
    get('mandatory-results').replaceChildren(...(result?.mandatory ?? []).map(entry => {
      const rule = active.input.baseline.rules.find(r => r.id === entry.ruleId);
      return el('li', [rule.id, decisions[entry.status], entry.difference, entry.pending && 'Belum ditinjau',
        ...[entry.simulation,entry.measured,entry.agreement].filter(Boolean).map(check =>
          [check.asset, clock(check.timestamp), display(check.value, metrics[rule.metric].unit), metrics[rule.metric].operator, rule.limit,
            '· margin', display(check.margin), check.covered + '/' + check.expected, check.reason].join(' '))].filter(Boolean).join(' · '));
    }));
    if (!result) {
      get('review-detail-status').textContent = item.reason ?? (!item[side] ? 'Kasus tidak ada pada revisi ini.' : 'Kasus belum selesai.');
      get('review-pair-prev').disabled = get('review-pair-next').disabled = true;
      return;
    }
    const service = result.service;
    const dataset = active.input.datasets.find(item => item.id === result.datasetId);
    get('review-detail-status').textContent = [
      'Perhitungan ' + (result.coverage.completed === result.coverage.expected ? 'lengkap' : result.coverage.completed ? 'parsial' : 'gagal') +
      ' · Studi pilihan ' + decisions[result.status] + ' · Persyaratan kasus ' + (decisions[result.projectStatus] ?? 'historis'),
      service.subtotal ? 'Subtotal parsial ' + display(service.subtotal.ens, 'MWh') : '',
      `Simulasi ${decisions[result.simulation]} · pengukuran ${decisions[result.measurement] ?? 'tidak diwajibkan oleh kriteria'}${dataset ? ` · data ${originLabel(dataset.origin).toLowerCase()}` : ''}`,
      `${clock(service.from)} – ${clock(service.to)} · ${service.covered}/${service.expected} interval`,
      `Diminta ${display(service.requested, 'MWh')} · terlayani ${display(service.served, 'MWh')} · ENS ${display(service.ens, 'MWh')} · ENS kritis ${display(service.criticalEns, 'MWh')}`,
      `Aset terisolasi ${service.isolated.join(', ') || '—'}`, result.reason
    ].filter(Boolean).join('. ');
    const archived = [...result.trace, ...result.assessments.flatMap(entry => entry.evidenceRows),
      ...[service.before, service.after].filter(Boolean)];
    const trace = new Map(archived.filter(sample => !activeAsset || sample.asset === activeAsset)
      .map(sample => [JSON.stringify(sample), sample]));
    const flags = ['voltage_pu', 'current_A', 'loading_pct', 'supply_MW', 'ENS_MWh'];
    const extrema = rowsOf(result.metrics).filter(([key, val]) => val.timestamp && (!activeAsset || val.asset === activeAsset) &&
      ['minimumVoltage', 'maximumVoltage', 'loading'].includes(key));
    const loads = (service.loadTotals ?? []).filter(load => !activeAsset || load.asset === activeAsset || load.bus === activeAsset);
    get('review-trace').replaceChildren(...extrema.map(([key, val]) => el('li',
      `${projectMetrics[key]?.[0] ?? 'Pembebanan maksimum'} · ${val.asset} · ${clock(val.timestamp)} · ${display(val.value, projectMetrics[key]?.[1] ?? '%')}`)),
      ...loads.map(load => el('li', `${load.asset} · ${load.bus}${load.critical ? ' · kritis' : ''} · ENS ${display(load.ens, 'MWh')} pada jendela uji`)),
      ...[...trace.values()].map(sample => el('li', [sample.asset ?? 'Jaringan', clock(sample.timestamp), sample.status,
        ...flags.filter(key => Object.hasOwn(sample, key)).map(key => `${key} ${display(sample[key])}`)].filter(Boolean).join(' · '))));
    renderFindings(result, active.input.plans[side]);
    if (dataset) get('review-pair-context').textContent = `${dataset.label} · ${originLabel(dataset.origin)} · ${dataset.source} · SHA-256 ${dataset.observationSha256.slice(0, 12)}.`;
    const matching = result.pairs.filter(pair => !activeAsset || pair.asset === activeAsset);
    const groups = result.observations.filter(group => !activeAsset || group.asset === activeAsset);
    get('review-observation-summary').replaceChildren(...groups.map(group => row(`${group.asset} · ${group.metric}`,
      `${group.paired}/${group.available}`, display(group.bias, group.unit), display(group.mae, group.unit), `${display(group.maximum, group.unit)} · ${clock(group.timestamp)}`)));
    get('review-pair-rows').replaceChildren(...matching.slice(pairPage * 50, (pairPage + 1) * 50).map(pair => row(
      `${pair.asset} · ${clock(pair.timestamp)}`, pair.metric, display(pair.simulated, pair.unit), display(pair.measured, pair.unit),
      pair.reason || display(pair.residual, pair.unit))));
    get('review-pair-prev').disabled = !pairPage;
    get('review-pair-next').disabled = (pairPage + 1) * 50 >= matching.length;
  }

  function show(record, historical = false) {
    active = record;
    activeCase = 'normal';
    activeAsset = null;
    pairPage = 0;
    get('review-detail-side').value = 'alternative';
    get('review-results').hidden = false;
    get('review-result-identity').textContent = `${historical ? 'Snapshot arsip · ' : ''}${record.solverVersion} · ${record.evaluatorVersion} · build ${record.build} · ${clock(record.createdAt)} · SHA-256 ${record.sha256.slice(0, 12)}${record.replayOf ? ` · replay dari ${record.replayOf}` : ''}.`;
    const comparison = {comparable: 'Cakupan setara', 'not-comparable': 'Tidak setara untuk keputusan desain bersama', incomplete: 'Pembandingan belum selesai'};
    get('review-result-summary').textContent = [comparison[record.comparison], record.cancelled ? 'Paket parsial' : '',
      ...reviewSides.map(side => {
        const count = record.summary[side];
        return `${sideLabel[side]} · ${count.executed}/${count.included} gangguan dieksekusi, ${count.excluded} dikecualikan, ${count.pass} memenuhi, ${count.fail} melanggar, ${count.unknown} belum dapat dinilai`;
      })].filter(Boolean).join('. ');
    get('project-decision').textContent = record.acceptance ? reviewSides.map(side => {
      const decision = record.acceptance[side];
      return sideLabel[side] + ' · Penerimaan proyek ' + decisions[decision.status] + ' · Normal ' + decisions[decision.normal] +
      ' · Gangguan ' + decisions[decision.contingency] + (decision.missing.length ? ' · Belum tercakup ' + decision.missing.join(', ') : '');
    }).join(' / ') : 'Snapshot P2 · arti cakupan historis. Jalankan ulang dengan persyaratan wajib untuk keputusan baru.';
    const sorted = [...record.cases].sort((a, b) => {
      if (!a.asset || !b.asset) return a.asset ? 1 : b.asset ? -1 : 0;
      const severity = item => item.results.alternative?.service;
      const rank = item => item.results.alternative?.coverage?.completed === item.results.alternative?.coverage?.expected && !!severity(item);
      if (!a.numeric || !b.numeric) return Number(!!b.numeric)-Number(!!a.numeric) || a.id.localeCompare(b.id,'en');
      return Number(rank(b)) - Number(rank(a)) || (severity(b)?.criticalEns ?? 0) - (severity(a)?.criticalEns ?? 0) ||
        (severity(b)?.ens ?? 0) - (severity(a)?.ens ?? 0) || a.id.localeCompare(b.id, 'en');
    });
    get('review-case-rows').replaceChildren(...sorted.map(item => {
      const link = button(caseLabel(item), () => {
        activeCase = item.id;
        activeAsset = null;
        pairPage = 0;
        renderDetail();
        get('review-detail-title').focus();
      });
      return row(link, ...reviewSides.map(side => item.results[side] ? 'Studi ' + decisions[item.results[side].status] + ' · Wajib ' + (decisions[item.results[side].projectStatus] ?? 'historis') : item.reason ? 'Dikecualikan' : 'Belum dapat dinilai'),
        display(item.results.alternative?.service.ens), item.comparison.reason || (item.numeric ? 'Setara' : 'Input setara · hasil belum dapat dibandingkan'));
    }));
    renderDetail();
    get('review-results-title').focus();
  }

  async function execute(request, replayOf = null, project = state().project) {
    const progress = get('review-progress');
    const cancel = get('review-cancel');
    const progressText = get('review-progress-text');
    controller = new AbortController();
    progress.hidden = false;
    cancel.hidden = false;
    try {
      const record = await runReview(project, request, {build, replayOf, signal: controller.signal, onProgress: ({completed, total, caseId}) => {
        progress.max = Math.max(1, total);
        progress.value = completed;
        progressText.textContent = `${completed}/${total} pengujian per sisi${caseId ? ` · ${caseId}` : ''}.`;
      }});
      show(record);
      await persist({reviews: [...(state().project.reviews ?? []), record]});
      status(record.cancelled ? 'Paket parsial tersimpan.' : 'Paket review tersimpan.');
    } finally {
      cancel.hidden = true;
      progress.hidden = true;
      controller = null;
    }
  }

  get('baseline-save').addEventListener('click', () => protectedTask(async () => {
    const {project,revision} = state();
    const versions = project.baselines ?? [];
    const list = id => get(id).value.split(',').map(s => s.trim()).filter(Boolean);
    const assets = list('baseline-assets');
    if (assets.some(id => !revision.model.branches.some(b => b.id === id))) throw new Error('Periksa ID aset wajib.');
    const {start,end} = inputs();
    const next = await baselineVersion({id: crypto.randomUUID(), parentId: versions.at(-1)?.id ?? null,
      name: get('review-plan-name').value, reason: get('baseline-reason').value, mode: get('baseline-mode').value,
      start, end, assets, pending: list('baseline-pending'), rules});
    await persist({baselines: [...versions,next]});
    status('Versi wajib tersimpan.');
  }));

  options(field(planForm, 'metric'), rowsOf(metrics).map(([key, metric]) => [key, metric.label]));
  planForm.addEventListener('change', event => {
    if (['metric', 'scope', 'family', 'window'].includes(event.target.name)) updateRule();
  });
  planForm.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const rule = normalizeRule({...Object.fromEntries(new FormData(planForm)), limit: field(planForm, 'limit').valueAsNumber,
        start: field(planForm, 'start').valueAsNumber * 4, end: field(planForm, 'end').valueAsNumber * 4});
      if (!editingRuleId && rules.some(item => item.id === rule.id)) throw new RangeError('ID kriteria sudah dipakai.');
      rules = [...rules.filter(item => item.id !== rule.id), rule];
      planDirty = true;
      refresh();
      editRule();
      get('review-rule-editor').open = false;
      status('Kriteria diterapkan pada draf.');
    } catch (error) { status(error.message); }
  });
  get('review-rule-reset').addEventListener('click', () => editRule());
  get('review-plan-open').addEventListener('change', event => {
    const selected = state().project.reviewPlans?.find(plan => plan.id === event.target.value);
    planParent = selected?.id ?? null;
    rules = selected?.rules ?? defaultRules(state().revision.basis.criteria);
    planDirty = false;
    editRule();
    get('review-plan-name').value = selected?.name ?? 'Penerimaan Arunika';
    refresh();
  });
  get('review-plan-name').addEventListener('input', () => { planDirty = true; refresh(); });
  get('review-plan-save').addEventListener('click', () => protectedTask(async () => {
    const plan = await normalizePlan({id: crypto.randomUUID(), parentId: planParent, name: get('review-plan-name').value, rules});
    await persist({reviewPlans: [...(state().project.reviewPlans ?? []), plan]});
    planParent = plan.id;
    planDirty = false;
    refresh();
    for (const side of reviewSides) field(runForm, `${side}Plan`).value = plan.id;
    status('Versi rencana uji tersimpan.');
  }));
  observationForm.addEventListener('change', () => {
    updateObservation();
    pending = null;
    get('review-observation-preview').hidden = true;
  });
  get('review-observation-template').addEventListener('click', () => {
    const revision = state().project.revisions.find(rev => rev.id === field(observationForm, 'revision').value);
    saveFile('contoh-pengukuran-arunika.csv',
      `${observationHeader}\r\n${timeAt(revision.basis, 0)},${revision.model.source},voltage_ll_rms,${revision.model.baseKV},kV\r\n`, 'text/csv');
  });
  observationForm.addEventListener('submit', event => {
    event.preventDefault();
    const file = field(observationForm, 'file').files[0];
    const revision = state().project.revisions.find(rev => rev.id === field(observationForm, 'revision').value);
    const metadata = {id: crypto.randomUUID(), revisionId: revision.id, caseId: field(observationForm, 'case').value,
      start: field(observationForm, 'start').valueAsNumber * 4, end: field(observationForm, 'end').valueAsNumber * 4,
      label: field(observationForm, 'label').value, source: field(observationForm, 'source').value, origin: field(observationForm, 'origin').value};
    protectedTask(async () => {
      pending = null;
      get('review-observation-preview').hidden = true;
      if (!file || file.size > 2_000_000) throw new RangeError('Pilih CSV pengukuran hingga 2 MB.');
      pending = await parseMeasurements(await file.text(), metadata, revision);
      const groups = new Map();
      for (const item of pending.rows) {
        const key = `${item.asset} · ${item.metric} · ${item.unit}`;
        groups.set(key, (groups.get(key) ?? 0) + 1);
      }
      get('review-observation-preview').hidden = false;
      get('review-observation-note').textContent = `${pending.rows.length} sampel · ${originLabel(pending.origin)} · ${pending.caseId} · ${clock(pending.rows[0].timestamp)} – ${clock(pending.rows.at(-1).timestamp)}.`;
      get('review-observation-rows').replaceChildren(...[...groups].map(([key, count]) => el('li', `${key} · ${count} sampel`)));
      status('CSV valid. Simpan dataset untuk memasukkannya ke pengujian.');
    });
  });
  get('review-observation-save').addEventListener('click', () => protectedTask(async () => {
    if (!pending) return;
    await persist({reviewDatasets: [...(state().project.reviewDatasets ?? []), pending]});
    datasetSelection.add(pending.id);
    pending = null;
    get('review-observation-preview').hidden = true;
    field(observationForm, 'file').value = '';
    refresh();
    status('Dataset pengukuran tersimpan.');
  }));
  get('review-observation-cancel').addEventListener('click', () => {
    pending = null;
    get('review-observation-preview').hidden = true;
    status('Pratinjau pengukuran dibatalkan.');
  });
  runForm.addEventListener('change', event => {
    if (['screen', 'reference', 'alternative', 'start', 'end'].includes(event.target.name)) updateScope();
  });
  runForm.addEventListener('submit', event => {
    event.preventDefault();
    const input = inputs();
    const cases = updateScope();
    input.exclusions = cases.filter(item => exclusions.has(item.asset)).map(item => ({asset: item.asset, reason: exclusions.get(item.asset)}));
    input.datasetIds = [...get('review-datasets').querySelectorAll('input:checked')].map(item => item.dataset.datasetId);
    protectedTask(() => execute(input));
  });
  get('review-cancel').addEventListener('click', () => controller?.abort());
  get('review-detail-side').addEventListener('change', () => { activeAsset = null; pairPage = 0; renderDetail(); });
  get('review-pair-prev').addEventListener('click', () => { pairPage -= 1; renderDetail(); });
  get('review-pair-next').addEventListener('click', () => { pairPage += 1; renderDetail(); });
  get('review-export-json').addEventListener('click', () => saveFile(`${active.id}.json`, JSON.stringify(active), 'application/json'));
  get('review-export-csv').addEventListener('click', () => saveFile(`${active.id}.csv`, reviewCsv(active), 'text/csv'));
  get('review-replay').addEventListener('click', () => protectedTask(() => {
    const source = active;
    const snapshot = {...source.project, baselines: source.input.baseline ? [source.input.baseline] : [], revisions: Object.values(source.input.revisions),
      reviewPlans: Object.values(source.input.plans), reviewDatasets: source.input.datasets};
    return execute(source.input.request, source.id, snapshot);
  }));
  updateRule();
  refresh();
  if (state().project.reviews?.length === 1 && !state().project.runs.length && state().project.copiedFrom) show(state().project.reviews[0], true);
  return {refresh};
}
