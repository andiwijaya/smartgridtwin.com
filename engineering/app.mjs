import columns from '../locales/columns.json' with {type:'json'};
import {display} from '../locales/display.mjs';
import {studies} from './studies.mjs';
import {columnNames, comparisonOf, createEvidence, exportCsv, fixtureChecksum, restoreComparison, runIdentity, runStudy} from './study.mjs';
import {recordStudyEvent} from './telemetry.mjs';

const app = document.querySelector('[data-study]');
const study = studies.find(item => item.id === app.dataset.study);
const get = id => document.getElementById(id);
const form = get('study-form');
const fields = new Map();
const displayNumber = new Intl.NumberFormat('id-ID', {maximumFractionDigits: study.precision ?? 2});
const states = {pass: 'Memenuhi', fail: 'Melanggar', unknown: 'Belum dapat dinilai'};
let runs = null;
let revision = 0;
let activeReference = study.reference;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = display(text);
  if (className) node.className = className;
  return node;
}

function select(options) {
  const input = element('select');
  for (const [index, label] of options) input.add(new Option(display(label), index));
  return input;
}

function buildFields() {
  const preset = get('study-preset');
  for (const [index, option] of study.alternatives.entries()) preset.add(new Option(display(option.label), index));
  preset.add(new Option('Pengaturan sendiri', 'custom'));
  for (const field of study.fields) {
    const label = element('label', field.label);
    const control = field.options ? select(field.options.map(([, name], index) => [index, name])) : element('input');
    control.id = `input-${field.key}`;
    control.required = true;
    if (!field.options) {
      control.type = 'number';
      control.min = field.min;
      control.max = field.max;
      control.step = field.integer ? '1' : 'any';
    }
    if (study.lockedDemand && field.key === 'factoryMW') control.readOnly = true;
    label.htmlFor = control.id;
    label.append(control);
    fields.set(field.key, control);
    get('study-fields').append(label);
  }
  preset.addEventListener('change', () => {
    if (preset.value !== 'custom') {
      const input = study.alternatives[Number(preset.value)].input;
      setInput(study.lockedDemand ? {...input, factoryMW: activeReference.factoryMW,
        capMW: input.capMW === study.reference.capMW ? activeReference.capMW : input.capMW} : input);
    }
    invalidate();
  });
  setInput(study.alternatives[0].input);
}

function setInput(input) {
  for (const field of study.fields) {
    fields.get(field.key).value = field.options ? field.options.findIndex(([value]) => value === input[field.key]) : input[field.key];
  }
}

function readInput() {
  return Object.fromEntries(study.fields.map(field => {
    const control = fields.get(field.key);
    return [field.key, field.options ? field.options[Number(control.value)]?.[0] : control.valueAsNumber];
  }));
}

function useDemandReference(reference) {
  activeReference = reference;
  const demand = displayNumber.format(reference.factoryMW);
  get('reference-factoryMW').textContent = demand;
  get('reference-capMW').textContent = demand;
  get('demand-value').value = reference.factoryMW;
  get('locked-basis').textContent = `Kebutuhan terkunci ${demand} MW · 09.00–21.00 WIB · interval 15 menit.`;
  if (study.id === 'sambungan-arunika') get('study-title').textContent = `Uji sambungan pabrik ${demand} MW di Arunika`;
  for (const [index, option] of study.alternatives.entries()) {
    get('study-preset').options[index].text = display(option.label).replace('14 MW', `${demand} MW`);
  }
}

function time(minute) {
  if (!Number.isFinite(minute)) return '';
  const absolute = minute + study.startMinute;
  const minuteOfDay = absolute % 1440;
  const hours = String(Math.floor(minuteOfDay / 60)).padStart(2, '0');
  const minutes = String(minuteOfDay % 60).padStart(2, '0');
  return `${absolute >= 1440 ? 'Hari 2 · ' : ''}${hours}${document.documentElement.lang === 'en' ? ':' : '.'}${minutes}`;
}

function valueText(value, unit) {
  return Number.isFinite(value) ? `${displayNumber.format(value)}${unit ? ` ${display(unit)}` : ''}` : '—';
}

function metricCell(metric, unit, run, label) {
  const cell = element('td', valueText(metric?.value, unit));
  const detail = [metric?.asset, time(metric?.minute)].filter(Boolean).join(' · ');
  if (!detail) return cell;
  if (run.topology?.some(asset => asset.id === metric.asset)) {
    const button = element('button', detail, 'finding-link');
    button.type = 'button';
    button.addEventListener('click', () => {
      renderDiagram(run, label, metric.asset, metric.minute);
      get('diagram-summary').focus();
    });
    cell.append(button);
  } else cell.append(element('small', detail));
  return cell;
}

function ruleText(rule, unit) {
  const bounds = [];
  if (rule.min !== undefined) bounds.push(`≥ ${valueText(rule.min, unit)}`);
  if (rule.max !== undefined) bounds.push(`≤ ${valueText(rule.max, unit)}`);
  return bounds.join(' dan ');
}

function statusCell(cell, rule, unit, metric) {
  if (!rule) return cell;
  const status = element('div', states[rule.status], `criterion ${rule.status}`);
  status.append(element('small', ruleText(rule, unit)));
  const bound = metric?.value < rule?.min ? rule.min : metric?.value > rule?.max ? rule.max : null;
  if (rule.status === 'fail' && bound !== null) {
    const differenceUnit = unit === '%' ? 'poin persentase' : unit;
    status.append(element('small', `Selisih ${valueText(Math.abs(metric.value - bound), differenceUnit)}`));
  }
  cell.append(status);
  return cell;
}

function resultsTable(reference, alternative) {
  const body = get('metric-body');
  body.replaceChildren();
  for (const [key, [label, unit]] of Object.entries(study.metrics)) {
    const row = element('tr');
    const heading = element('th', label);
    heading.scope = 'row';
    const a = reference.metrics[key];
    const b = alternative.metrics[key];
    row.append(heading, statusCell(metricCell(a, unit, reference, 'Acuan'), reference.criteria.find(rule => rule.metric === key), unit, a),
      statusCell(metricCell(b, unit, alternative, 'Alternatif'), alternative.criteria.find(rule => rule.metric === key), unit, b));
    body.append(row);
  }
}

function columnLabel(key) {
  if (key === 'minute') return 'Waktu simulasi';
  const lang = document.documentElement.lang;
  const [field, unit] = key.split('_');
  const title = columns[field]?.[lang] ?? field;
  const symbols = {pct:'%', mps:'m/s', Lps:'L/s', min:lang==='en'?'min':'menit'};
  return unit ? title + ' · ' + (symbols[unit] ?? unit) : title;
}

function detailTable(reference, alternative) {
  const head = get('detail-head');
  const body = get('detail-body');
  const fields = columnNames(reference, alternative);
  head.replaceChildren();
  for (const name of ['Run', ...fields.map(columnLabel)]) {
    const th = element('th', name);
    th.scope = 'col';
    head.append(th);
  }
  const rows = document.createDocumentFragment();
  for (const [label, run] of [['Acuan', reference], ['Alternatif', alternative]]) {
    for (const interval of run.rows) {
      const row = element('tr');
      row.append(element('td', label));
      for (const field of fields) {
        const value = interval[field];
        row.append(element('td', field === 'minute' ? time(value) : typeof value === 'number' ? displayNumber.format(value) : value ?? '—'));
      }
      rows.append(row);
    }
  }
  body.replaceChildren(rows);
}

function renderChart(reference, alternative) {
  const chart = get('study-chart');
  const series = [reference, alternative].map(run => run.rows.filter(row => row.asset === undefined));
  const values = series.flat().map(row => row[study.chartKey]).filter(Number.isFinite);
  chart.hidden = !values.length;
  if (!values.length) return;
  const context = chart.getContext('2d');
  if (!context) return;
  const width = Math.max(240, chart.clientWidth);
  const height = width < 520 ? 195 : 232;
  const resolution = Math.min(devicePixelRatio, 2);
  chart.width = Math.round(width * resolution);
  chart.height = Math.round(height * resolution);
  chart.style.height = `${height}px`;
  context.setTransform(resolution, 0, 0, resolution, 0, 0);
  const max = Math.max(study.chartLimit ?? 0, ...values) || 1;
  const min = Math.min(0, ...values);
  const top = 24;
  const bottom = height - 32;
  const left = width < 520 ? 42 : 62;
  const right = width - 15;
  const yAt = number => bottom - (number - min) / (max - min || 1) * (bottom - top);
  context.clearRect(0, 0, width, height);
  context.font = `${width < 520 ? 11 : 14}px system-ui, sans-serif`;
  const axisNumber = new Intl.NumberFormat('id-ID', {maximumFractionDigits: 1});
  context.lineWidth = 1;
  for (let interval = 0; interval <= 4; interval++) {
    const y = top + interval / 4 * (bottom - top);
    context.strokeStyle = '#d5ded8';
    context.beginPath();
    context.moveTo(left, y);
    context.lineTo(right, y);
    context.stroke();
    context.fillStyle = '#344640';
    context.fillText(axisNumber.format(max - interval / 4 * (max - min)), 4, y + 5);
  }
  for (let interval = 0; interval < 4; interval++) {
    const x = left + interval / 4 * (right - left);
    context.fillText(time(interval * study.horizonMinutes / 4).split(' · ').at(-1), x, bottom + 22);
  }
  if (Number.isFinite(study.chartLimit)) {
    const limitY = yAt(study.chartLimit);
    context.strokeStyle = '#5a615a';
    context.setLineDash([2, 4]);
    context.beginPath();
    context.moveTo(left, limitY);
    context.lineTo(right, limitY);
    context.stroke();
  }
  for (const [index, rows] of series.entries()) {
    context.beginPath();
    context.strokeStyle = index ? '#08766c' : '#a0512b';
    context.lineWidth = 3;
    context.setLineDash(index ? [] : [9, 5]);
    let previousY = null;
    for (const row of rows) {
      const value = row[study.chartKey];
      if (!Number.isFinite(value)) {
        previousY = null;
        continue;
      }
      const x = left + row.minute / study.horizonMinutes * (right - left);
      const y = yAt(value);
      if (previousY !== null) {
        context.lineTo(x, previousY);
        context.lineTo(x, y);
      } else context.moveTo(x, y);
      previousY = y;
    }
    if (previousY !== null) context.lineTo(right, previousY);
    context.stroke();
  }
  context.setLineDash([]);
}

function renderDiagram(run, label, selected, minute) {
  const diagram = get('study-diagram');
  diagram.hidden = !run.topology?.length;
  if (diagram.hidden) return;
  const assets = get('diagram-assets');
  const summary = get('diagram-summary');
  const list = run.topology;
  const root = list.find(asset => !asset.from && !list.some(branch => branch.to === asset.id));
  if (!root) return;
  get('diagram-heading').textContent = `Diagram satu garis · ${label}`;

  function assetControl(asset) {
    const button = element('button', `${asset.id} · ${asset.label}`, 'asset-button');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(asset.id === selected));
    button.addEventListener('click', () => {
      for (const previous of assets.querySelectorAll('button[aria-pressed="true"]')) previous.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', 'true');
      showAsset(asset.id);
    });
    return button;
  }

  function lineTree(bus) {
    const item = element('li');
    item.append(assetControl(bus));
    const downstream = list.filter(branch => branch.from === bus.id);
    if (!downstream.length) return item;
    const group = element('ul');
    for (const branch of downstream) {
      const leaf = lineTree(list.find(asset => asset.id === branch.to));
      leaf.prepend(assetControl(branch));
      group.append(leaf);
    }
    item.append(group);
    return item;
  }

  function showAsset(id, atMinute) {
    const readings = run.rows.filter(row => row.asset === id);
    const values = readings.filter(row => Number.isFinite(row.loading_pct ?? row.voltage_pu));
    const row = atMinute === undefined ? values.reduce((extreme, value) => !extreme || (value.loading_pct ?? -value.voltage_pu) >
      (extreme.loading_pct ?? -extreme.voltage_pu) ? value : extreme, null) : readings.find(value => value.minute === atMinute);
    const isolated = readings.filter(value => value.status === 'terisolasi' || value.status === 'terputus').length;
    const metric = row?.loading_pct === undefined ? valueText(row?.voltage_pu, 'p.u.') : valueText(row.loading_pct, '%');
    const disconnection = isolated ? ` Terisolasi atau terputus selama ${isolated * study.stepMinutes} menit.` : '';
    summary.textContent = row ? `${id} · ${display(row.status)} · ${metric} pada ${time(row.minute)}.${disconnection}` : `${id} · Tidak ada nilai untuk kondisi ini.${disconnection}`;
  }

  assets.replaceChildren(lineTree(root));
  summary.textContent = 'Pilih aset untuk melihat hasil pembatas dan kondisi sambungan.';
  if (selected) showAsset(selected, minute);
}

function invalidate() {
  revision += 1;
  if (!runs) return;
  get('study-result-status').textContent = 'Input diubah. Tabel menunjukkan hasil dari pengaturan sebelumnya.';
  get('save-csv').disabled = true;
  get('save-json').disabled = true;
}

function runComparison() {
  try {
    const input = readInput();
    const reference = runStudy(study, activeReference);
    const alternative = runStudy(study, input);
    const comparison = comparisonOf(reference, alternative);
    revision += 1;
    runs = {reference, alternative};
    get('study-results').hidden = false;
    resultsTable(reference, alternative);
    if (get('study-detail').open) detailTable(reference, alternative);
    renderChart(reference, alternative);
    renderDiagram(alternative, 'Alternatif');
    const note = [display(alternative.message), display(study.compareNote?.(reference, alternative))].filter(Boolean).join(' ');
    get('study-note').textContent = note;
    get('study-note').hidden = !note;
    get('study-result-status').textContent = alternative.status === 'completed' ? 'Perbandingan selesai.' : 'Perhitungan tidak lengkap. Tinjau status dan tabel hasil.';
    const decision = get('design-decision');
    if (decision) {
      decision.textContent = comparison.status === 'different-basis'
        ? 'Tidak setara untuk keputusan desain. Tabel menampilkan hasil pada masing-masing basis.'
        : `Keputusan alternatif · ${states[comparison.verdict] ?? states.unknown} untuk kebutuhan ${displayNumber.format(activeReference.factoryMW)} MW.`;
    }
    get('save-csv').disabled = false;
    get('save-json').disabled = false;
    get('form-status').textContent = '';
    recordStudyEvent('study_comparison');
  } catch (error) {
    get('form-status').textContent = display(error.message);
  }
}

function saveFile(name, body, type) {
  const url = URL.createObjectURL(new Blob([body], {type}));
  const link = element('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function download(format) {
  if (!runs) return;
  const editingRevision = revision;
  const {reference, alternative} = runs;
  try {
    if (format === 'csv') {
      const [hash, a, b] = await Promise.all([fixtureChecksum(study), runIdentity(reference), runIdentity(alternative)]);
      if (editingRevision !== revision) return;
      saveFile(`${study.id}.csv`, exportCsv(study, reference, alternative, hash, {reference: a, alternative: b}), 'text/csv;charset=utf-8');
    } else {
      const evidence = await createEvidence(study, reference, alternative);
      if (editingRevision !== revision) return;
      saveFile(`${study.id}.json`, `${JSON.stringify(evidence, null, 2)}\n`, 'application/json');
    }
    recordStudyEvent('study_export');
  } catch (error) {
    get('form-status').textContent = `Ekspor gagal. ${display(error.message)}`;
  }
}

buildFields();
if (study.lockedDemand) {
  useDemandReference(study.reference);
  get('demand-form').addEventListener('submit', event => {
    event.preventDefault();
    const factoryMW = get('demand-value').valueAsNumber;
    const reference = {...study.reference, factoryMW, capMW: factoryMW};
    useDemandReference(reference);
    setInput({...study.alternatives[0].input, factoryMW});
    get('study-preset').value = '0';
    invalidate();
    get('form-status').textContent = `Skenario kebutuhan ${displayNumber.format(factoryMW)} MW siap dijalankan dengan acuan baru.`;
  });
  get('apply-demand').disabled = false;
}
recordStudyEvent('study_open');
get('restore-json').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  const editingRevision = revision;
  try {
    if (file.size > 10_000_000) throw new RangeError('Berkas studi terlalu besar. Batas impor adalah 10 MB.');
    const restored = await restoreComparison(study, await file.text());
    runStudy(study, restored.alternative);
    if (editingRevision !== revision) return;
    if (study.lockedDemand) useDemandReference(restored.reference);
    setInput(restored.alternative);
    get('study-preset').value = 'custom';
    runComparison();
    if (restored.rebased) get('form-status').textContent = 'Arsip memakai dua kebutuhan berbeda. Alternatif dijalankan kembali dengan acuan baru yang setara.';
  } catch (error) {
    get('form-status').textContent = `Impor gagal. ${display(error.message)}`;
  } finally {
    event.target.value = '';
  }
});
form.addEventListener('input', event => {
  if (!event.target.id.startsWith('input-')) return;
  get('study-preset').value = 'custom';
  invalidate();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  runComparison();
});
get('save-csv').addEventListener('click', () => download('csv'));
get('save-json').addEventListener('click', () => download('json'));
get('study-detail').addEventListener('toggle', event => {
  if (runs && event.target.open) detailTable(runs.reference, runs.alternative);
});
let chartWidth = 0;
new ResizeObserver(([entry]) => {
  const width = entry.contentRect.width;
  if (width !== chartWidth && width > 0 && runs) renderChart(runs.reference, runs.alternative);
  chartWidth = width;
}).observe(get('study-chart'));
get('run-comparison').disabled = false;
get('restore-json').disabled = false;
get('study-preset').disabled = false;
