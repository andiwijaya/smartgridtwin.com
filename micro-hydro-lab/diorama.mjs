import * as THREE from 'three';
import { MISSION_MINUTES, START_MINUTE } from './model.mjs';

export function createDiorama(stage, canvas, onViewChange) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const camera = new THREE.OrthographicCamera();
  camera.position.set(3, 9.7, 15.5);
  camera.lookAt(0, 0.5, 0);
  const sky = new THREE.HemisphereLight(0xe3f7ff, 0xb9ac83, 2.0);
  const sun = new THREE.DirectionalLight(0xffeed2, 2.3);
  sun.position.set(-4, 9, 6);
  scene.add(sky, sun);

  const surface = (color, properties) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...properties });
  const soil = surface(0x5f765c);
  const grass = surface(0x809659);
  const hill = surface(0x66874d);
  const meadow = surface(0xa4aa64);
  const bank = surface(0x9b976a);
  const stone = surface(0x818e82);
  const wetStone = surface(0x6e857a);
  const concrete = surface(0xc6d1b6);
  const cottage = surface(0xdccc98);
  const clay = surface(0xa05232);
  const roof = surface(0x294f50);
  const wood = surface(0x634f36);
  const dark = surface(0x1c373b);
  const pipe = surface(0x2e9184, { metalness: 0.18 });
  const shaft = surface(0x969e8c, { metalness: 0.22 });
  const mainWater = surface(0x2584ac, { roughness: 0.41 });
  const returnWater = surface(0x2f9d9a, { roughness: 0.43 });
  const pane = surface(0xe1af58, { emissive: 0xfac46b, emissiveIntensity: 0.4 });
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const rocks = new THREE.DodecahedronGeometry(1);
  const cones = new THREE.ConeGeometry(1, 1, 6);
  const trunk = new THREE.CylinderGeometry(0.06, 0.095, 1, 6);
  const markerGeo = new THREE.SphereGeometry(1, 7, 5);

  function mesh(geometry, material, x, y, z, width = 1, height = 1, depth = 1) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(x, y, z);
    object.scale.set(width, height, depth);
    scene.add(object);
    return object;
  }

  function box(x, y, z, w, h, d, material) {
    return mesh(cube, material, x, y, z, w, h, d);
  }

  function slab(points, top, depth, material) {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const solid = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    const part = mesh(solid, material, 0, top - depth, 0);
    part.rotation.x = -Math.PI / 2;
  }

  function path(points) {
    return new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  }

  function ribbon(curve, width, material, offsetY = 0) {
    const geometry = new THREE.BufferGeometry();
    const coordinates = [];
    const indices = [];
    for (let step = 0; step <= 40; step += 1) {
      const t = step / 40;
      const point = curve.getPoint(t);
      const tangent = curve.getTangent(t);
      const half = width(t) / 2;
      for (const side of [-1, 1]) {
        coordinates.push(point.x - tangent.z * half * side, point.y + offsetY, point.z + tangent.x * half * side);
      }
      if (step > 0) {
        const start = (step - 1) * 2;
        indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
      }
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    scene.add(new THREE.Mesh(geometry, material));
  }

  function tube(curve, radius, material) {
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 8), material));
  }

  function pipeBand(curve, t, radius, width, material) {
    const p = curve.getPoint(t);
    const band = mesh(new THREE.CylinderGeometry(radius, radius, width, 12), material, ...p);
    band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangent(t));
  }

  const outline = [[-7.3, -2.8], [-6, -4.6], [4.8, -4.3], [7.4, -2.7], [7.65, 2.5], [6.4, 4],
    [-5.75, 4.05], [-7.25, 2.8]];
  slab(outline, -0.24, 0.51, soil);
  slab(outline, 0, 0.24, grass);
  slab([[-7.3, -2.8], [-6, -4.6], [-3.22, -4.45], [-2.24, -2.75], [-2.94, -0.83],
    [-4.46, 0.06], [-6.92, 0.18]], 0.67, 0.68, hill);
  slab([[-7, -2.96], [-5.87, -4.32], [-4.64, -3.9], [-3.95, -2.88], [-4.24, -1.77], [-6.83, -1.44]],
    1.17, 0.52, grass);
  slab([[2.8, -4.35], [4.78, -4.3], [6.85, -2.72], [6.71, -0.77], [4.4, -0.56], [2.84, -1.46]],
    0.19, 0.2, meadow);
  const trail = path([[1.42, 0.205, -1.13], [2.57, 0.205, -1.85], [3.7, 0.205, -1.2], [5.18, 0.205, -1.13], [6.04, 0.205, -1.62]]);
  ribbon(trail, () => 0.38, bank);
  box(0, -0.8, 0, 200, 0.08, 200, surface(0x8bb3a6));

  const headwater = path([[-7.28, 0.71, 0.67], [-6.22, 0.69, 0.7], [-5.42, 0.59, 0.7], [-4.32, 0.43, 0.86]]);
  const river = path([[-4.32, 0.43, 0.86], [-3.24, 0.19, 1.29], [-1.5, 0.12, 1.84],
    [0.2, 0.11, 2.57], [2.5, 0.10, 2.82], [4.35, 0.10, 2.39]]);
  const outflow = path([[4.35, 0.10, 2.39], [5.55, 0.10, 2.33], [7.57, 0.09, 2.21]]);
  const tailrace = path([[1.64, 0.13, -0.95], [2.47, 0.11, -0.26], [3.71, 0.11, 0.74], [4.35, 0.105, 2.39]]);
  ribbon(headwater, t => 1.40 - t * 0.18, mainWater);
  ribbon(river, t => 1.13 + Math.sin(t * 3.14) * 0.45 + t * 0.11, mainWater);
  ribbon(outflow, t => 1.24 + t * 0.4, mainWater);
  ribbon(tailrace, t => 0.63 + t * 0.09, returnWater);

  const intakeX = -4.38;
  box(intakeX, 0.57, 0.43, 0.56, 0.95, 0.23, concrete);
  box(intakeX, 0.56, -0.41, 0.56, 0.95, 0.23, concrete);
  box(intakeX, 1.05, 0.008, 0.69, 0.12, 1.12, concrete);
  box(intakeX, 1.25, 0.008, 0.32, 0.31, 0.1, dark);
  const gate = box(intakeX, 0.49, 0.006, 0.24, 0.46, 0.63, shaft);
  const penstock = path([[-4.28, 0.48, 0], [-3.52, 0.53, -0.7], [-2.63, 0.43, -1.47], [-1.44, 0.27, -1.86], [0.2, 0.31, -1.86]]);
  tube(penstock, 0.21, pipe);
  for (const t of [0.06, 0.28, 0.5, 0.72, 0.94]) pipeBand(penstock, t, 0.235, 0.079, concrete);

  box(1.22, 0.13, -1.85, 2.26, 0.25, 1.69, concrete);
  box(1.21, 0.99, -2.57, 2.23, 1.58, 0.17, cottage);
  box(2.20, 0.99, -1.86, 0.16, 1.58, 1.51, cottage);
  for (const x of [0.22, 2.19]) box(x, 0.99, -1.08, 0.14, 1.55, 0.16, wood);
  box(1.19, 1.78, -2.28, 2.53, 0.12, 1.00, roof).rotation.x = 0.25;
  box(1.19, 1.78, -1.40, 2.53, 0.12, 1.00, roof).rotation.x = -0.25;
  const axis = path([[0.28, 0.55, -1.63], [1.92, 0.55, -1.63]]);
  tube(axis, 0.071, shaft);
  pipeBand(axis, 0.26, 0.40, 0.34, pipe);
  pipeBand(axis, 0.4, 0.34, 0.09, shaft);
  pipeBand(axis, 0.7, 0.40, 0.48, dark);
  pipeBand(axis, 0.85, 0.38, 0.11, shaft);
  box(1.45, 0.3, -1.63, 0.64, 0.27, 0.91, pipe);

  function house(x, z, width, height, turn, roofing) {
    const walls = box(x, 0.22 + height / 2, z, width, height, 0.86, cottage);
    walls.rotation.y = turn;
    const roofGeometry = new THREE.CylinderGeometry(0.67, 0.67, width + 0.15, 3);
    roofGeometry.rotateY(-Math.PI / 6);
    roofGeometry.rotateZ(Math.PI / 2);
    const houseRoof = mesh(roofGeometry, roofing, x, 0.21 + height, z, 1, 0.62, 1);
    houseRoof.rotation.y = turn;
    for (const offset of [-0.23, 0.25]) {
      const window = box(x + offset, 0.44 + height * 0.35, z + 0.442, 0.19, 0.25, 0.04, pane);
      window.rotation.y = turn;
    }
  }
  house(4.01, -2.4, 1.08, 0.78, 0, clay);
  house(5.51, -2.33, 1.19, 0.92, 0, roof);
  house(4.87, -3.53, 0.9, 0.66, 0, clay);
  house(6.14, -1.27, 0.79, 0.68, 0, clay);
  for (const [x, y, z] of [[2.19, 0, -2.2], [3.26, 0.19, -1.96], [4.37, 0.19, -1.69]]) {
    box(x, y + 1.0, z, 0.08, 2.0, 0.08, wood);
    box(x, y + 1.86, z, 0.11, 0.06, 0.41, dark);
  }
  const powerline = path([[1.76, 1.49, -2.2], [2.19, 1.86, -2.2], [2.72, 1.84, -2.09],
    [3.26, 2.05, -1.96], [3.82, 1.87, -1.82], [4.37, 2.05, -1.69], [5.18, 1.14, -1.85]]);
  tube(powerline, 0.032, dark);

  function tree(x, surfaceY, z, size, color) {
    mesh(trunk, wood, x, surfaceY + size * 0.35, z, size, size * 0.7, size);
    for (const y of [0.58, 0.93]) {
      mesh(cones, color, x, surfaceY + y * size, z, size * 0.43 / y, size, size * 0.43 / y).rotation.y = x * 2;
    }
  }
  const forest = [surface(0x326a4b), surface(0x497750), surface(0x538054)];
  const planting = [[-6.28, 1.17, -3.46, 1.25], [-5.45, 1.17, -3.47, 0.78], [-6.54, 1.17, -2.24, 0.91],
    [-5.1, 1.17, -2.43, 1.04], [-4.09, 0.67, -3.54, 0.92], [-3.26, 0.67, -2.63, 0.75], [-2.53, 0, -3.5, 1.18],
    [-1.2, 0, -3.6, 0.94], [-0.26, 0, -3.46, 0.68], [0.4, 0, -3.5, 0.89], [2.71, 0, -3.27, 0.81],
    [3.7, 0.19, -3.48, 0.81], [5.71, 0.19, -3.3, 0.80], [6.59, 0.19, -2.13, 0.95], [-6.25, 0, 2.29, 0.83],
    [-5.56, 0, 2.67, 1.1], [-4.68, 0, 3.2, 0.76], [-3.91, 0, 3.38, 0.81], [5.48, 0, 3.15, 0.66], [6.35, 0, 3.25, 0.88]];
  planting.forEach(([x, y, z, size], index) => tree(x, y, z, size, forest[index % forest.length]));
  for (const [x, y, z, size] of [[-6.8, 0.56, 0.03, 0.43], [-5.61, 0.59, 0.20, 0.27], [-4.77, 0.35, 1.32, 0.27],
    [-3.31, 0.14, 1.83, 0.26], [-2.3, 0.13, 2.24, 0.29], [-1.86, 0.1, 2.31, 0.18], [-0.63, 0.06, 1.6, 0.23],
    [0.6, 0.1, 3.22, 0.26], [2.11, 0.05, 3.59, 0.31], [2.68, 0.1, 0.4, 0.2], [3.48, 0.1, 0.21, 0.21],
    [4.08, 0.1, 1.09, 0.17], [5.9, 0.12, 1.55, 0.34], [6.64, 0.08, 2.94, 0.29]]) {
    mesh(rocks, x < -3 ? stone : wetStone, x, y, z, size, size * 0.65, size * 0.8).rotation.y = x;
  }
  const gauge = box(0.55, 0.32, 2.23, 0.12, 0.5, 0.09, concrete);
  gauge.rotation.z = -0.15;
  for (let mark = 0; mark < 4; mark += 1) box(0.56, 0.22 + mark * 0.076, 2.28, 0.087, 0.019, 0.016, dark);

  const strands = [
    { curve: headwater, kind: 'inflowLps', count: 7, spread: 0.74, lift: 0.025, color: 0xa1e8ff },
    { curve: river, kind: 'riverLps', count: 14, spread: 1.12, lift: 0.025, color: 0xa1e8ff },
    { curve: outflow, kind: 'inflowLps', count: 7, spread: 0.96, lift: 0.025, color: 0xa1e8ff },
    { curve: penstock, kind: 'turbineLps', count: 8, spread: 0, lift: 0.24, color: 0x8ffce6 },
    { curve: tailrace, kind: 'turbineLps', count: 7, spread: 0.38, lift: 0.025, color: 0x8ffce6 },
    { curve: powerline, kind: 'powerW', count: 6, spread: 0, lift: 0, color: 0xffcd6a },
  ];
  for (const strand of strands) {
    const material = new THREE.MeshBasicMaterial({ color: strand.color });
    strand.markers = Array.from({ length: strand.count }, (_, index) => {
      const size = 0.031 + (index % 3) * 0.009;
      return mesh(markerGeo, material, 0, 0, 0, size * 2.3, size * 0.47, size);
    });
    strand.offset = 0;
  }

  const labels = new Map([...stage.querySelectorAll('[data-label]')].map(label => [label.dataset.label, label]));
  const anchors = { intake: [-4.46, 1.55, 0.16], river: [0.54, 0.58, 2.55], plant: [0.99, 2.07, -1.33], village: [5.3, 1.73, -2.34] };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const day = new THREE.Color(0xb6d8cb);
  const night = new THREE.Color(0x354e62);
  const projected = new THREE.Vector3();
  const position = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  let view;
  let mode;
  let visible = true;
  let use3D = true;
  let contextLost = false;
  let frame;
  let previousFrame;

  function draw(now = performance.now()) {
    frame = undefined;
    if (!view || !visible || !use3D || contextLost || document.hidden) return;
    const animated = mode === 'running' && !motion.matches;
    if (animated) frame = requestAnimationFrame(draw);
    const elapsed = previousFrame === undefined ? 0 : now - previousFrame;
    if (animated && previousFrame !== undefined && elapsed < 32) return;
    previousFrame = now;

    for (const strand of strands) {
      const fraction = Math.min(1, view[strand.kind] / (strand.kind === 'powerW' ? 1785 : 60));
      if (animated) strand.offset += Math.min(100, elapsed) * (0.00021 + 0.00058 * fraction);
      const count = Math.ceil(strand.count * fraction);
      strand.markers.forEach((marker, i) => {
        marker.visible = i < count;
        if (!marker.visible) return;
        const t = (strand.offset + i / count) % 1;
        const spread = ((i % 3) - 1) * strand.spread * 0.35;
        strand.curve.getPointAt(t, position);
        strand.curve.getTangentAt(t, tangent);
        marker.position.set(position.x - tangent.z * spread, position.y + strand.lift, position.z + tangent.x * spread);
        marker.rotation.y = -Math.atan2(tangent.z, tangent.x);
      });
    }
    renderer.render(scene, camera);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    previousFrame = undefined;
    draw();
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const aspect = width / height;
    const halfWidth = Math.max(7.75, aspect * 4.35);
    Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfWidth / aspect, bottom: -halfWidth / aspect, near: 0.1, far: 80 });
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.setSize(width, height, false);
    for (const [id, xyz] of Object.entries(anchors)) {
      projected.set(...xyz).project(camera);
      labels.get(id).style.left = `${(projected.x + 1) * 50}%`;
      labels.get(id).style.top = `${(1 - projected.y) * 50}%`;
    }
    refresh();
  }

  function applyView() {
    const showCanvas = use3D && !contextLost;
    stage.dataset.renderer = showCanvas ? '3d' : 'fallback';
    onViewChange(showCanvas, !contextLost);
    if (showCanvas) resize();
    else refresh();
  }

  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(stage);
  motion.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    applyView();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    applyView();
  });
  applyView();

  return {
    toggleView() {
      use3D = !use3D;
      applyView();
    },
    update(measurement, nextMode, minute) {
      const changedMode = nextMode !== mode;
      view = measurement;
      mode = nextMode;
      const hour = (START_MINUTE + minute) % MISSION_MINUTES / 60;
      const daylight = 0.23 + 0.77 * Math.max(0, Math.sin((hour - 4.3) * Math.PI / 15.4));
      scene.background.copy(night).lerp(day, daylight);
      sky.intensity = 0.86 + daylight * 0.95;
      sun.intensity = 0.28 + daylight * 1.86;
      gate.position.y = 0.42 + view.turbineLps * 0.005;
      const supplied = Math.min(1, view.powerW / view.demandW);
      pane.emissiveIntensity = supplied * (1.8 - daylight * 1.45);
      if (frame === undefined || changedMode) refresh();
    },
  };
}
