export const TARGET_RIVER_LPS = 18;
export const START_MINUTE = 6 * 60;
export const STEP_MINUTES = 5;
export const MISSION_MINUTES = 24 * 60;
export const MISSION_REAL_SECONDS = 240;

export const PLANT = { headM: 8, efficiency: 0.65, maxFlowLps: 35 };
export const GATES = {
  low: { label: 'Rendah', flowLps: 15 },
  medium: { label: 'Sedang', flowLps: 25 },
  high: { label: 'Tinggi', flowLps: 35 },
};
export const PHASES = [
  { start: 0, label: 'Pagi', inflowLps: 45, demandW: 1100 },
  { start: 240, label: 'Debit melemah', inflowLps: 36, demandW: 700 },
  { start: 540, label: 'Beban meningkat', inflowLps: 60, demandW: 1550 },
  { start: 840, label: 'Malam', inflowLps: 47, demandW: 1100 },
];

export function phaseAt(minute) {
  return PHASES.findLast(phase => minute >= phase.start);
}

export function evaluateGate({ inflowLps, demandW }, gate, plant = PLANT) {
  const turbineLps = Math.min(inflowLps, GATES[gate].flowLps, plant.maxFlowLps);
  const riverLps = inflowLps - turbineLps;
  const powerW = 9.81 * plant.headM * plant.efficiency * turbineLps;
  return {
    inflowLps, demandW, turbineLps, riverLps, powerW,
    riverBelowTarget: riverLps < TARGET_RIVER_LPS,
    powerShortfallW: Math.max(0, demandW - powerW),
  };
}

export function createMission() {
  return {
    minute: 0, riverMinutes: 0, powerMinutes: 0, unmetWh: 0,
    minRiverLps: Infinity, last: null,
  };
}

export function advanceMission(mission, gate) {
  if (mission.minute >= MISSION_MINUTES) return mission;
  const interval = evaluateGate(phaseAt(mission.minute), gate);
  return {
    minute: mission.minute + STEP_MINUTES,
    riverMinutes: mission.riverMinutes + (interval.riverBelowTarget ? STEP_MINUTES : 0),
    powerMinutes: mission.powerMinutes + (interval.powerShortfallW > 0 ? STEP_MINUTES : 0),
    unmetWh: mission.unmetWh + interval.powerShortfallW * STEP_MINUTES / 60,
    minRiverLps: Math.min(mission.minRiverLps, interval.riverLps),
    last: interval,
  };
}

export function runBaseline() {
  let mission = createMission();
  while (mission.minute < MISSION_MINUTES) mission = advanceMission(mission, 'medium');
  return mission;
}
