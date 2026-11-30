import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DAY_MINUTES, MISSION_STEPS, STEP_MINUTES, advanceMission, createMission,
  generatorPotential, measureMission, runBaseline, setPump,
} from '../wind-lab/model.mjs';

const near = (actual, expected, tolerance = 1e-8) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `Expected ${actual} within ${tolerance} of ${expected}`,
);

test('Wind Lab power curve and protection stop and recover at the calibrated thresholds', () => {
  assert.equal(generatorPotential(3), 0);
  assert.equal(generatorPotential(10), 300);
  assert.equal(generatorPotential(14.5), 300);
  assert.equal(generatorPotential(15), 0);
  near(generatorPotential(8.2), 161.7, 0.1);

  let state = createMission();
  while (state.tick * STEP_MINUTES < 480) state = advanceMission(state);
  assert.equal(measureMission(state).protected, true);
  assert.equal(measureMission(state).generatorW, 0);
  while (state.tick * STEP_MINUTES < 545) state = advanceMission(state);
  assert.equal(measureMission(state).generatorW, 0);
  state = advanceMission(state);
  assert.equal(state.tick * STEP_MINUTES, 550);
  assert.equal(measureMission(state).protected, false);
  assert.ok(measureMission(state).generatorW > 30);
});

test('the three 24-hour schedules match the analytic calibration and conserve energy', () => {
  function play(daytime) {
    let state = createMission();
    while (state.tick < MISSION_STEPS) {
      if (daytime && state.tick * STEP_MINUTES === 300) state = setPump(state, true);
      const next = advanceMission(state);
      const { energy } = next.last;
      near(state.batteryWh + energy.generatorWh, next.batteryWh + energy.lampWh + energy.pumpWh + energy.lossWh);
      near(next.liters - state.liters, energy.pumpWh / 100 * 60 * 5);
      assert.ok(next.batteryWh >= 40 && next.batteryWh <= 400);
      assert.ok(energy.lossWh >= -1e-8 && energy.curtailedWh >= 0);
      state = next;
    }
    assert.equal(state.tick * STEP_MINUTES, DAY_MINUTES);
    assert.equal(advanceMission(state), state);
    return state;
  }

  const day = play(true);
  const noPump = play(false);
  const night = runBaseline();
  assert.deepEqual(night, runBaseline());
  assert.equal(day.liters, 600);
  assert.equal(day.outageMinutes, 0);
  assert.equal(day.pumpMode, 'off');
  near(day.batteryWh, 88.8, 0.05);
  assert.equal(noPump.liters, 0);
  assert.equal(noPump.outageMinutes, 0);
  near(noPump.batteryWh, day.batteryWh);
  assert.equal(night.liters, 600);
  near(night.firstOutageMinute, 998.31, 0.05);
  near(night.outageMinutes, 441.69, 0.05);
  near(night.batteryWh, 40);
});

test('requesting the pump preserves lamp energy within the same interval and never creates water while paused', () => {
  const initial = { ...createMission(), batteryWh: 43 };
  const queued = setPump(initial, true);
  assert.equal(queued.tick, initial.tick);
  assert.equal(queued.batteryWh, initial.batteryWh);
  assert.equal(queued.liters, 0);
  const interval = advanceMission(queued);
  assert.equal(interval.outageMinutes, 0);
  assert.equal(interval.pumpMode, 'held');
  assert.ok(interval.liters > 0 && interval.liters < 25);
  near(interval.batteryWh, 40);
  const next = advanceMission(interval);
  assert.equal(next.liters, interval.liters);
  assert.equal(next.outageMinutes, STEP_MINUTES);
});
