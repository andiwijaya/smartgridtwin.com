import * as THREE from 'three';
import { equipment, START_MINUTE, STEP_MINUTES } from './model.mjs';

export function createDiorama(stage, canvas, onSelect, onViewChange) {
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x4688a7);
  const camera = new THREE.OrthographicCamera();
  camera.position.set(6.2, 8.19, 14);
  camera.lookAt(0, 1.62, 0);
  const sky = new THREE.HemisphereLight(0xe4f6ff, 0xb6a483, 1.8);
  const sun = new THREE.DirectionalLight(0xffead0, 1.8);
  sun.position.set(-4, 9, 2);
  const root = new THREE.Group();
  scene.add(root, sky, sun);

  const material = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: 0.76, ...options });
  const steel = material(0x788f97);
  const dark = material(0x233f4e);
  const pale = material(0xe4ebe5);
  const blade = material(0xe4f0eb, { side: THREE.DoubleSide, roughness: 0.45 });
  const sand = material(0xc4aa7e);
  const grass = material(0x79916e);
  const trim = material(0x9c725a);
  const roof = material(0x34546a);
  const water = material(0x237b9c, { roughness: 0.57 });
  const tankWater = material(0x39b3ce);
  const lampGlow = material(0xb49a6b, { emissive: 0xffc466, emissiveIntensity: 0 });
  const glass = material(0x407883, { emissive: 0xffb65b, emissiveIntensity: 0 });
  const wireSurface = material(0x53665e);
  const dcDot = new THREE.MeshBasicMaterial({ color: 0xf4d278 });
  const waterDot = new THREE.MeshBasicMaterial({ color: 0x84f0ff });
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  const dotsGeometry = new THREE.SphereGeometry(0.041, 7, 5);
  const components = new Map();
  const labels = new Map(Array.from(stage.querySelectorAll('[data-label]'), label => [label.dataset.label, label]));
  const selectable = [];

  function box(parent, x, y, z, width, height, depth, surface) {
    const mesh = new THREE.Mesh(boxGeometry, surface);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  }

  function cylinder(parent, x, y, z, top, bottom, height, surface, sides = 18) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, sides), surface);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function component(id, x, y, z, labelY) {
    const group = new THREE.Group();
    group.name = id;
    group.position.set(x, y, z);
    root.add(group);
    components.set(id, { group, labelY });
    selectable.push(group);
    return group;
  }

  function land(points, y, depth, surface) {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), surface);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    root.add(mesh);
  }

  box(root, 0, -0.36, 0, 90, 0.08, 90, water);
  land([[-5, -1.3], [-3.9, -2.55], [-1.4, -2.95], [2.55, -2.7], [4.4, -1.75],
    [4.65, 1.85], [3.55, 2.85], [-2.95, 2.95], [-4.65, 1.7]], -0.39, 0.43, sand);
  land([[-4, -1.15], [-3.35, -2.1], [-0.9, -2.55], [2.4, -2.25], [3.9, -1.5],
    [4.18, 1.72], [3.15, 2.37], [-2.78, 2.54], [-3.82, 1.38]], 0.04, 0.12, grass);
  box(root, 0.9, 0.17, 1.23, 6, 0.03, 0.72, sand);
  box(root, -2.54, 0.17, 0.63, 0.48, 0.035, 1.56, sand);
  const wave = material(0x75b9cf);
  for (const [x, z, width] of [[-4.55, 2.9, 1.35], [-4.05, 3.3, 1.22], [-2.9, 3.55, 1.9], [-0.7, 3.77, 1.5],
    [3.9, 3.28, 1.2], [5.03, 1.65, 1.36], [4.98, 2.22, 0.82], [-5.35, 1.22, 0.7], [-4.75, -2.75, 1.07]]) {
    box(root, x, -0.31, z, width, 0.012, 0.028, wave).rotation.y = 0.13;
  }
  const rock = new THREE.DodecahedronGeometry(1, 0);
  for (const [x, z, size] of [[-4.3, 1.9, 0.24], [-4.04, 2.08, 0.16], [-3.85, -2.17, 0.27],
    [3.75, 2.24, 0.22], [3.88, 2.48, 0.16], [4.18, -1.63, 0.24], [-3.58, 2.31, 0.19]]) {
    const mesh = new THREE.Mesh(rock, steel);
    mesh.scale.set(size, size * 0.59, size * 0.67);
    mesh.position.set(x, 0.09, z);
    mesh.rotation.y = x;
    root.add(mesh);
  }

  const turbine = component('turbine', -2.55, 0.16, -0.66, 4.52);
  cylinder(turbine, 0, 0.14, 0, 0.44, 0.52, 0.27, pale);
  cylinder(turbine, 0, 1.14, 0, 0.105, 0.17, 2, pale);
  cylinder(turbine, 0, 2.11, 0, 0.23, 0.26, 0.28, dark);
  const rotor = new THREE.Group();
  rotor.position.y = 2.11;
  turbine.add(rotor);
  cylinder(rotor, 0, 1.02, 0, 0.064, 0.085, 2.24, dark);
  const bladeGeometry = new THREE.BufferGeometry();
  const coordinates = [];
  const indices = [];
  function bladePoint(progress, side) {
    const angle = (progress - 0.5) * 1.15;
    const taper = 0.33 + 0.67 * Math.sin(Math.PI * progress) ** 0.65;
    const chord = side * 0.33 * taper;
    const radius = 0.77 + 0.14 * Math.sin(Math.PI * progress);
    return new THREE.Vector3(radius * Math.cos(angle) - chord * Math.sin(angle),
      0.13 + progress * 2.18, radius * Math.sin(angle) + chord * Math.cos(angle));
  }
  for (let row = 0; row <= 12; row += 1) {
    for (const side of [-1, 1]) coordinates.push(...bladePoint(row / 12, side));
    if (row > 0) {
      const top = row * 2;
      indices.push(top - 2, top - 1, top, top, top - 1, top + 1);
    }
  }
  bladeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3));
  bladeGeometry.setIndex(indices);
  bladeGeometry.computeVertexNormals();
  for (let copy = 0; copy < 3; copy += 1) {
    const assembly = new THREE.Group();
    assembly.rotation.y = copy * Math.PI * 2 / 3;
    rotor.add(assembly);
    assembly.add(new THREE.Mesh(bladeGeometry, blade));
    for (const progress of [0.17, 0.8]) {
      const end = bladePoint(progress, 0);
      const support = box(assembly, end.x / 2, end.y, end.z / 2, Math.hypot(end.x, end.z), 0.052, 0.065, dark);
      support.rotation.y = -Math.atan2(end.z, end.x);
    }
  }

  box(root, 1.42, 0.22, -0.78, 3.45, 0.15, 2.37, sand);
  box(root, 1.42, 1.31, -0.78, 3.05, 2.12, 1.99, pale);
  for (const y of [0.46, 0.72, 0.98, 1.24, 1.5, 1.76, 2.02]) {
    box(root, 1.42, y, 0.226, 3.08, 0.025, 0.039, sand);
    box(root, 2.96, y, -0.78, 0.028, 0.024, 2.03, sand);
  }
  box(root, 1.42, 2.54, -1.34, 3.50, 0.11, 1.26, roof).rotation.x = 0.28;
  box(root, 1.42, 2.54, -0.22, 3.50, 0.11, 1.26, roof).rotation.x = -0.28;
  box(root, 1.42, 2.43, -0.78, 3.02, 0.44, 1.91, roof);
  box(root, 0.66, 1.14, 0.258, 0.73, 1.69, 0.07, trim);
  box(root, 0.87, 1.09, 0.309, 0.065, 0.075, 0.046, pale);
  box(root, 1.99, 1.55, 0.259, 1.18, 0.86, 0.09, dark);
  box(root, 1.99, 1.55, 0.317, 1.05, 0.72, 0.035, glass);
  box(root, 1.99, 1.55, 0.34, 0.052, 0.72, 0.021, dark);
  box(root, 1.99, 1.55, 0.34, 1.05, 0.052, 0.021, dark);

  const lamp = component('lamp', 0.08, 1.95, 0.45, 0.32);
  box(lamp, 0, 0.08, 0, 0.29, 0.37, 0.27, dark);
  box(lamp, 0, 0.063, 0.14, 0.225, 0.25, 0.035, lampGlow);
  box(lamp, 0, 0.27, 0.03, 0.39, 0.065, 0.38, roof);
  box(lamp, 0, -0.095, 0.04, 0.35, 0.048, 0.32, roof);

  const tank = component('tank', 3.14, 0.16, 1.50, 2.12);
  const tankGlass = material(0x8bbdcb, { transparent: true, opacity: 0.31, depthWrite: false });
  cylinder(tank, 0, 0.11, 0, 0.79, 0.88, 0.22, sand);
  cylinder(tank, 0, 1.05, 0, 0.665, 0.665, 1.66, tankGlass);
  for (const y of [0.25, 1.02, 1.87]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.673, 0.032, 6, 24), steel);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    tank.add(ring);
  }
  cylinder(tank, 0, 1.88, 0, 0.49, 0.69, 0.17, pale);
  cylinder(tank, 0.26, 2.00, 0, 0.15, 0.17, 0.08, dark);
  const waterLevel = cylinder(tank, 0, 0.24, 0, 0.61, 0.61, 1, tankWater);

  for (const [id, x, width] of [['controller', -1.72, 0.61], ['battery', -0.94, 0.78], ['inverter', -0.03, 0.72], ['pump', 1.87, 0.65]]) {
    const group = component(id, x, 0.17, 1.85, 0.8);
    box(group, 0, 0.052, 0, width + 0.15, 0.1, 0.70, sand);
    box(group, 0, 0.31, 0, width, 0.44, 0.50, id === 'pump' ? roof : dark);
    box(group, 0, 0.53, 0, width + 0.024, 0.06, 0.52, steel);
    box(group, 0, 0.355, 0.258, width * 0.58, 0.10, 0.023, id === 'pump' ? tankWater : grass);
  }

  const lines = [];
  function wire(points, color, id) {
    const curve = new THREE.CurvePath();
    for (let i = 1; i < points.length; i += 1) {
      curve.add(new THREE.LineCurve3(new THREE.Vector3(...points[i - 1]), new THREE.Vector3(...points[i])));
    }
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.024, 5), wireSurface));
    const markers = Array.from({ length: 5 }, () => {
      const marker = new THREE.Mesh(dotsGeometry, color);
      root.add(marker);
      return marker;
    });
    lines.push({ curve, markers, id });
  }
  wire([[-2.55, 0.35, -0.19], [-2.52, 0.23, 1.77], [-2.03, 0.38, 1.77]], dcDot, 'wind');
  wire([[-1.41, 0.40, 1.92], [-1.34, 0.23, 1.92], [-1.30, 0.4, 1.92]], dcDot, 'battery');
  wire([[-0.55, 0.42, 1.9], [-0.48, 0.23, 1.9], [-0.39, 0.37, 1.9], [0.34, 0.25, 1.9], [0.25, 0.26, 0.51], [0.25, 1.84, 0.51]], dcDot, 'lamp');
  wire([[0.34, 0.27, 1.95], [1.55, 0.27, 1.95], [1.55, 0.38, 1.95]], dcDot, 'pump');
  wire([[2.19, 0.49, 1.87], [2.24, 0.23, 1.89], [3.12, 0.23, 2.18], [3.12, 0.70, 2.18]], waterDot, 'pump');

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const dayColor = new THREE.Color(0x80b5c7);
  const nightColor = new THREE.Color(0x1b3448);
  const projected = new THREE.Vector3();
  let visible = true;
  let contextLost = false;
  let use3D = true;
  let frame;
  let previousFrame;
  let view;
  let phase;
  let selected;
  let flowTime = 0;

  function draw(now = performance.now()) {
    frame = undefined;
    if (!view || !visible || contextLost || !use3D || document.hidden) return;
    const moving = phase === 'running' && !reducedMotion.matches;
    if (moving) frame = requestAnimationFrame(draw);
    const elapsed = previousFrame === undefined ? 0 : now - previousFrame;
    if (moving && previousFrame !== undefined && elapsed < 31) return;
    previousFrame = now;
    if (moving) {
      flowTime += Math.min(elapsed, 100) * 0.00085;
      if (view.generatorW > 0) rotor.rotation.y += Math.min(elapsed, 100) * 0.0011 * view.speed / 5;
    }
    for (const { curve, markers, id } of lines) {
      const active = { wind: view.busW > 0, battery: Math.abs(view.batteryW) > 0.05, lamp: view.lampOn, pump: view.pumpOn }[id];
      markers.forEach((marker, i) => {
        marker.visible = active;
        if (active) {
          const position = (flowTime + i / markers.length) % 1;
          marker.position.copy(curve.getPointAt(id === 'battery' && view.batteryW < 0 ? 1 - position : position));
        }
      });
    }
    renderer.render(scene, camera);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    frame = undefined;
    previousFrame = undefined;
    draw();
  }

  function updateRenderer() {
    stage.dataset.renderer = use3D && !contextLost ? '3d' : 'fallback';
    onViewChange(use3D && !contextLost, !contextLost);
    refresh();
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const aspect = width / height;
    const halfWidth = Math.max(5.35, aspect * 3.85);
    Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfWidth / aspect, bottom: -halfWidth / aspect, near: 0.1, far: 80 });
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.setSize(width, height, false);
    for (const [id, label] of labels) {
      const { group, labelY } = components.get(id);
      projected.copy(group.position);
      projected.y += labelY;
      projected.project(camera);
      label.style.left = `${(projected.x + 1) * 50}%`;
      label.style.top = `${Math.max(29, (1 - projected.y) * 0.5 * height)}px`;
    }
    refresh();
  }

  const ray = new THREE.Raycaster();
  canvas.addEventListener('click', event => {
    const bounds = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(
      (event.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (event.clientY - bounds.top) / bounds.height * 2,
    ), camera);
    const hit = ray.intersectObjects(selectable, true)[0];
    if (!hit) return;
    let object = hit.object;
    while (object.parent && object.parent !== root) object = object.parent;
    onSelect(object.name);
  });
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(stage);
  reducedMotion.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    updateRenderer();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    updateRenderer();
    resize();
  });
  updateRenderer();
  resize();

  return {
    toggleView() {
      if (contextLost) return;
      use3D = !use3D;
      updateRenderer();
    },
    update(measurement, state, nextPhase, componentId) {
      const changedPhase = phase !== nextPhase;
      view = measurement;
      phase = nextPhase;
      const hour = (START_MINUTE + state.tick * STEP_MINUTES) % (24 * 60) / 60;
      const daylight = Math.max(0, Math.sin(Math.PI * (hour - 5.5) / 13));
      scene.background.copy(nightColor).lerp(dayColor, daylight);
      sky.intensity = 0.70 + 1.38 * daylight;
      sun.intensity = 0.2 + 2.05 * daylight;
      lampGlow.emissiveIntensity = view.lampOn ? 0.83 : 0;
      glass.emissiveIntensity = view.lampOn ? 0.36 * (1 - daylight) : 0;
      const height = 1.51 * state.liters / equipment.tank.targetLiters;
      waterLevel.visible = height > 0;
      waterLevel.scale.y = Math.max(0.001, height);
      waterLevel.position.y = 0.27 + height / 2;
      if (selected !== componentId) {
        labels.get(selected)?.removeAttribute('data-selected');
        if (labels.has(componentId)) labels.get(componentId).dataset.selected = 'true';
        selected = componentId;
      }
      if (!frame || changedPhase) refresh();
    },
  };
}
