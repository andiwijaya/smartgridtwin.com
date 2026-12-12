import {display} from '../locales/display.mjs';
import {drawLineTree, el, saveFile} from './engineering-ui.mjs';
import {assetId, intervalCount, normalizeModel, projectMetrics, shortLabel} from './project-model.mjs';
import {evaluateProject, newRevision, parseProfiles, profileCsv, profilePreview, projectCsv,
  projectFileText, reopenRun, revisionById, summarizeRun} from './project-files.mjs';
import {saveProject} from './project-storage.mjs';
import {setupReview} from './review-editor.mjs';
import {reviewProjectSchema} from './review-archive.mjs';

const get = id => document.getElementById(id);
const num = new Intl.NumberFormat('id-ID', {maximumFractionDigits: 4});
const columns = {bus: 'buses', branch: 'branches', load: 'loads'};
const nouns = {bus: 'bus', branch: 'cabang', load: 'beban'};
const verdict = {pass: 'Memenuhi', fail: 'Melanggar', unknown: 'Belum dapat dinilai'};
const field = (form, name) => form.elements.namedItem(name);
const units = {minPu: 'p.u.', maxPu: 'p.u.', maxLoading: '%', maxEns: 'MWh'};

function numberText(value, unit = '') {
  return Number.isFinite(value) ? `${num.format(value)}${unit ? ` ${unit}` : ''}` : '—';
}

function options(select, entries, current = select.value) {
  select.replaceChildren(...entries.map(([value, label]) => new Option(display(label), value)));
  if (entries.some(([value]) => value === current)) select.value = current;
}

function button(label, action) {
  const item = el('button', label);
  item.type = 'button';
  item.addEventListener('click', action);
  return item;
}

export function setupProjectEditor(initial, build) {
  let project = initial;
  let base = revisionById(project, project.activeId);
  let draft = structuredClone({model: base.model, basis: base.basis});
  let dirty = false;
  let busy = false;
  let pendingProfile = null;
  let run = null;
  let review = null;
  let profileRequest = 0;
  const editing = new Map();
  const runForm = get('project-run');
  const root = get('project-editor');
  const status = get('workspace-status');

  const report = message => { status.textContent = display(message); };
  const list = type => draft.model[columns[type]];
  const channels = () => draft.model.buses.map(bus => [bus.id, `${bus.id} · ${bus.label}`]);
  const loads = () => draft.model.loads.map(load => [load.id, `${load.id} · ${load.label}`]);

  function canRun() {
    runForm.querySelector('fieldset').disabled = busy || dirty;
    get('open-revision').disabled = busy || dirty;
    get('project-name').disabled = busy;
    get('discard-draft').disabled = busy || !dirty;
    get('project-run-csv').disabled = dirty || !run || !!run.historical;
    get('project-run-json').disabled = dirty || !run;
    review?.refresh();
  }

  async function task(action) {
    if (busy) return;
    busy = true;
    for (const fieldset of root.querySelectorAll('fieldset')) fieldset.disabled = true;
    canRun();
    try {
      await action();
    } catch (error) {
      report(error.message);
    } finally {
      busy = false;
      for (const fieldset of root.querySelectorAll('fieldset')) fieldset.disabled = false;
      canRun();
    }
  }

  function markDirty(message) {
    dirty = true;
    profileRequest += 1;
    pendingProfile = null;
    get('profile-preview').hidden = true;
    get('revision-summary').textContent = `Draf dari ${display(base.label)}. Simpan revisi untuk menjalankan pengaturan ini.`;
    if (run) get('run-note').textContent = 'Draf berubah. Hasil yang terlihat berasal dari revisi sebelum perubahan.';
    report(message);
    canRun();
  }

  function resetEditor(type) {
    const form = get(`${type}-form`);
    editing.delete(type);
    form.reset();
    field(form, 'id').readOnly = false;
    get(`${type}-legend`).textContent = `Tambah ${nouns[type]}`;
    get(`${type}-apply`).textContent = 'Tambah';
    get(`${type}-cancel`).hidden = true;
    if (type === 'load') {
      for (const name of ['p', 'q']) {
        field(form, name).disabled = false;
        get(`load-${name}-label`).hidden = false;
      }
    }
  }

  function edit(type, id) {
    if (busy) return;
    const item = list(type).find(asset => asset.id === id);
    const form = get(`${type}-form`);
    for (const [key, value] of Object.entries(item)) {
      const input = field(form, key);
      if (input) input.value = value;
    }
    editing.set(type, id);
    field(form, 'id').readOnly = true;
    get(`${type}-legend`).textContent = `Ubah ${nouns[type]} ${id}`;
    get(`${type}-apply`).textContent = 'Terapkan perubahan';
    get(`${type}-cancel`).hidden = false;
    if (type === 'load') {
      field(form, 'critical').checked = draft.basis.demands.find(load => load.id === id).critical;
      for (const name of ['p', 'q']) {
        field(form, name).disabled = true;
        get(`load-${name}-label`).hidden = true;
      }
    }
    form.closest('details').open = true;
    field(form, 'label').focus();
  }

  function remove(type, id) {
    if (busy) return;
    if (type === 'bus' && (draft.model.source === id || draft.model.branches.some(branch => branch.from === id || branch.to === id)
      || draft.model.loads.some(load => load.bus === id))) {
      report(`Bus ${id} masih dirujuk oleh sumber, cabang, atau beban. Pindahkan referensi tersebut dahulu.`);
      return;
    }
    if (type === 'load' && draft.model.loads.length === 1) {
      report('Model harus memiliki minimal satu beban.');
      return;
    }
    draft.model[columns[type]] = list(type).filter(asset => asset.id !== id);
    if (type === 'load') draft.basis.demands = draft.basis.demands.filter(load => load.id !== id);
    resetEditor(type);
    markDirty(`${id} dihapus dari draf. Revisi dan bukti lama tetap tersedia.`);
    renderModel();
  }

  function editValues(type, form) {
    const value = name => field(form, name).value;
    const numeric = name => field(form, name).valueAsNumber;
    const id = assetId(value('id'));
    const label = shortLabel(value('label'));
    if (!editing.has(type) && Object.keys(columns).some(kind => list(kind).some(item => item.id === id))) throw new RangeError(`ID aset ${id} sudah dipakai.`);
    if (type === 'bus') return {id, label};
    if (type === 'branch') {
      if (value('from') === value('to')) throw new RangeError('Cabang harus menghubungkan dua bus berbeda.');
      return {id, label, kind: value('kind'), from: value('from'), to: value('to'), rOhm: numeric('rOhm'), xOhm: numeric('xOhm'), ratingMVA: numeric('ratingMVA')};
    }
    const profile = draft.basis.demands.find(load => load.id === id);
    const critical = field(form, 'critical').checked;
    if (profile) profile.critical = critical;
    else draft.basis.demands.push({id, critical, samples: Array.from({length: intervalCount}, () => [numeric('p'), numeric('q')])});
    return {id, label, bus: value('bus')};
  }

  function renderCollection(type, rowValues) {
    const table = get(`${type}-rows`);
    table.replaceChildren(...list(type).map(asset => {
      const row = el('tr');
      for (const value of rowValues(asset)) row.append(el('td', value));
      const actions = el('td', undefined, 'project-actions');
      actions.append(button(`Ubah ${asset.id}`, () => edit(type, asset.id)), button(`Hapus ${asset.id}`, () => remove(type, asset.id)));
      row.append(actions);
      return row;
    }));
  }

  function renderModel() {
    const sourceForm = get('source-form');
    options(field(sourceForm, 'source'), channels(), draft.model.source);
    for (const name of ['sourcePu', 'baseKV', 'baseMVA']) field(sourceForm, name).value = draft.model[name];
    for (const name of Object.keys(units)) field(sourceForm, name).value = draft.basis.criteria[name];
    for (const name of ['from', 'to']) options(field(get('branch-form'), name), channels());
    options(field(get('load-form'), 'bus'), channels());
    renderCollection('bus', bus => [bus.id, bus.label]);
    renderCollection('branch', branch => [`${branch.id} · ${branch.label}`, branch.from, branch.to,
      `${numberText(branch.rOhm)} / ${numberText(branch.xOhm)}`, numberText(branch.ratingMVA)]);
    renderCollection('load', load => {
      const profile = draft.basis.demands.find(item => item.id === load.id);
      return [`${load.id} · ${load.label}`, load.bus, profile?.critical ? 'Ya' : '—', numberText(Math.max(...(profile?.samples ?? [[0]]).map(sample => sample[0])))];
    });
    const detail = get('diagram-message');
    try {
      const model = normalizeModel(draft.model);
      drawLineTree(get('project-tree'), [...model.buses, ...model.branches], asset => edit(asset.from ? 'branch' : 'bus', asset.id));
      detail.textContent = 'Pilih aset untuk membuka editor. Beban dan profil ditampilkan di tabel.';
    } catch (error) {
      get('project-tree').replaceChildren();
      detail.textContent = `Diagram draf belum lengkap. ${display(error.message)}`;
    }
    const preview = profilePreview(draft.basis);
    get('profile-current').textContent = `${display(draft.basis.provenance)} · ${draft.basis.start} · 96 interval · puncak ${numberText(preview.peakKW, 'kW')}.`;
  }

  function renderStudyForm() {
    const revisions = project.revisions.map(item => [item.id, item.label]);
    options(get('open-revision'), revisions, base.id);
    options(field(runForm, 'referenceId'), revisions);
    options(field(runForm, 'capId'), [['', 'Tanpa batas layanan'], ...loads()]);
    options(field(runForm, 'outageAsset'), draft.model.branches.map(branch => [branch.id, `${branch.id} · ${branch.label}`]), 'F1');
    options(field(runForm, 'sensitivityLoad'), [['', 'Semua beban'], ...loads()]);
    updateRunMode();
  }

  function renderArchive() {
    const nodes = project.runs.map(entry => {
      const row = el('li');
      const label = `${entry.label} · ${revisionById(project, entry.alternativeId).label}`;
      row.append(el('span', label), el('small', entry.createdAt), button('Buka bukti', () => task(async () => {
        run = await reopenRun(project, entry);
        renderRun();
        report(run.historical ? 'Ringkasan historis · belum diverifikasi ulang.' : `Bukti ${entry.id} dihitung ulang dari revisi arsip.`);
      })));
      return row;
    });
    get('archive-list').replaceChildren(...(nodes.length ? nodes : [el('li', 'Belum ada studi tersimpan.')]));
  }

  function openRevision(id) {
    base = revisionById(project, id);
    draft = structuredClone({model: base.model, basis: base.basis});
    dirty = false;
    profileRequest += 1;
    pendingProfile = null;
    get('profile-preview').hidden = true;
    get('project-name').value = project.name;
    get('project-heading').textContent = project.name;
    get('revision-summary').textContent = `${display(base.label)} · basis ${base.identity.basisSha256.slice(0, 12)} · model ${base.identity.modelSha256.slice(0, 12)}.`;
    for (const type of Object.keys(columns)) resetEditor(type);
    renderModel();
    renderStudyForm();
    renderArchive();
    if (run) get('run-note').textContent = 'Tabel masih menampilkan run dengan revisi yang tercantum di hasil.';
    canRun();
  }

  async function draftProject(copy = false) {
    if (!dirty) return project;
    if (project.revisions.length === 100) throw new RangeError('Ruang revisi penuh. Ekspor proyek sebelum menyusun proyek baru.');
    const label = copy ? 'Cadangan draf' : get('revision-name').value;
    const added = await newRevision(label, draft, base.id);
    return {...project, name: shortLabel(get('project-name').value, 'Nama proyek'), activeId: added.id, revisions: [...project.revisions, added]};
  }

  function updateRunMode() {
    const mode = field(runForm, 'mode').value;
    for (const group of runForm.querySelectorAll('[data-mode]')) {
      group.hidden = group.dataset.mode !== mode;
      for (const control of group.querySelectorAll('input,select')) control.disabled = group.hidden;
    }
    get('compare-revision-control').hidden = mode === 'outage' || (mode === 'sensitivity' && !field(runForm, 'both').checked);
  }

  function requestRun() {
    const value = name => field(runForm, name).value;
    const numeric = name => field(runForm, name).valueAsNumber;
    const type = value('mode');
    let referenceId = base.id;
    let referenceScenario = {type: 'normal'};
    let alternativeScenario;
    if (type === 'normal') {
      referenceId = value('referenceId');
      alternativeScenario = {type, cap: value('capId') ? {id: value('capId'), kw: numeric('capKW')} : null};
    } else if (type === 'outage') {
      alternativeScenario = {type, asset: value('outageAsset'), start: numeric('outageStart') * 4, end: numeric('outageEnd') * 4};
    } else {
      alternativeScenario = {type, load: value('sensitivityLoad'), factor: numeric('factor')};
      if (field(runForm, 'both').checked) {
        referenceId = value('referenceId');
        referenceScenario = alternativeScenario;
      }
    }
    return {referenceId, alternativeId: base.id, referenceScenario, alternativeScenario};
  }

  function renderDetails() {
    const selected = run[get('detail-variant').value];
    const assets = [...new Set(selected.rows.map(row => row.asset).filter(Boolean))];
    options(get('detail-asset'), [['', 'Ringkasan jaringan'], ...assets.map(id => [id, id])]);
    const asset = get('detail-asset').value || undefined;
    const matching = selected.rows.filter(row => row.asset === asset);
    options(get('detail-interval'), [['', 'Semua interval'], ...matching.map(row => [String(row.minute), row.timestamp])]);
    const interval = get('detail-interval').value;
    const rows = matching.filter(row => interval === '' || String(row.minute) === interval);
    const keys = [...new Set(matching.flatMap(Object.keys))];
    get('project-detail-head').replaceChildren(...keys.map(key => el('th', key)));
    get('project-detail-body').replaceChildren(...rows.map(row => {
      const line = el('tr');
      line.append(...keys.map(key => el('td', typeof row[key] === 'number' ? numberText(row[key]) : row[key] ?? '—')));
      return line;
    }));
  }

  function renderRunTree() {
    drawLineTree(get('run-tree'), run[get('detail-variant').value].topology, asset => {
      get('detail-asset').value = asset.id;
      renderDetails();
    });
  }

  function renderRun() {
    get('project-results').hidden = false;
    get('run-heading').textContent = `Hasil studi · ${display(run.label)}`;
    get('run-decision').textContent = run.historical ? 'Ringkasan historis · belum diverifikasi ulang.' : run.comparison.status === 'different-basis'
      ? 'Tidak setara untuk keputusan desain. Hasil tiap basis tersedia sebagai analisis skenario.'
      : `Keputusan alternatif · ${verdict[run.comparison.verdict] ?? verdict.unknown}.`;
    get('run-identity').textContent = `Acuan ${display(revisionById(project, run.referenceId).label)} (${run.referenceIdentity.basisSha256.slice(0, 12)}) · alternatif ${display(revisionById(project, run.alternativeId).label)} (${run.alternativeIdentity.basisSha256.slice(0, 12)}) · ${run.solverVersion}. Waktu hasil dalam UTC.`;
    get('run-note').textContent = [run.reference.message, run.alternative.message].filter(Boolean).join(' ');
    get('project-metrics').replaceChildren(...Object.entries({...projectMetrics, loading: ['Loading aset maksimum', '%']}).map(([key, [label, unit]]) => {
      const row = el('tr');
      const heading = el('th', label);
      heading.scope = 'row';
      row.append(heading);
      for (const [name, item] of [['reference', run.reference], ['alternative', run.alternative]]) {
        const metric = item.metrics[key];
        const cell = el('td', numberText(metric?.value, unit));
        if (!run.historical && Number.isFinite(metric?.minute)) {
          const clock = new Date(Date.parse(item.basis.start) + metric.minute * 60_000).toISOString().slice(11, 16);
          const trigger = button(`${metric.asset ?? 'Jaringan'} · ${clock} UTC`, () => {
            get('detail-variant').value = name;
            renderDetails();
            renderRunTree();
            const asset = get('detail-asset');
            if ([...asset.options].some(option => option.value === metric.asset)) asset.value = metric.asset;
            else asset.value = '';
            renderDetails();
            get('detail-interval').value = String(metric.minute);
            renderDetails();
            get('detail-variant').closest('details').open = true;
            get('detail-asset').focus();
          });
          trigger.className = 'finding-link';
          cell.append(trigger);
        }
        const criterion = item.criteria.find(rule => rule.metric === key);
        if (criterion) {
          const state = el('small', `${verdict[criterion.status]} · ${criterion.min === undefined ? '≤' : '≥'} ${numberText(criterion.min ?? criterion.max, unit)}`, `criterion ${criterion.status}`);
          cell.append(state);
        }
        row.append(cell);
      }
      return row;
    }));
    renderDetails();
    renderRunTree();
    canRun();
  }

  for (const type of Object.keys(columns)) {
    const form = get(`${type}-form`);
    get(`${type}-cancel`).addEventListener('click', () => resetEditor(type));
    form.addEventListener('submit', event => {
      event.preventDefault();
      try {
        const item = editValues(type, form);
        const previous = editing.get(type);
        if (previous) draft.model[columns[type]] = list(type).map(asset => asset.id === previous ? item : asset);
        else list(type).push(item);
        resetEditor(type);
        markDirty(`${item.id} diterapkan pada draf.`);
        renderModel();
      } catch (error) { report(error.message); }
    });
  }
  get('source-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const next = Object.fromEntries(Object.keys(units).map(name => [name, field(form, name).valueAsNumber]));
    if (next.minPu > next.maxPu) { report('Tegangan minimum harus lebih kecil atau sama dengan tegangan maksimum.'); return; }
    draft.model.source = field(form, 'source').value;
    for (const name of ['sourcePu', 'baseKV', 'baseMVA']) draft.model[name] = field(form, name).valueAsNumber;
    draft.basis.criteria = next;
    markDirty('Sumber dan kriteria diterapkan pada draf.');
    renderModel();
  });
  get('open-revision').addEventListener('change', event => openRevision(event.target.value));
  get('project-name').addEventListener('input', () => markDirty('Nama proyek diubah.'));
  get('discard-draft').addEventListener('click', () => { openRevision(base.id); report('Draf dibatalkan.'); });
  get('download-project').addEventListener('click', () => task(async () => {
    const snapshot = await draftProject(true);
    saveFile(`${project.id}.json`, projectFileText(snapshot), 'application/json');
  }));
  get('revision-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!dirty) { report('Belum ada perubahan untuk disimpan.'); return; }
    void task(async () => {
      const candidate = await draftProject();
      projectFileText(candidate);
      project = await saveProject(candidate, project.generation);
      openRevision(project.activeId);
      report('Revisi tersimpan.');
    });
  });
  get('profile-example').addEventListener('click', () => saveFile('profil-arunika.csv', profileCsv(draft.basis), 'text/csv'));
  get('profile-file').addEventListener('change', async event => {
    const file = event.currentTarget.files[0];
    if (!file) return;
    const request = ++profileRequest;
    get('profile-preview').hidden = true;
    try {
      if (file.size > 2_000_000) throw new RangeError('CSV melebihi batas 2 MB.');
      const text = await file.text();
      if (request !== profileRequest) return;
      pendingProfile = parseProfiles(text, draft.model, draft.basis, file.name);
      const preview = profilePreview(pendingProfile);
      get('profile-pending').textContent = `${pendingProfile.demands.length} ID beban · ${pendingProfile.start} · 96 interval per beban · puncak ${numberText(preview.peakKW, 'kW')} · energi ${numberText(preview.energyKWh, 'kWh')}.`;
      const buses = new Map(draft.model.loads.map(load => [load.id, load.bus]));
      get('profile-preview-loads').replaceChildren(...pendingProfile.demands.map(load =>
        el('li', `${load.id} → bus ${buses.get(load.id)} · puncak P ${numberText(Math.max(...load.samples.map(([p]) => p)), 'kW')}`)));
      get('profile-preview').hidden = false;
    } catch (error) {
      if (request === profileRequest) report(`Impor CSV gagal. ${display(error.message)}`);
    } finally {
      if (request === profileRequest) get('profile-file').value = '';
    }
  });
  get('profile-apply').addEventListener('click', () => {
    if (!pendingProfile) return;
    draft.basis = pendingProfile;
    markDirty('Profil diterapkan pada draf dan akan dipakai sebagai basis revisi baru.');
    renderModel();
  });
  get('profile-cancel').addEventListener('click', () => {
    pendingProfile = null;
    profileRequest += 1;
    get('profile-preview').hidden = true;
    report('Impor profil dibatalkan.');
  });
  runForm.addEventListener('change', updateRunMode);
  runForm.addEventListener('submit', event => {
    event.preventDefault();
    if (dirty) return;
    void task(async () => {
      const candidate = await evaluateProject(project, requestRun());
      run = candidate;
      renderRun();
      if (project.runs.length === 100) throw new RangeError('Ruang bukti penuh. Ekspor hasil yang tersedia di sesi ini.');
      project = await saveProject({...project, runs: [...project.runs, summarizeRun(candidate)]}, project.generation);
      renderArchive();
      report('Hasil studi tersimpan pada revisi yang dihitung.');
    });
  });
  get('project-run-csv').addEventListener('click', () => {
    if (run && !dirty) saveFile(`${run.id}.csv`, projectCsv(project, run), 'text/csv');
  });
  get('project-run-json').addEventListener('click', () => {
    if (run && !dirty) saveFile(`${run.id}.json`, JSON.stringify({...run, projectId: project.id, projectName: project.name}, null, 2), 'application/json');
  });
  get('detail-variant').addEventListener('change', () => { renderDetails(); renderRunTree(); });
  for (const id of ['detail-asset', 'detail-interval']) get(id).addEventListener('change', renderDetails);
  get('review-jump').addEventListener('click', event => {
    event.preventDefault();
    get('project-review').scrollIntoView();
    get('review-heading').setAttribute('tabindex', '-1');
    get('review-heading').focus();
  });
  window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = true; } });
  openRevision(base.id);
  for (const fieldset of root.querySelectorAll('fieldset')) fieldset.disabled = false;
  review = setupReview({build, task, state: () => ({project, revision: base, locked: busy || dirty}), persist: async updates => {
    const candidate = {reviewPlans: [], reviewDatasets: [], reviews: [], ...project, ...updates, schema: reviewProjectSchema};
    projectFileText(candidate);
    project = await saveProject(candidate, project.generation);
  }});
  canRun();
  root.hidden = false;
}
