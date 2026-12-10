export const STEP_MINUTES = 5;
export const START_MINUTE = 6 * 60;
export const DAY_MINUTES = 24 * 60;
export const MISSION_STEPS = DAY_MINUTES / STEP_MINUTES;
export const MISSION_REAL_SECONDS = 240;
export const NIGHT_PUMP_START = 14 * 60;
export const NIGHT_PUMP_END = 16 * 60;

export const equipment = Object.freeze({
  turbine: Object.freeze({ ratedW: 300, cutIn: 3, ratedSpeed: 10, cutOut: 15, restartSpeed: 12, restartMinutes: 10 }),
  controller: Object.freeze({ efficiency: 0.96, busV: 24 }),
  battery: Object.freeze({ capacityWh: 400, initialPercent: 55, cutoffPercent: 10, efficiency: 0.94, maxBusW: 150 }),
  inverter: Object.freeze({ ratedW: 200, efficiency: 0.92, idleW: 7, acV: 230 }),
  lamp: Object.freeze({ demandW: 15 }),
  pump: Object.freeze({ demandW: 100, litersPerMinute: 5 }),
  tank: Object.freeze({ targetLiters: 600 }),
});

const stepHours = STEP_MINUTES / 60;
const epsilon = 1e-8;
export const windPeriods = [
  { end: 4 * 60, speed: 2 },
  { end: 8 * 60, speed: 8.2 },
  { end: 9 * 60, speed: 15 },
  { end: 12 * 60, speed: 5 },
];

export function windAt(elapsedMinutes, profile = windPeriods) {
  return profile.find(period => elapsedMinutes < period.end)?.speed ?? 2;
}

export function generatorPotential(speed, turbine = equipment.turbine) {
  if (speed <= turbine.cutIn || speed >= turbine.cutOut) return 0;
  const fraction = (speed ** 3 - turbine.cutIn ** 3) / (turbine.ratedSpeed ** 3 - turbine.cutIn ** 3);
  return turbine.ratedW * Math.min(fraction, 1);
}

export function createMission(configuration = equipment) {
  const {battery} = configuration;
  return {
    tick: 0,
    pumpMode: 'off',
    batteryWh: battery.capacityWh * battery.initialPercent / 100,
    liters: 0,
    protected: false,
    safeMinutes: 0,
    firstOutageMinute: null,
    outageMinutes: 0,
    totals: { generatorWh: 0, busWh: 0, lampWh: 0, pumpWh: 0, lossWh: 0, curtailedWh: 0 },
    last: null,
  };
}

export function setPump(state, on, configuration = equipment) {
  if (state.tick >= MISSION_STEPS || state.liters >= configuration.tank.targetLiters) return state;
  return { ...state, pumpMode: on ? 'on' : 'off' };
}

export function measureMission(state, configuration = equipment, profile = windPeriods) {
  if (state.tick >= MISSION_STEPS) return state.last;
  const {turbine, controller, battery, inverter, lamp, pump, tank} = configuration;
  const floorWh = battery.capacityWh * battery.cutoffPercent / 100;
  const lampDC = lamp.demandW / inverter.efficiency + inverter.idleW;
  const pumpAndLampDC = (lamp.demandW + pump.demandW) / inverter.efficiency + inverter.idleW;
  const elapsedMinutes = state.tick * STEP_MINUTES;
  const speed = windAt(elapsedMinutes, profile);
  const canRestart = speed <= turbine.restartSpeed && state.safeMinutes >= turbine.restartMinutes;
  const protectedRotor = speed >= turbine.cutOut || (state.protected && !canRestart);
  const safeMinutes = protectedRotor && speed <= turbine.restartSpeed ? state.safeMinutes + STEP_MINUTES : 0;
  const generatorW = protectedRotor ? 0 : generatorPotential(speed, turbine);
  const availableBusW = generatorW * controller.efficiency;
  const lampDeficitW = Math.max(0, lampDC - availableBusW);
  const combinedDeficitW = Math.max(0, pumpAndLampDC - availableBusW);
  const extraDeficitW = combinedDeficitW - lampDeficitW;
  const usableBusWh = Math.max(0, state.batteryWh - floorWh) * battery.efficiency;
  const lampHours = lampDeficitW > battery.maxBusW ? 0
    : lampDeficitW > 0 ? Math.min(stepHours, usableBusWh / lampDeficitW) : stepHours;
  // Reserve enough energy for the lamp across the whole step before serving the pump.
  const spareBusWh = Math.max(0, usableBusWh - lampDeficitW * stepHours);
  const pumpHoursWanted = Math.min(stepHours, (tank.targetLiters - state.liters) / (pump.litersPerMinute * 60));
  const pumpHoursPossible = lampHours < stepHours - epsilon || combinedDeficitW > battery.maxBusW
    || lamp.demandW + pump.demandW > inverter.ratedW ? 0
    : extraDeficitW > 0 ? Math.min(pumpHoursWanted, spareBusWh / extraDeficitW) : pumpHoursWanted;
  const pumpHours = state.pumpMode === 'on' && pumpHoursPossible > epsilon ? pumpHoursPossible : 0;
  const pumpHeld = state.pumpMode === 'on' && pumpHours < pumpHoursWanted - epsilon;
  const liters = Math.min(tank.targetLiters, state.liters + pumpHours * 60 * pump.litersPerMinute);

  let batteryWh = state.batteryWh;
  let dcLoadWh = 0;
  let busWh = 0;
  let batteryBusWh = 0;
  for (const [hours, dcDemand] of [[pumpHours, pumpAndLampDC], [lampHours - pumpHours, lampDC], [stepHours - lampHours, 0]]) {
    const directWh = Math.min(availableBusW, dcDemand) * hours;
    const demandWh = dcDemand * hours;
    const dischargeWh = demandWh - directWh;
    const chargeWh = Math.min(
      Math.max(0, (availableBusW - dcDemand) * hours),
      battery.maxBusW * hours,
      Math.max(0, battery.capacityWh - batteryWh) / battery.efficiency,
    );
    batteryWh += chargeWh * battery.efficiency - dischargeWh / battery.efficiency;
    dcLoadWh += demandWh;
    busWh += directWh + chargeWh;
    batteryBusWh += chargeWh - dischargeWh;
  }
  batteryWh = Math.min(battery.capacityWh, Math.max(floorWh, batteryWh));
  const generatorWh = busWh / controller.efficiency;
  const lampWh = lamp.demandW * lampHours;
  const pumpWh = pump.demandW * pumpHours;
  const lossWh = (generatorWh - busWh) + (batteryBusWh + state.batteryWh - batteryWh)
    + (dcLoadWh - lampWh - pumpWh);
  const outageMinutes = lampHours < stepHours - epsilon ? (stepHours - lampHours) * 60 : 0;

  return {
    speed, protected: protectedRotor, safeMinutes, generatorW, busW: busWh / stepHours,
    batteryW: batteryBusWh / stepHours, batteryWh, liters, pumpHeld,
    windCanRunPump: availableBusW >= pumpAndLampDC,
    canStartPump: pumpHoursPossible > epsilon,
    pumpUsesBattery: pumpHours > 0 && combinedDeficitW > 0,
    lampOn: lampHours > epsilon, pumpOn: pumpHours > 0, outageMinutes,
    firstOutageMinute: outageMinutes ? elapsedMinutes + lampHours * 60 : null,
    energy: {
      generatorWh, busWh, lampWh, pumpWh, lossWh,
      curtailedWh: Math.max(0, generatorW * stepHours - generatorWh),
    },
  };
}

export function advanceMission(state, configuration = equipment, profile = windPeriods) {
  if (state.tick >= MISSION_STEPS) return state;
  const interval = measureMission(state, configuration, profile);
  const totals = Object.fromEntries(Object.entries(state.totals).map(([key, value]) => [key, value + interval.energy[key]]));
  return {
    ...state,
    tick: state.tick + 1,
    pumpMode: interval.liters >= configuration.tank.targetLiters ? 'off' : interval.pumpHeld ? 'held' : state.pumpMode,
    batteryWh: interval.batteryWh,
    liters: interval.liters,
    protected: interval.protected,
    safeMinutes: interval.safeMinutes,
    firstOutageMinute: state.firstOutageMinute ?? interval.firstOutageMinute,
    outageMinutes: state.outageMinutes + interval.outageMinutes,
    totals,
    last: interval,
  };
}

export function runBaseline() {
  let state = createMission();
  while (state.tick < MISSION_STEPS) {
    const elapsedMinutes = state.tick * STEP_MINUTES;
    if (elapsedMinutes === NIGHT_PUMP_START) state = setPump(state, true);
    if (elapsedMinutes === NIGHT_PUMP_END) state = setPump(state, false);
    state = advanceMission(state);
  }
  return state;
}

export function batteryPercent(wh) {
  return wh / equipment.battery.capacityWh * 100;
}
