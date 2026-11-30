import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MISSION_STEPS, STEP_MINUTES, DAY_MINUTES, WARNING_LEAD_MINUTES, MISSION_REAL_SECONDS,
  advanceMission, createMission, equipment, forecastOutage, runBaseline, measureMission,
} from '../solar-lab/model.mjs';

test('the fixed 24-hour mission accounts for stored energy, served loads, and losses in each step', () => {
  let state = createMission();
  for (let tick = 0; tick < MISSION_STEPS; tick += 1) {
    const before = state.batteryWh;
    const interval = measureMission(state);
    state = advanceMission(state);
    const { solarWh, inverterAcWh, lossWh, unusedSolarWh, fridgeWh, tvWh } = interval.energy;
    assert.ok(Math.abs(solarWh + before - inverterAcWh - lossWh - state.batteryWh) < 1e-6);
    assert.ok(Math.abs(solarWh + unusedSolarWh - interval.pvPotentialW * STEP_MINUTES / 60) < 1e-6);
    assert.ok(Math.abs(inverterAcWh - fridgeWh - tvWh) < 1e-6);
    assert.ok(state.batteryWh >= equipment.battery.capacityWh * equipment.battery.cutoffPercent / 100);
    assert.ok(state.batteryWh <= equipment.battery.capacityWh);
    assert.ok(lossWh >= -1e-8);
  }
  assert.equal(state.tick * STEP_MINUTES, DAY_MINUTES);
  assert.equal(advanceMission(state), state);
  assert.deepEqual(state, runBaseline());
});

test('the TV-on estimate matches recorded outage, and responding after the warning can save the fridge', () => {
  const baseline = runBaseline();
  let state = createMission();
  assert.ok(baseline.outageMinutes > 0);
  assert.equal(forecastOutage(state), baseline.firstOutageMinute);
  const actionMinute = baseline.firstOutageMinute - WARNING_LEAD_MINUTES / 2;

  while (state.tick < MISSION_STEPS) {
    if (state.tvOn && state.tick * STEP_MINUTES >= actionMinute) {
      const remaining = forecastOutage(state) - state.tick * STEP_MINUTES;
      assert.ok(remaining * MISSION_REAL_SECONDS / DAY_MINUTES > 15);
      state = { ...state, tvOn: false };
      assert.equal(forecastOutage(state), null);
    }
    state = advanceMission(state);
  }

  assert.equal(state.tvOn, false);
  assert.equal(state.firstOutageMinute, null);
  assert.equal(state.outageMinutes, 0);
  assert.ok(state.batteryWh > baseline.batteryWh);
  assert.deepEqual(createMission(), createMission());
});

test('TV control changes measured demand immediately without advancing time or stored energy', () => {
  const initial = createMission();
  const original = measureMission(initial);
  const changed = { ...initial, tvOn: false };
  const updated = measureMission(changed);
  assert.equal(changed.tick, initial.tick);
  assert.equal(changed.batteryWh, initial.batteryWh);
  assert.equal(original.demandW - updated.demandW, equipment.tv.demandW);
  assert.ok(updated.batteryW > original.batteryW);
});
