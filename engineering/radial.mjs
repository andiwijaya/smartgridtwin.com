// Positive-sequence balanced network. All impedances are referred to baseKV.
const zero = {re: 0, im: 0};
const plus = (a, b) => ({re: a.re + b.re, im: a.im + b.im});
const minus = (a, b) => ({re: a.re - b.re, im: a.im - b.im});
const multiply = (a, b) => ({re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re});
const magnitude = a => Math.hypot(a.re, a.im);
const conjugate = a => ({re: a.re, im: -a.im});
const normSquared = a => a.re ** 2 + a.im ** 2;

export function radialNetwork({source, buses, branches, baseKV, baseMVA}) {
  const nodes = new Set(buses);
  if (!nodes.has(source) || nodes.size !== buses.length || ![baseKV, baseMVA].every(value => Number.isFinite(value) && value > 0)) {
    throw new RangeError('Basis atau daftar bus tidak sah.');
  }
  const impedanceBase = baseKV ** 2 / baseMVA;
  const children = new Map(buses.map(id => [id, []]));
  const parent = new Map();
  const ids = new Set(buses);
  for (const line of branches) {
    const {id, from, to, rOhm, xOhm, ratingMVA} = line;
    if (ids.has(id) || !nodes.has(from) || !nodes.has(to) || from === to || to === source || parent.has(to)
        || ![rOhm, xOhm, ratingMVA].every(Number.isFinite) || rOhm < 0 || xOhm < 0 || ratingMVA <= 0) {
      throw new RangeError('Jaringan memerlukan aset unik, satu induk per bus, dan rating valid.');
    }
    const z = {re: rOhm / impedanceBase, im: xOhm / impedanceBase};
    ids.add(id);
    const branch = {...line, z};
    parent.set(to, branch);
    children.get(from).push(branch);
  }

  const order = [source];
  for (const bus of order) for (const branch of children.get(bus)) order.push(branch.to);
  if (order.length !== buses.length) throw new RangeError('Topologi dasar harus berupa satu pohon dengan sumber tunggal.');
  const reachable = new Set([source]);
  for (const bus of order) if (reachable.has(bus)) {
    for (const branch of children.get(bus)) if (branch.open !== true) reachable.add(branch.to);
  }
  return {source, baseMVA, baseKV, order: order.filter(bus => reachable.has(bus)), reachable, parent, children};
}

export function solveRadial(network, demand, {sourcePu = 1, tolerance = 1e-10, maxIterations = 80} = {}) {
  const {source, baseMVA, baseKV, order, reachable, parent, children} = network;
  if (!(sourcePu > 0 && sourcePu <= 2 && Number.isFinite(tolerance) && tolerance > 0 && Number.isSafeInteger(maxIterations) && maxIterations >= 1)) {
    throw new RangeError('Parameter solver tidak sah.');
  }
  const powers = new Map();
  for (const [id, {mw, mvar}] of Object.entries(demand)) {
    if (!reachable.has(id) || !Number.isFinite(mw) || !Number.isFinite(mvar)) throw new RangeError('P/Q harus merujuk bus yang tersambung.');
    powers.set(id, {re: mw / baseMVA, im: mvar / baseMVA});
  }
  const slack = {re: sourcePu, im: 0};
  const volts = new Map(order.map(id => [id, slack]));
  const currents = new Map();
  const reverse = [...order].reverse();

  function backward() {
    for (const node of reverse) {
      const v = volts.get(node);
      const vSquared = normSquared(v);
      if (!Number.isFinite(vSquared) || vSquared < 1e-12) return false;
      // I = conjugate(S / V) = conjugate(S) · V / |V|².
      const local = multiply(conjugate(powers.get(node) ?? zero), v);
      let sum = {re: local.re / vSquared, im: local.im / vSquared};
      for (const branch of children.get(node)) if (reachable.has(branch.to)) sum = plus(sum, currents.get(branch.to));
      currents.set(node, sum);
    }
    return true;
  }

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    if (!backward()) break;
    let residual = 0;
    for (const bus of order.slice(1)) {
      const line = parent.get(bus);
      const next = minus(volts.get(line.from), multiply(line.z, currents.get(bus)));
      residual = Math.max(residual, magnitude(minus(next, volts.get(bus))));
      volts.set(bus, next);
    }
    if (residual > tolerance || !backward()) continue;

    const branches = order.slice(1).map(bus => {
      const line = parent.get(bus);
      const current = currents.get(bus);
      const sending = multiply(volts.get(line.from), conjugate(current));
      const lossMw = line.z.re * normSquared(current) * baseMVA;
      const currentPu = magnitude(current);
      return {id: line.id, from: line.from, to: bus, mw: sending.re * baseMVA, mvar: sending.im * baseMVA,
        currentA: currentPu * baseMVA * 1000 / (Math.sqrt(3) * baseKV), loading: currentPu * baseMVA / line.ratingMVA * 100, lossMw};
    });
    const supply = multiply(slack, conjugate(currents.get(source)));
    return {converged: true, iterations: iteration, residual, supplyMw: supply.re * baseMVA, supplyMvar: supply.im * baseMVA,
      lossMw: branches.reduce((sum, line) => sum + line.lossMw, 0),
      voltage: Object.fromEntries(order.map(bus => [bus, magnitude(volts.get(bus))])), branches};
  }
  return {converged: false};
}
