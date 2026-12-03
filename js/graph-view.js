// Draws the resume graph in 3D: glowing nodes, links with pulses travelling along them,
// labels that appear as you zoom in, and a details panel for the node you click.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const { buildGraph, layout } = window.ResumeGraph;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const byId = (id) => document.getElementById(id);

// How each kind of node looks. Labels of kinds with a `labelRange` only show when the camera is that close.
const KINDS = {
  person: { name: 'Me', color: '#ffffff', size: 7 },
  job: { name: 'Company', color: '#f5a524', size: 5 },
  project: { name: 'Project', color: '#4fd1a5', size: 3.6 },
  category: { name: 'Skill area', color: '#ec4899', size: 3.2 },
  tech: { name: 'Technology', color: '#7c9cff', size: 1.7, labelRange: 150 },
};
const DIMMED = 0.12;
const PULSES = 70;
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
scene.background = new THREE.Color('#05080c');
scene.fog = new THREE.FogExp2('#05080c', 0.0011);
const camera = new THREE.PerspectiveCamera(55, 1, 1, 4000);
camera.position.set(0, 60, WHOLE_GRAPH_DISTANCE);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.minDistance = 25;
controls.maxDistance = 1200;
controls.autoRotate = !reducedMotion;
controls.autoRotateSpeed = 0.5;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.65, 0.5, 0.2));
composer.addPass(new OutputPass());

function fitToWindow() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  composer.setSize(window.innerWidth, window.innerHeight);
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
  pen.shadowColor = '#05080c';
  pen.shadowBlur = 8;
  pen.fillStyle = color;
  pen.fillText(text, 12, 32);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(surface), transparent: true, depthWrite: false }));
  sprite.scale.set((surface.width / surface.height) * height, height, 1);
  return sprite;
}

// Labels live in a scene of their own, drawn after the glow, so the glow does not smear the text.
const labelScene = new THREE.Scene();
const sphere = new THREE.SphereGeometry(1, 24, 16);
const drawn = new Map(); // node id → { node, ball, label }
graph.nodes.forEach((node) => {
  const kind = KINDS[node.type];
  const size = kind.size + Math.min(neighbours.get(node.id).size, 12) * 0.12;
  const ball = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: kind.color, transparent: true }));
  ball.scale.setScalar(size);
  ball.position.set(...positions[node.id]);
  ball.userData.id = node.id;
  const label = labelSprite(node.label, node.type === 'tech' ? '#aab4c8' : '#e6ebf2', kind.labelRange ? 4.2 : 6.5);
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
scene.add(new THREE.LineSegments(linkGeometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));

const pulsePoints = new Float32Array(PULSES * 3);
const pulseGeometry = new THREE.BufferGeometry();
pulseGeometry.setAttribute('position', new THREE.BufferAttribute(pulsePoints, 3));
const pulseDots = new THREE.Points(pulseGeometry, new THREE.PointsMaterial({ color: '#fff3d6', size: 1.4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
pulseDots.visible = !reducedMotion;
scene.add(pulseDots);
const anyLink = () => Math.floor(Math.random() * graph.links.length);
const pulses = Array.from({ length: PULSES }, () => ({ link: anyLink(), along: Math.random(), speed: 0.25 + Math.random() * 0.5 }));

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
function paint() {
  const lit = (id) => !selected || id === selected || neighbours.get(selected).has(id);
  drawn.forEach(({ ball }, id) => { ball.material.opacity = lit(id) ? 1 : DIMMED; });
  graph.links.forEach(({ source, target }, index) => {
    const touchesSelected = source === selected || target === selected;
    const strength = !selected ? 0.22 : touchesSelected ? 0.9 : 0.03;
    [source, target].forEach((id, end) => {
      tint.set(KINDS[drawn.get(id).node.type].color).multiplyScalar(strength);
      linkColors.set([tint.r, tint.g, tint.b], index * 6 + end * 3);
    });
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
  flyTo(ball.position, 95);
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
  composer.render();
  renderer.autoClear = false;
  renderer.clearDepth();
  renderer.render(labelScene, camera);
  renderer.autoClear = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
