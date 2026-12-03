// Draws the resume graph in 3D: shaded spheres joined by hairlines, labels that appear as you
// zoom in, and a details panel for the node you click.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const { buildGraph, layout } = window.ResumeGraph;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const byId = (id) => document.getElementById(id);

// How each kind of node looks. Labels of kinds with a `labelRange` only show when the camera is that close.
// Colours are the Okabe-Ito set, the standard palette that stays distinct for colour-blind readers.
const KINDS = {
  person: { name: 'Me', color: '#f4f1ea', size: 8 },
  job: { name: 'Company', color: '#e69f00', size: 6 },
  project: { name: 'Project', color: '#009e73', size: 4.4 },
  category: { name: 'Skill area', color: '#d55e00', size: 4 },
  tech: { name: 'Technology', color: '#56b4e9', size: 2.4, labelRange: 230 },
};
const BACKGROUND = '#0e1116';
const LINK_COLOR = '#8a93a3';
const DIMMED = 0.1;
const PULSES = 24;
const WHOLE_GRAPH_DISTANCE = 430;

const graph = buildGraph(window.RESUME);
const positions = layout(graph);
const neighbours = new Map(graph.nodes.map((node) => [node.id, new Set()]));
graph.links.forEach(({ source, target }) => { neighbours.get(source).add(target); neighbours.get(target).add(source); });

// ---------- scene ----------
const canvas = byId('graph');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 1, 4000);
camera.position.set(0, 60, WHOLE_GRAPH_DISTANCE);
scene.background = new THREE.Color(BACKGROUND);
scene.fog = new THREE.FogExp2(BACKGROUND, 0.0009); // far nodes recede a little, which gives depth
scene.add(new THREE.HemisphereLight('#ffffff', '#3a4250', 2.2));
const keyLight = new THREE.DirectionalLight('#ffffff', 1.6); // travels with the camera, so shading stays even
camera.add(keyLight);
keyLight.position.set(-0.6, 0.8, 1);
scene.add(camera);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.minDistance = 25;
controls.maxDistance = 1200;
controls.autoRotate = !reducedMotion;
controls.autoRotateSpeed = 0.35;

function fitToWindow() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', fitToWindow);
fitToWindow();

// ---------- nodes and their labels ----------
function labelSprite(text, color, height) {
  const surface = document.createElement('canvas');
  const pen = surface.getContext('2d');
  const font = '600 44px "Bricolage Grotesque", system-ui, sans-serif';
  pen.font = font;
  surface.width = Math.ceil(pen.measureText(text).width) + 24;
  surface.height = 64;
  pen.font = font;
  pen.textBaseline = 'middle';
  pen.lineJoin = 'round';
  pen.lineWidth = 7;
  pen.strokeStyle = BACKGROUND; // an outline in the background colour keeps text readable over lines and nodes
  pen.strokeText(text, 12, 32);
  pen.fillStyle = color;
  pen.fillText(text, 12, 32);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(surface), transparent: true, depthWrite: false }));
  sprite.scale.set((surface.width / surface.height) * height, height, 1);
  return sprite;
}

// Labels live in a scene of their own, drawn last, so no node or line ever covers the text.
const labelScene = new THREE.Scene();
const sphere = new THREE.SphereGeometry(1, 32, 20);
const drawn = new Map(); // node id → { node, ball, label }
graph.nodes.forEach((node) => {
  const kind = KINDS[node.type];
  const size = kind.size + Math.min(neighbours.get(node.id).size, 12) * 0.12;
  const ball = new THREE.Mesh(sphere, new THREE.MeshStandardMaterial({ color: kind.color, emissive: kind.color, emissiveIntensity: 0.35, roughness: 0.55, transparent: true }));
  ball.scale.setScalar(size);
  ball.position.set(...positions[node.id]);
  ball.userData.id = node.id;
  const label = labelSprite(node.label, node.type === 'tech' ? '#c3cad6' : '#f4f1ea', kind.labelRange ? 5 : 7.5);
  label.position.copy(ball.position).add(new THREE.Vector3(0, size + (kind.labelRange ? 3 : 4.5), 0));
  scene.add(ball);
  labelScene.add(label);
  drawn.set(node.id, { node, ball, label });
});
const balls = [...drawn.values()].map((item) => item.ball);

// ---------- links, and pulses running along them ----------
const linkPoints = new Float32Array(graph.links.length * 6);
const linkColors = new Float32Array(graph.links.length * 6);
graph.links.forEach(({ source, target }, index) => {
  linkPoints.set([...positions[source], ...positions[target]], index * 6);
});
const linkGeometry = new THREE.BufferGeometry();
linkGeometry.setAttribute('position', new THREE.BufferAttribute(linkPoints, 3));
linkGeometry.setAttribute('color', new THREE.BufferAttribute(linkColors, 3));
scene.add(new THREE.LineSegments(linkGeometry, new THREE.LineBasicMaterial({ vertexColors: true })));

const pulsePoints = new Float32Array(PULSES * 3);
const pulseGeometry = new THREE.BufferGeometry();
pulseGeometry.setAttribute('position', new THREE.BufferAttribute(pulsePoints, 3));
const pulseDots = new THREE.Points(pulseGeometry, new THREE.PointsMaterial({ color: '#f4f1ea', size: 1.1, transparent: true, opacity: 0.8, depthWrite: false }));
pulseDots.visible = !reducedMotion;
scene.add(pulseDots);
const anyLink = () => Math.floor(Math.random() * graph.links.length);
const pulses = Array.from({ length: PULSES }, () => ({ link: anyLink(), along: Math.random(), speed: 0.15 + Math.random() * 0.25 }));

function movePulses(seconds) {
  pulses.forEach((pulse, index) => {
    pulse.along += pulse.speed * seconds;
    if (pulse.along > 1) Object.assign(pulse, { link: anyLink(), along: 0 });
    const { source, target } = graph.links[pulse.link];
    const from = positions[source];
    const to = positions[target];
    for (let axis = 0; axis < 3; axis += 1) pulsePoints[index * 3 + axis] = from[axis] + (to[axis] - from[axis]) * pulse.along;
  });
  pulseGeometry.attributes.position.needsUpdate = true;
}

// ---------- selection: light up one node and what it touches ----------
let selected = null;
const tint = new THREE.Color();
const background = new THREE.Color(BACKGROUND);
function paint() {
  const lit = (id) => !selected || id === selected || neighbours.get(selected).has(id);
  drawn.forEach(({ ball }, id) => { ball.material.opacity = lit(id) ? 1 : DIMMED; });
  graph.links.forEach(({ source, target }, index) => {
    const touchesSelected = source === selected || target === selected;
    // Lines are one quiet grey; only the selected node's links take a brighter tone.
    const strength = !selected ? 0.42 : touchesSelected ? 1 : 0.07;
    tint.copy(background).lerp(new THREE.Color(touchesSelected ? '#f4f1ea' : LINK_COLOR), strength);
    linkColors.set([tint.r, tint.g, tint.b, tint.r, tint.g, tint.b], index * 6);
  });
  linkGeometry.attributes.color.needsUpdate = true;
}

function showLabels() {
  drawn.forEach(({ node, ball, label }, id) => {
    const range = KINDS[node.type].labelRange;
    const lit = !selected || id === selected || neighbours.get(selected).has(id);
    const near = range ? THREE.MathUtils.clamp((range - camera.position.distanceTo(ball.position)) / (range * 0.35), 0, 1) : 1;
    // What the selected node touches is always named, however far away.
    label.material.opacity = !lit ? 0 : selected ? 1 : near;
    label.visible = label.material.opacity > 0.02;
  });
}

// ---------- camera moves ----------
let flight = null;
function flyTo(target, distance) {
  const direction = camera.position.clone().sub(controls.target).normalize();
  flight = {
    fromTarget: controls.target.clone(), toTarget: target.clone(),
    fromCamera: camera.position.clone(), toCamera: target.clone().add(direction.multiplyScalar(distance)),
    progress: reducedMotion ? 1 : 0,
  };
}
function continueFlight(seconds) {
  if (!flight) return;
  flight.progress = Math.min(1, flight.progress + seconds / 0.9);
  const eased = 1 - Math.pow(1 - flight.progress, 3);
  controls.target.lerpVectors(flight.fromTarget, flight.toTarget, eased);
  camera.position.lerpVectors(flight.fromCamera, flight.toCamera, eased);
  if (flight.progress === 1) flight = null;
}
const zoomBy = (factor) => flyTo(controls.target, THREE.MathUtils.clamp(camera.position.distanceTo(controls.target) * factor, controls.minDistance, controls.maxDistance));

// ---------- details panel ----------
const detail = byId('detail');
function select(id) {
  selected = id;
  controls.autoRotate = false;
  paint();
  detail.hidden = !id;
  if (!id) return;
  const { node, ball } = drawn.get(id);
  const kind = KINDS[node.type];
  detail.style.setProperty('--dot', kind.color);
  byId('detail-type').textContent = kind.name;
  byId('detail-title').textContent = node.label;
  byId('detail-text').textContent = node.detail;
  byId('detail-links').replaceChildren(...[...neighbours.get(id)].map((otherId) => {
    const other = drawn.get(otherId).node;
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = other.label;
    chip.style.setProperty('--dot', KINDS[other.type].color);
    chip.addEventListener('click', () => select(otherId));
    return chip;
  }));
  flyTo(ball.position, 150); // far enough back that what it connects to stays in view
}
byId('detail-close').addEventListener('click', () => select(null));

// ---------- pointer: hover and click nodes; a drag is left to the camera controls ----------
const ray = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function nodeUnder(event) {
  pointer.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(pointer, camera);
  const hit = ray.intersectObjects(balls).find(({ object }) => object.material.opacity > DIMMED);
  return hit ? hit.object.userData.id : null;
}
let pressedAt = null;
canvas.addEventListener('pointerdown', (event) => {
  pressedAt = [event.clientX, event.clientY];
  controls.autoRotate = false;
  flight = null;
  canvas.classList.add('dragging');
});
canvas.addEventListener('pointermove', (event) => canvas.classList.toggle('pointing', Boolean(nodeUnder(event))));
canvas.addEventListener('pointerup', (event) => {
  canvas.classList.remove('dragging');
  const moved = pressedAt ? Math.hypot(event.clientX - pressedAt[0], event.clientY - pressedAt[1]) : 0;
  pressedAt = null;
  if (moved > 5) return; // that was a drag
  select(nodeUnder(event));
});
canvas.addEventListener('wheel', () => { controls.autoRotate = false; flight = null; }, { passive: true });

// ---------- search, zoom buttons, legend ----------
const search = byId('search');
byId('node-names').append(...graph.nodes.map((node) => Object.assign(document.createElement('option'), { value: node.label })));
function findTyped() {
  const typed = search.value.trim().toLowerCase();
  const match = typed && (graph.nodes.find((node) => node.label.toLowerCase() === typed) || graph.nodes.find((node) => node.label.toLowerCase().includes(typed)));
  if (match) select(match.id);
}
search.addEventListener('change', findTyped);
search.addEventListener('keydown', (event) => { if (event.key === 'Enter') findTyped(); });

byId('zoom-in').addEventListener('click', () => zoomBy(0.6));
byId('zoom-out').addEventListener('click', () => zoomBy(1.6));
byId('zoom-reset').addEventListener('click', () => { select(null); flyTo(new THREE.Vector3(), WHOLE_GRAPH_DISTANCE); });
window.addEventListener('keydown', (event) => { if (event.key === 'Escape') select(null); });

byId('legend').append(...Object.values(KINDS).map((kind) => {
  const row = document.createElement('li');
  const dot = document.createElement('i');
  row.style.setProperty('--dot', kind.color);
  row.append(dot, kind.name);
  return row;
}));

// Inside the desktop's app window there is already a way back.
if (window.parent !== window) document.documentElement.classList.add('embedded');

// ---------- run ----------
paint();
let lastFrame = performance.now();
function frame(now) {
  const seconds = Math.min((now - lastFrame) / 1000, 0.1);
  lastFrame = now;
  continueFlight(seconds);
  controls.update();
  if (!reducedMotion) movePulses(seconds);
  showLabels();
  renderer.render(scene, camera);
  renderer.autoClear = false;
  renderer.clearDepth();
  renderer.render(labelScene, camera);
  renderer.autoClear = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
