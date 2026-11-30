import * as THREE from 'three';

export function createDiorama(stage, canvas, onSelect) {
  const renderer = new THREE.WebGLRenderer({
    canvas, alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  camera.position.set(6.5, 8, 15);
  camera.lookAt(0, 0.75, 0);
  const ambient = new THREE.HemisphereLight(0xe8f6ff, 0x7e9c72, 2);
  const sun = new THREE.DirectionalLight(0xffe8bd, 2.2);
  sun.position.set(-5, 10, 3);
  scene.add(ambient, sun);

  const material = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: 0.83, ...options });
  const ground = material(0x87a76f);
  const earth = material(0x725a3b);
  const foundation = material(0xd3be99);
  const wall = material(0xf1e2c6);
  const trim = material(0x38504b);
  const roof = material(0x465f61);
  const window = material(0x276378, { emissive: 0xffc67d, emissiveIntensity: 0 });
  const fridgeLight = material(0x416155, { emissive: 0x9cf7b0, emissiveIntensity: 0 });
  const tvScreen = material(0x173644, { emissive: 0x4aacc5, emissiveIntensity: 0 });
  const dark = material(0x24383e);
  const panel = material(0x143b63, { roughness: 0.4 });
  const cellA = material(0x215581);
  const cellB = material(0x1c4876);
  const cable = material(0x566858);
  const wood = material(0xa37953);
  const cream = material(0xf8e8c6);
  const indicator = material(0x6ea377, { emissive: 0x81eea4, emissiveIntensity: 0.25 });
  const leaves = [material(0x5f8558), material(0x7a9a61), material(0x426e58)];
  const root = new THREE.Group();
  scene.add(root);
  const selectable = [];
  const components = new Map();
  const labels = new Map(Array.from(stage.querySelectorAll('[data-label]'), label => [label.dataset.label, label]));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function box(parent, x, y, z, width, height, depth, surface) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), surface);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function component(id, x, y, z, labelOffset) {
    const group = new THREE.Group();
    group.name = id;
    group.position.set(x, y, z);
    root.add(group);
    components.set(id, { group, labelOffset: new THREE.Vector3(...labelOffset) });
    selectable.push(group);
    return group;
  }

  box(root, 0, -0.47, 0, 11.8, 0.66, 6.85, earth);
  box(root, 0, -0.12, 0, 11.82, 0.16, 6.87, ground);
  box(root, 0.8, 0.02, 1.9, 8.7, 0.12, 2.3, foundation);
  box(root, 2.28, 0.08, -1.08, 5.2, 0.21, 3.75, foundation);
  box(root, 2.28, 1.52, -2.68, 5.05, 2.75, 0.22, wall);
  box(root, 4.68, 1.52, -1.26, 0.22, 2.75, 2.8, wall);
  box(root, 3.04, 3.03, -1.95, 3.75, 0.12, 2.03, roof).rotation.z = -0.1;
  box(root, 2.28, 0.18, 0.52, 5.06, 0.08, 0.45, wood);
  for (const x of [0.75, 2.62]) {
    box(root, x, 1.86, -2.54, 1.45, 1.09, 0.08, trim);
    box(root, x, 1.86, -2.49, 1.31, 0.95, 0.07, window);
    box(root, x, 1.86, -2.44, 0.06, 1.01, 0.05, trim);
    box(root, x, 1.86, -2.44, 1.38, 0.06, 0.05, trim);
  }
  box(root, 4.08, 1.07, -2.52, 0.82, 1.83, 0.1, wood);
  box(root, 3.80, 1.07, -2.44, 0.08, 0.06, 0.07, cream);
  box(root, 2.2, 0.88, -1.48, 1.10, 0.92, 0.80, wall);
  box(root, 2.2, 1.36, -1.48, 1.22, 0.12, 0.86, wood);
  box(root, 2.2, 1.45, -1.48, 0.57, 0.07, 0.42, trim);
  box(root, 2.45, 0.94, -1.04, 0.22, 0.05, 0.06, trim);

  const pv = component('solar', -3.62, 1.35, -1.08, [0, 1.02, 0]);
  for (const x of [-1.05, 1.05]) {
    box(root, x - 3.62, 0.55, -1.5, 0.12, 1.24, 0.12, trim);
    box(root, x - 3.62, 0.34, -0.4, 0.12, 0.77, 0.12, trim);
  }
  const tilted = new THREE.Group();
  tilted.rotation.x = 0.48;
  pv.add(tilted);
  box(tilted, 0, 0, 0, 3, 0.10, 1.94, trim);
  box(tilted, 0, 0.06, 0, 2.92, 0.05, 1.86, panel);
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      box(tilted, -1.27 + column * 0.363, 0.091, -0.69 + row * 0.46, 0.34, 0.016, 0.43, (row + column) % 3 ? cellA : cellB);
    }
  }
  box(tilted, 0, 0.108, 0, 0.045, 0.017, 1.84, cream);

  const mppt = component('controller', -2.52, 0.52, 1.57, [0, 0.63, 0.13]);
  box(mppt, 0, 0, 0, 0.92, 0.80, 0.53, dark);
  box(mppt, 0, 0.11, 0.274, 0.69, 0.26, 0.032, indicator);
  for (const x of [-0.25, 0, 0.25]) box(mppt, x, -0.21, 0.28, 0.12, 0.07, 0.03, cream);

  const storage = component('battery', -0.80, 0.52, 1.6, [0, 0.76, 0.11]);
  box(storage, 0, 0, 0, 1.23, 0.88, 0.81, material(0x3d6653));
  box(storage, 0, 0.402, 0, 1.26, 0.12, 0.84, dark);
  for (const x of [-0.39, 0.39]) box(storage, x, 0.49, 0, 0.14, 0.08, 0.16, x > 0 ? material(0xc45a44) : trim);
  box(storage, 0, 0.02, 0.411, 0.49, 0.33, 0.02, cream);
  box(storage, 0, 0.02, 0.425, 0.31, 0.14, 0.02, indicator);

  const converter = component('inverter', 1.06, 0.51, 1.6, [0, 0.69, 0.1]);
  box(converter, 0, 0, 0, 1.15, 0.73, 0.79, material(0x707c7b));
  box(converter, 0, 0, 0.406, 1.11, 0.63, 0.05, dark);
  box(converter, 0, 0.11, 0.44, 0.51, 0.14, 0.03, indicator);
  for (const z of [-0.28, -0.16, -0.04, 0.08, 0.20, 0.32]) box(converter, 0, 0.38, z, 1.02, 0.065, 0.044, trim);

  const refrigerator = component('fridge', 0.44, 1.18, -1.27, [0, 1.18, 0.11]);
  box(refrigerator, 0, 0, 0, 0.94, 1.91, 0.83, material(0xbac9c5));
  box(refrigerator, 0, 0.65, 0.43, 0.91, 0.56, 0.08, cream);
  box(refrigerator, 0, -0.31, 0.43, 0.91, 1.31, 0.08, cream);
  box(refrigerator, -0.31, 0.64, 0.49, 0.065, 0.31, 0.06, trim);
  box(refrigerator, -0.31, 0.01, 0.49, 0.065, 0.37, 0.06, trim);
  box(refrigerator, 0.25, 0.67, 0.48, 0.13, 0.08, 0.04, fridgeLight);

  const television = component('tv', 3.55, 1.13, -0.36, [0, 1.11, 0.02]);
  box(television, 0, -0.64, 0, 1.73, 0.54, 0.66, wood);
  box(television, 0, -0.34, 0, 1.83, 0.12, 0.76, cream);
  box(television, 0, -0.20, 0, 0.5, 0.2, 0.44, dark);
  box(television, 0, 0.24, 0, 1.64, 0.92, 0.16, dark);
  box(television, 0, 0.25, 0.087, 1.49, 0.76, 0.025, tvScreen);

  const crown = new THREE.IcosahedronGeometry(1, 0);
  for (const [x, z, size] of [[-5.1, -2.6, 0.64], [-1.9, -2.68, 0.62], [5.29, -2.4, 0.71], [-4.92, 2.21, 0.47], [5.23, 1.65, 0.55]]) {
    box(root, x, size * 0.62, z, 0.15, size * 1.4, 0.15, wood);
    for (const [index, offset] of [[0, -0.22], [1, 0.16], [2, 0]]) {
      const tree = new THREE.Mesh(crown, leaves[index]);
      tree.scale.set(size * 0.62, size * 0.83, size * 0.58);
      tree.position.set(x + offset, size * (index === 2 ? 2.36 : 1.94), z);
      root.add(tree);
    }
  }

  const dotGeometry = new THREE.SphereGeometry(0.047, 8, 6);
  const liveDc = new THREE.MeshBasicMaterial({ color: 0xffcf6e });
  const liveAc = new THREE.MeshBasicMaterial({ color: 0x85f0bc });
  const flows = [];
  function wire(points, color, type) {
    const curve = new THREE.CurvePath();
    const vectors = points.map(point => new THREE.Vector3(...point));
    for (let index = 1; index < vectors.length; index += 1) {
      curve.add(new THREE.LineCurve3(vectors[index - 1], vectors[index]));
    }
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.032, 5, false), cable));
    const dots = Array.from({ length: Math.max(2, Math.round(curve.getLength() * 1.6)) }, () => {
      const dot = new THREE.Mesh(dotGeometry, color);
      dot.visible = false;
      root.add(dot);
      return dot;
    });
    flows.push({ curve, dots, type });
  }
  wire([[-3.62, 1.01, -0.43], [-3.62, 0.13, -0.26], [-3.62, 0.13, 1.47], [-2.98, 0.32, 1.47]], liveDc, 'solar');
  wire([[-2.09, 0.35, 1.63], [-1.78, 0.15, 1.63], [-1.52, 0.15, 1.63], [-1.39, 0.37, 1.63]], liveDc, 'charge');
  wire([[-0.18, 0.38, 1.64], [0.08, 0.15, 1.64], [0.38, 0.15, 1.64], [0.5, 0.36, 1.64]], liveDc, 'bus');
  wire([[1.59, 0.43, 1.63], [1.95, 0.14, 1.63], [1.95, 0.14, 0.05], [0.47, 0.16, 0.05], [0.47, 0.34, -0.84]], liveAc, 'fridge');
  wire([[1.95, 0.14, 1.63], [3.56, 0.14, 1.63], [3.56, 0.17, 0.1], [3.56, 0.45, -0.02]], liveAc, 'tv');

  let animation;
  let visible = true;
  let simulation;
  let selectedId;
  let previousFrame = -Infinity;
  const projected = new THREE.Vector3();
  function draw(now = performance.now()) {
    animation = undefined;
    if (!simulation || !visible || document.hidden) return;
    if (!reducedMotion.matches) animation = requestAnimationFrame(draw);
    if (now - previousFrame < 31) return;
    previousFrame = now;
    const interval = simulation;
    for (const { curve, dots, type } of flows) {
      const active = { solar: interval.solarW > 0.5, charge: interval.batteryW > 0.5,
        bus: interval.fridgeOn, fridge: interval.fridgeOn, tv: interval.tvOn }[type];
      dots.forEach((dot, index) => {
        dot.visible = active;
        if (active) {
          const phase = reducedMotion.matches ? 0.23 : now * 0.00068;
          dot.position.copy(curve.getPointAt((phase + index / dots.length) % 1));
        }
      });
    }
    renderer.render(scene, camera);
  }

  function refresh() {
    cancelAnimationFrame(animation);
    animation = undefined;
    previousFrame = -Infinity;
    draw();
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const aspect = width / height;
    const halfWidth = Math.max(6.75, aspect * 3.81);
    const halfHeight = halfWidth / aspect;
    Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight, near: 0.1, far: 100 });
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.setSize(width, height, false);
    for (const [id, { group, labelOffset }] of components) {
      projected.copy(group.position).add(labelOffset).project(camera);
      const label = labels.get(id);
      label.style.left = `${(projected.x + 1) * 50}%`;
      label.style.top = `${(1 - projected.y) * 50}%`;
    }
    if (!animation) refresh();
  }

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    ray.setFromCamera(pointer, camera);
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
  document.addEventListener('visibilitychange', refresh);
  reducedMotion.addEventListener('change', refresh);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    visible = false;
    stage.dataset.renderer = 'fallback';
    stage.querySelector('.scene-fallback').hidden = false;
    refresh();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    stage.dataset.renderer = '3d';
    stage.querySelector('.scene-fallback').hidden = true;
    visible = true;
    resize();
    refresh();
  });
  resize();

  return {
    update(interval, id, elapsed) {
      simulation = interval;
      const hour = (6 + elapsed / 60) % 24;
      const brightness = Math.max(0, Math.sin((hour - 5.4) / 13.1 * Math.PI));
      const daylight = hour >= 5.4 && hour <= 18.5 ? 0.21 + 0.79 * brightness : 0;
      stage.style.setProperty('--darkness', 1 - daylight);
      ambient.intensity = 0.72 + daylight * 1.24;
      sun.intensity = daylight * 2.05;
      window.emissiveIntensity = interval.fridgeOn ? (1 - daylight) * 0.38 : 0;
      fridgeLight.emissiveIntensity = interval.fridgeOn ? 0.88 : 0;
      tvScreen.emissiveIntensity = interval.tvOn ? 0.73 : 0;
      if (id !== selectedId) {
        labels.get(selectedId)?.removeAttribute('data-selected');
        labels.get(id).dataset.selected = 'true';
        selectedId = id;
      }
      if (!animation) refresh();
    },
  };
}
