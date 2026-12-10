export const STEP_MINUTES = 5;
export const DAY_MINUTES = 24 * 60;
export const START_HOUR = 6;
export const MISSION_STEPS = DAY_MINUTES / STEP_MINUTES;
export const MISSION_REAL_SECONDS = 240;
export const WARNING_LEAD_MINUTES = 4 * 60;

export const equipment = Object.freeze({
  solar: Object.freeze({ ratingW: 620, workingV: 37 }),
  controller: Object.freeze({ maxPvV: 60, busV: 25.6, maxOutputA: 20, efficiency: 0.96 }),
  battery: Object.freeze({
    nominalV: 25.6, capacityAh: 90, capacityWh: 2304, initialPercent: 55, cutoffPercent: 10,
    restartPercent: 14, maxChargeW: 512, maxDischargeW: 640, chargeEfficiency: 0.94, dischargeEfficiency: 0.94,
  }),
  inverter: Object.freeze({ ratedW: 500, acV: 230, efficiency: 0.92, idleW: 7 }),
  fridge: Object.freeze({ demandW: 70 }),
  tv: Object.freeze({ demandW: 90 }),
});

const stepHours = STEP_MINUTES / 60;
const epsilon = 1e-8;
export const sunProfile = Object.freeze([
  0.02, 0.10, 0.28, 0.48, 0.63, 0.77, 0.84, 0.80, 0.72, 0.55, 0.34, 0.14,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.02,
]);

export function createMission(configuration = equipment) {
  return {
    tick: 0,
    tvOn: true,
    batteryWh: configuration.battery.capacityWh * configuration.battery.initialPercent / 100,
    inverterReady: true,
    firstOutageMinute: null,
    outageMinutes: 0,
    totals: {
      solarWh: 0, busWh: 0, batteryInWh: 0, batteryOutWh: 0,
      inverterAcWh: 0, fridgeWh: 0, tvWh: 0, lossWh: 0, unusedSolarWh: 0,
    },
    last: null,
  };
}

function sunlightAt(elapsedHours, profile) {
  const hour = Math.min(23, Math.floor(elapsedHours));
  const fraction = elapsedHours - hour;
  return profile[hour] * (1 - fraction) + profile[hour + 1] * fraction;
}

export function measureMission(state, configuration = equipment, profile = sunProfile) {
  if (state.tick >= MISSION_STEPS) return state.last;

  const { solar, controller, battery, inverter, fridge, tv } = configuration;
  const floorWh = battery.capacityWh * battery.cutoffPercent / 100;
  const restartWh = battery.capacityWh * battery.restartPercent / 100;
  const sunlight = sunlightAt((state.tick + 0.5) * stepHours, profile);
  const pvPotentialW = solar.ratingW * sunlight;
  const busAvailableW = Math.min(pvPotentialW * controller.efficiency, controller.busV * controller.maxOutputA);
  const demandW = fridge.demandW + (state.tvOn ? tv.demandW : 0);
  const dcDemandW = demandW / inverter.efficiency + inverter.idleW;
  const deficitW = Math.max(0, dcDemandW - busAvailableW);
  const usableWh = Math.max(0, state.batteryWh - floorWh);
  const canRestart = state.inverterReady || deficitW < epsilon || state.batteryWh >= restartWh;
  const canSupply = canRestart && demandW <= inverter.ratedW && deficitW <= battery.maxDischargeW;
  const runningHours = canSupply
    ? (deficitW < epsilon ? stepHours : Math.min(stepHours, usableWh * battery.dischargeEfficiency / deficitW))
    : 0;
  const batteryOutWh = deficitW * runningHours;
  const removedWh = batteryOutWh / battery.dischargeEfficiency;
  const pvToInverterWh = Math.min(busAvailableW, dcDemandW) * runningHours;
  const chargingHours = deficitW < epsilon ? stepHours : stepHours - runningHours;
  const batteryInWh = Math.min(
    Math.max(0, busAvailableW * stepHours - pvToInverterWh),
    battery.maxChargeW * chargingHours,
    Math.max(0, battery.capacityWh - state.batteryWh + removedWh) / battery.chargeEfficiency,
  );
  const storedWh = batteryInWh * battery.chargeEfficiency;
  const busWh = pvToInverterWh + batteryInWh;
  const solarWh = busWh / controller.efficiency;
  const inverterAcWh = demandW * runningHours;
  const inverterDcWh = dcDemandW * runningHours;
  const lossWh = solarWh - busWh + removedWh - batteryOutWh + batteryInWh - storedWh + inverterDcWh - inverterAcWh;
  const outageMinutes = runningHours >= stepHours - epsilon ? 0 : (stepHours - runningHours) * 60;
  const batteryWh = Math.min(battery.capacityWh, Math.max(floorWh, state.batteryWh - removedWh + storedWh));
  const fridgeOn = runningHours > epsilon;
  const batteryW = (batteryInWh - batteryOutWh) / stepHours;

  return {
    sunlight, pvPotentialW, solarW: solarWh / stepHours, busW: busWh / stepHours, demandW,
    deliveredW: inverterAcWh / stepHours, batteryW, batteryWh, batteryInWh, batteryOutWh,
    fridgeOn, tvOn: state.tvOn && fridgeOn, outageMinutes,
    firstOutageMinute: outageMinutes ? state.tick * STEP_MINUTES + runningHours * 60 : null,
    energy: {
      solarWh, busWh, batteryInWh, batteryOutWh, inverterAcWh,
      fridgeWh: fridge.demandW * runningHours,
      tvWh: state.tvOn ? tv.demandW * runningHours : 0,
      lossWh,
      unusedSolarWh: Math.max(0, pvPotentialW * stepHours - solarWh),
    },
  };
}

export function advanceMission(state, configuration = equipment, profile = sunProfile) {
  if (state.tick >= MISSION_STEPS) return state;
  const interval = measureMission(state, configuration, profile);
  const totals = Object.fromEntries(Object.entries(state.totals).map(([key, value]) => [key, value + interval.energy[key]]));
  return {
    ...state,
    tick: state.tick + 1,
    batteryWh: interval.batteryWh,
    inverterReady: interval.outageMinutes === 0,
    firstOutageMinute: state.firstOutageMinute ?? interval.firstOutageMinute,
    outageMinutes: state.outageMinutes + interval.outageMinutes,
    totals,
    last: interval,
  };
}

export function forecastOutage(state) {
  let forecast = state;
  while (forecast.tick < MISSION_STEPS) {
    const interval = measureMission(forecast);
    if (interval.firstOutageMinute !== null) return interval.firstOutageMinute;
    forecast = {
      ...forecast,
      tick: forecast.tick + 1,
      batteryWh: interval.batteryWh,
      inverterReady: true,
    };
  }
  return null;
}

export function runBaseline() {
  let state = createMission();
  while (state.tick < MISSION_STEPS) state = advanceMission(state);
  return state;
}

export function batteryPercent(batteryWh) {
  return Math.round(batteryWh / equipment.battery.capacityWh * 100);
}
