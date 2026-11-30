import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceMission, createMission, evaluateGate, GATES, MISSION_MINUTES, PHASES, phaseAt, runBaseline, STEP_MINUTES,
} from '../micro-hydro-lab/model.mjs';

test('Micro Hydro Lab conserves flow, caps the intake and accepts exact targets', () => {
  for (const phase of PHASES) {
    for (const gate of Object.keys(GATES)) {
      const interval = evaluateGate(phase, gate);
      assert.equal(interval.turbineLps + interval.riverLps, phase.inflowLps);
      assert.ok(interval.turbineLps <= 35);
    }
  }
  const dry = evaluateGate({ inflowLps: 10, demandW: 0 }, 'high');
  assert.equal(dry.turbineLps, 10);
  assert.equal(dry.riverLps, 0);

  const exactFlow = evaluateGate({ inflowLps: 43, demandW: 0 }, 'medium');
  const exactPower = evaluateGate({ inflowLps: 43, demandW: exactFlow.powerW }, 'medium');
  assert.equal(exactFlow.riverLps, 18);
  assert.equal(exactPower.riverBelowTarget, false);
  assert.equal(exactPower.powerShortfallW, 0);
  const below = evaluateGate({ inflowLps: 42.999, demandW: exactFlow.powerW + 0.001 }, 'medium');
  assert.equal(below.riverBelowTarget, true);
  assert.ok(below.powerShortfallW > 0);
});

test('Micro Hydro Lab judges the interval before switching phase', () => {
  const boundary = PHASES[1].start;
  const before = advanceMission({ ...createMission(), minute: boundary - STEP_MINUTES }, 'medium');
  assert.equal(before.minute, boundary);
  assert.equal(before.last.riverLps, 20);
  assert.equal(before.riverMinutes, 0);
  assert.equal(evaluateGate(phaseAt(before.minute), 'medium').riverLps, 11);
  assert.equal(advanceMission(before, 'medium').riverMinutes, STEP_MINUTES);
  assert.equal(advanceMission(before, 'low').riverMinutes, 0);
});

test('Micro Hydro Lab can meet both targets by adapting at the three checkpoints', () => {
  const gates = ['medium', 'low', 'high', 'medium'];
  const riverFlows = [20, 21, 25, 22];
  let mission = createMission();
  while (mission.minute < MISSION_MINUTES) {
    const phaseIndex = PHASES.indexOf(phaseAt(mission.minute));
    mission = advanceMission(mission, gates[phaseIndex]);
    assert.equal(mission.last.riverLps, riverFlows[phaseIndex]);
  }
  assert.equal(mission.riverMinutes, 0);
  assert.equal(mission.powerMinutes, 0);
  assert.equal(mission.minRiverLps, 20);
  assert.equal(mission.unmetWh, 0);
  assert.equal(advanceMission(mission, 'high'), mission);
});

test('Micro Hydro Lab fixed Sedang tracks river and power violations separately', () => {
  const baseline = runBaseline();
  assert.equal(baseline.minute, MISSION_MINUTES);
  assert.equal(baseline.riverMinutes, 300);
  assert.equal(baseline.powerMinutes, 300);
  assert.equal(baseline.minRiverLps, 11);
  assert.ok(Math.abs(baseline.unmetWh - 1373.5) < 1e-8);
  const interval = evaluateGate(PHASES[2], 'medium');
  assert.ok(Math.abs(interval.powerShortfallW - 274.7) < 1e-8);
  assert.equal(interval.riverBelowTarget, false);
});
