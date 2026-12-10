import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {studies} from '../engineering/studies.mjs';
import {radialNetwork, solveRadial} from '../engineering/radial.mjs';
import {createEvidence, exportCsv, restoreInput, runStudy} from '../engineering/study.mjs';

const byId = id => studies.find(study => study.id === id);
const validation = name => JSON.parse(readFileSync(new URL(`../engineering/validation/${name}.json`, import.meta.url)));
const compare = (actual, expected, tolerance, message) => assert.ok(Math.abs(actual - expected) <= tolerance,
  `${message}: received ${actual}, expected ${expected} (tolerance ${tolerance})`);

test('EV policy reproduces the two public scenarios, marks criteria, and round-trips evidence', async () => {
  const study = byId('ev-baterai');
  const reference = runStudy(study, study.reference);
  const alternative = runStudy(study, study.alternatives[0].input);
  const read = run => ['peak', 'grid', 'ev', 'initialBattery', 'finalBattery'].map(key => run.metrics[key].value);
  assert.deepEqual(read(reference), [11.6, 40.04, 12, 2, 2]);
  assert.deepEqual(read(alternative), [4.4, 31.29, 12, 2, 2]);
  assert.deepEqual(reference.criteria.map(rule => rule.status), ['fail', 'pass']);
  assert.deepEqual(alternative.criteria.map(rule => rule.status), ['pass', 'pass']);
  assert.equal(alternative.rows.length, 96);
  const evidence = await createEvidence(study, reference, alternative);
  const restored = await restoreInput(study, JSON.stringify(evidence));
  assert.deepEqual(runStudy(study, restored), alternative);
  assert.equal(exportCsv(study, reference, alternative, evidence.fixtureSha256).trimEnd().split('\r\n').length, 193);
  assert.match(evidence.fixtureSha256, /^[a-f0-9]{64}$/);
  await assert.rejects(restoreInput(study, JSON.stringify({...evidence, modelVersion: 'invalid'})));
  await assert.rejects(restoreInput(study, JSON.stringify({...evidence, fixture: {id: 'changed'}})));
  assert.throws(() => runStudy(study, {...study.reference, end: study.reference.start}), /sesudah/);
});

test('criteria distinguish exact thresholds, near-boundary violations, and unavailable calculations', () => {
  const check = {fields: [{key: 'value', min: 0, max: 5}], criteria: [{metric: 'metric', max: 5}],
    run: ({value}) => (value === 0 ? {status: 'incomplete', rows: [], metrics: {}} : {rows: [], metrics: {metric: {value}}})};
  assert.equal(runStudy(check, {value: 5}).criteria[0].status, 'pass');
  assert.equal(runStudy(check, {value: 0}).criteria[0].status, 'unknown');
  check.fields[0].max = 6;
  assert.equal(runStudy(check, {value: 5.000001}).criteria[0].status, 'fail');
});

test('radial solver reproduces a closed-form case and rejects unsupported topology', () => {
  const input = {source: 'S', buses: ['S', 'B'], baseKV: 1, baseMVA: 1,
    branches: [{id: 'L', from: 'S', to: 'B', rOhm: 0.1, xOhm: 0, ratingMVA: 1}]};
  const network = radialNetwork(input);
  const vm = (1 + Math.sqrt(1 - 4 * 0.1 * 0.6)) / 2;
  const analyticalCurrent = 0.6 / vm;
  const actual = solveRadial(network, {B: {mw: 0.6, mvar: 0}});
  assert.equal(actual.converged, true);
  compare(actual.voltage.B, vm, 1e-9, 'closed-form voltage');
  compare(actual.lossMw, 0.1 * analyticalCurrent ** 2, 1e-9, 'I²R loss');
  compare(actual.supplyMw, 0.6 + actual.lossMw, 1e-9, 'active-power balance');
  assert.deepEqual(solveRadial(network, {B: {mw: 0.6, mvar: 0}}, {maxIterations: 1}), {converged: false});
  const isolated = radialNetwork({...input, branches: [{...input.branches[0], open: true}]});
  assert.deepEqual(solveRadial(isolated, {}).voltage, {S: 1});
  assert.throws(() => solveRadial(isolated, {B: {mw: 1, mvar: 0}}), /bus/);
  assert.throws(() => radialNetwork({...input, branches: []}), /Topologi/);
  assert.throws(() => radialNetwork({...input, branches: [...input.branches, {...input.branches[0], id: 'L2'}]}), /induk/);
});

test('Arunika snapshots match independently generated OpenDSS voltages, flows, currents, and losses', () => {
  const input = validation('reference-input');
  const expected = validation('opendss-reference');
  const arunika = byId('sambungan-arunika');
  assert.equal(expected.wrapperVersion, '0.9.4');
  assert.deepEqual(input.branches, arunika.fixture.branches.map(({label, ...branch}) => branch));
  const {tolerances} = input;
  const errors = {voltage: 0, mw: 0, mvar: 0, amps: 0, losses: 0};
  expected.cases.forEach((benchmark, index) => {
    const sample = input.cases[index];
    assert.equal(benchmark.id, sample.id);
    const branches = input.branches.map(branch => sample.reinforced?.id === branch.id ? {...branch, ...sample.reinforced} : branch);
    const loads = Object.fromEntries(Object.entries(sample.loads).map(([id, {mw, pf}]) => [id, {mw, mvar: mw * Math.tan(Math.acos(pf))}]));
    const actual = solveRadial(radialNetwork({...input, branches}), loads, {sourcePu: input.sourcePu});
    assert.equal(actual.converged, true);
    const check = (key, value, target, tolerance, label) => {
      errors[key] = Math.max(errors[key], Math.abs(value - target));
      compare(value, target, tolerance, `${benchmark.id} ${label}`);
    };
    for (const [bus, value] of Object.entries(benchmark.voltage)) check('voltage', actual.voltage[bus], value, tolerances.voltagePu, bus);
    for (const target of benchmark.branches) {
      const line = actual.branches.find(element => element.id === target.id);
      check('mw', line.mw, target.mw, tolerances.powerMW, `${line.id} P`);
      check('mvar', line.mvar, target.mvar, tolerances.reactiveMVAr, `${line.id} Q`);
      check('amps', line.currentA, target.currentA, tolerances.currentA, `${line.id} I`);
      check('losses', line.lossMw, target.lossMw, tolerances.lossMW, `${line.id} loss`);
    }
    check('losses', actual.lossMw, benchmark.lossMw, tolerances.lossMW, 'total loss');
  });
  console.info('OpenDSS maximum absolute deviations:', JSON.stringify(errors));
});

test('Arunika separates feeder constraints from energy not served across the connection and outage alternatives', () => {
  const study = byId('sambungan-arunika');
  const reference = runStudy(study, study.reference);
  const capped = runStudy(study, study.alternatives[0].input);
  const strengthened = runStudy(study, study.alternatives[1].input);
  assert.equal(reference.metrics.feederLoad.asset, 'F1');
  assert.equal(reference.criteria.find(item => item.metric === 'feederLoad').status, 'fail');
  assert.equal(reference.metrics.factoryEns.value, 0);
  assert.equal(capped.metrics.factoryEns.value, 120);
  assert.equal(capped.criteria.find(item => item.metric === 'feederLoad').status, 'pass');
  assert.ok(strengthened.criteria.every(item => item.status === 'pass'));
  const outage = byId('gangguan-arunika');
  const off = runStudy(outage, outage.alternatives[0].input);
  assert.deepEqual([off.metrics.cityEns.value, off.metrics.factoryEns.value, off.metrics.outage.value], [40, 28, 120]);
  for (const row of off.rows.filter(row => !row.asset)) {
    assert.equal((row.cityRequest_MW - row.cityServed_MW) / 4, row.cityENS_MWh);
    assert.equal((row.factoryRequest_MW - row.factoryServed_MW) / 4, row.factoryENS_MWh);
  }
});

test('energy studies retain lab balance references and enforce island power and energy limits', () => {
  const hydro = byId('mikrohidro-debit');
  const hydroBase = runStudy(hydro, hydro.reference);
  const hydroImproved = runStudy(hydro, hydro.alternatives[0].input);
  compare(hydroBase.metrics.ens.value, 1.3735, 1e-10, 'fixed gate energy');
  assert.equal(hydroBase.metrics.riverMinutes.value, 300);
  assert.equal(hydroImproved.metrics.minimumRiver.value, 20);
  assert.equal(hydroImproved.metrics.ens.value, 0);
  const wind = byId('angin-pompa');
  const pump = runStudy(wind, wind.alternatives[0].input);
  assert.equal(pump.metrics.volume.value, 600);
  assert.equal(pump.metrics.downtime.value, 0);
  const solar = byId('surya-baterai');
  assert.ok(runStudy(solar, solar.reference).metrics.ens.value > 0);
  assert.equal(runStudy(solar, solar.alternatives[0].input).metrics.ens.value, 0);
  const island = byId('padam-mikrogrid');
  assert.equal(runStudy(island, island.reference).metrics.ens.value, 6);
  const supplied = runStudy(island, island.alternatives[0].input);
  assert.equal(supplied.metrics.ens.value, 0);
  assert.equal(supplied.metrics.fullMinutes.value, 240);
  assert.equal(supplied.metrics.imported.value, 0);
  for (const row of supplied.rows.filter(row => row.state === 'padam')) {
    assert.equal(row.gridImport_kW, 0);
    assert.ok(row.batteryDischarge_kW <= 4 && row.battery_kWh >= 1 - 1e-9);
    compare((row.criticalLoad_kW - row.served_kW) / 4, row.ens_kWh, 1e-9, 'served energy balance');
  }
});
