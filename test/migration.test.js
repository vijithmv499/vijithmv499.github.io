const test = require('node:test');
const assert = require('node:assert/strict');
const { PHASES, start, tick } = require('../js/migration.js');

// Every state the migration passes through, from the first tick to done.
function wholeRun() {
  const states = [start()];
  while (states[states.length - 1].phase !== 'done') {
    assert.ok(states.length < 1000, 'the migration never finishes');
    states.push(tick(states[states.length - 1]));
  }
  return states;
}

test('a migration goes through every phase in order and finishes', () => {
  const visited = [...new Set(wholeRun().map((state) => state.phase))];
  assert.deepEqual(visited, PHASES.map((phase) => phase.id));
});

test('the application keeps writing on every tick: there is no downtime', () => {
  const states = wholeRun();
  states.slice(1).forEach((state, index) =>
    assert.ok(state.written > states[index].written, `no writes during ${state.phase}`));
});

test('writes made during the backfill pile up as lag for the change stream to replay', () => {
  const lastOfBackfill = wholeRun().filter((state) => state.phase === 'backfill').pop();
  assert.ok(lastOfBackfill.lag > 0);
});

test('catch-up replays changes faster than they arrive, so the lag drains', () => {
  const lags = wholeRun().filter((state) => state.phase === 'catch-up').map((state) => state.lag);
  assert.ok(lags.length > 1);
  assert.ok(lags[lags.length - 1] < lags[0]);
});

test('reads stay on the legacy database until cutover, then move to the new one', () => {
  wholeRun().forEach((state) =>
    assert.equal(state.readsFrom, ['cutover', 'done'].includes(state.phase) ? 'new' : 'legacy', state.phase));
});

test('when the migration is done the new database has every row and nothing is waiting', () => {
  const done = wholeRun().pop();
  assert.equal(done.lag, 0);
  assert.equal(done.copied, done.written);
  assert.equal(done.verified, done.written);
});
