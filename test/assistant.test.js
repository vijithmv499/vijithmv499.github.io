const test = require('node:test');
const assert = require('node:assert/strict');
const resume = require('../js/resume-data.js');
const { answer } = require('../js/assistant.js');

const now = new Date(2026, 11, 3);
const ask = (question) => answer(resume, question, now);
// Everything the answer says, as one string, whatever blocks it is made of.
const said = (result) => JSON.stringify(result.blocks);
const blockTypes = (result) => result.blocks.map((block) => block.type);

test('"show resume" gives the summary and every company', () => {
  const result = ask('Show resume');
  assert.match(said(result), /Vijith M V/);
  resume.jobs.forEach((job) => assert.ok(said(result).includes(job.company), job.company));
});

test('"skills" renders each category as a group of chips', () => {
  const result = ask('What are his skills?');
  const chipGroups = result.blocks.filter((block) => block.type === 'chips');
  assert.equal(chipGroups.length, resume.skills.length);
  assert.ok(chipGroups.some((group) => group.items.includes('PostgreSQL')));
});

test('asking about a technology lists the projects that used it', () => {
  const text = said(ask('Is he hands-on with Kafka?'));
  ['Navi Technologies', 'Scripbox', 'Go-Jek'].forEach((place) => assert.ok(text.includes(place), place));
});

test('a technology is recognised by its everyday name', () => {
  assert.match(said(ask('any postgres experience?')), /Core Banking Platform/);
  assert.match(said(ask('has he used rails')), /Scripbox/);
});

test('the word "go" in a sentence is not mistaken for the Go language', () => {
  assert.doesNotMatch(said(ask('where did he go to college?')), /tick data/);
});

test('asking about a company describes the work done there', () => {
  assert.match(said(ask('What did he do at Navi?')), /core banking platform/i);
});

test('asking about a client project describes that project', () => {
  assert.match(said(ask('tell me about jack in the box')), /20-year-old Microsoft SQL Server/);
});

test('years of experience are counted from the first job', () => {
  assert.match(said(ask('How many years of experience does he have?')), /13y 3m/);
});

test('the current job is the newest one', () => {
  assert.match(said(ask('Where is he working now?')), /Equinox Solutions/);
});

test('contact questions return links', () => {
  const result = ask('How can I contact him?');
  assert.ok(blockTypes(result).includes('links'));
  assert.match(said(result), /mailto:/);
});

test('education questions return the degree', () => {
  assert.match(said(ask('Where did he study?')), /LBS College of Engineering/);
});

test('"biggest wins" returns the production numbers', () => {
  assert.match(said(ask('Biggest wins')), /18K RPM/);
});

test('a free question is answered from the matching resume lines', () => {
  assert.match(said(ask('any zero downtime work?')), /Jack in the Box/);
});

test('a question the resume cannot answer says so and suggests others', () => {
  const result = ask('What is his favourite pizza?');
  assert.match(said(result), /not in the resume/i);
  assert.ok(result.suggestions.length > 0);
});

test('asking whether he is available gives the availability line and how to reach him', () => {
  const result = ask('Is he available for contract work?');
  assert.ok(said(result).includes(resume.person.availability));
  assert.ok(blockTypes(result).includes('links'));
});
