const test = require('node:test');
const assert = require('node:assert/strict');
const { careerLength } = require('../js/resume-model.js');

const startedSep2013 = { person: { careerStart: '2013-09' } };

test('career length counts whole years and months since the first job', () => {
  assert.equal(careerLength(startedSep2013, new Date(2026, 11, 3)), '13y 3m');
});

test('career length rolls over to a new year on the anniversary month', () => {
  assert.equal(careerLength(startedSep2013, new Date(2027, 8, 1)), '14y 0m');
});
