const test = require('node:test');
const assert = require('node:assert/strict');
const resume = require('../js/resume-data.js');
const { buildGraph, layout } = require('../js/skill-graph.js');

const graph = buildGraph(resume);
const node = (label) => graph.nodes.find((candidate) => candidate.label === label);
const linked = (a, b) => graph.links.some(({ source, target }) =>
  (source === a.id && target === b.id) || (source === b.id && target === a.id));

test('the graph has the person, every job, every project and every skill category', () => {
  const count = (type) => graph.nodes.filter((candidate) => candidate.type === type).length;
  assert.equal(count('person'), 1);
  assert.equal(count('job'), resume.jobs.length);
  assert.equal(count('project'), resume.jobs.reduce((total, job) => total + job.projects.length, 0));
  assert.equal(count('category'), resume.skills.length);
});

test('a technology appears once however many projects and categories name it', () => {
  assert.equal(graph.nodes.filter((candidate) => candidate.label === 'PostgreSQL').length, 1);
});

test('the chain person → job → project → technology → category is linked', () => {
  assert.ok(linked(node('Vijith M V'), node('Navi Technologies')));
  assert.ok(linked(node('Navi Technologies'), node('Core Banking Platform')));
  assert.ok(linked(node('Core Banking Platform'), node('Apache Kafka')));
  assert.ok(linked(node('Apache Kafka'), node('Data & Messaging')));
});

test('every link joins two nodes that exist, and no node is left unconnected', () => {
  const ids = new Set(graph.nodes.map((candidate) => candidate.id));
  const connected = new Set();
  graph.links.forEach(({ source, target }) => {
    assert.ok(ids.has(source) && ids.has(target));
    connected.add(source).add(target);
  });
  assert.equal(connected.size, graph.nodes.length);
});

test('a technology says which projects used it', () => {
  assert.match(node('Apache Kafka').detail, /Go-Jek/);
});

test('the layout gives every node a finite position and pulls linked nodes together', () => {
  const positions = layout(graph);
  const distance = (a, b) => Math.hypot(...positions[a].map((value, axis) => value - positions[b][axis]));
  graph.nodes.forEach(({ id }) => positions[id].forEach((value) => assert.ok(Number.isFinite(value))));

  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const ids = graph.nodes.map(({ id }) => id);
  const linkedDistance = mean(graph.links.map(({ source, target }) => distance(source, target)));
  const anyDistance = mean(ids.flatMap((a, index) => ids.slice(index + 1).map((b) => distance(a, b))));
  assert.ok(linkedDistance < anyDistance);
});
