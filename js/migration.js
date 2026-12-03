// A zero-downtime database migration as a small state machine. Pure: tick(state) → next state.
// The application writes on every tick, whatever the phase; that is the point of the technique.
//   written    rows in the legacy database (it keeps growing)
//   copied     rows that have reached the new database
//   lag        rows written to legacy that the change stream has not replayed yet
//   verified   rows checked equal on both sides
//   readsFrom  which database serves the application
(function (root) {
  const PHASES = [
    { id: 'backfill', title: 'Backfill', detail: 'Copy history in chunks while the app keeps writing' },
    { id: 'catch-up', title: 'Catch up', detail: 'Replay changes captured during the copy' },
    { id: 'verify', title: 'Dual run', detail: 'Both systems live; compare rows on both sides' },
    { id: 'cutover', title: 'Cutover', detail: 'Point reads and writes at the new database' },
    { id: 'done', title: 'Done', detail: 'Legacy system can be retired' },
  ];

  const ROWS_AT_START = 20000; // one per year of the legacy system, in thousands
  const WRITES_PER_TICK = 40;
  const BACKFILL_CHUNK = 800;
  const REPLAY_PER_TICK = 240;
  const VERIFY_CHUNK = 1600;
  const CUTOVER_TICKS = 6;

  function start() {
    return { phase: 'backfill', written: ROWS_AT_START, copied: 0, lag: 0, verified: 0, readsFrom: 'legacy', backfillTarget: ROWS_AT_START, cutoverTicks: 0 };
  }

  function tick(state) {
    if (state.phase === 'done') return state;
    const written = state.written + WRITES_PER_TICK;
    const next = { ...state, written };

    if (state.phase === 'backfill') {
      next.copied = Math.min(state.copied + BACKFILL_CHUNK, state.backfillTarget);
      next.lag = state.lag + WRITES_PER_TICK;
      if (next.copied === state.backfillTarget) next.phase = 'catch-up';
    } else if (state.phase === 'catch-up') {
      const replayed = Math.min(REPLAY_PER_TICK, state.lag + WRITES_PER_TICK);
      next.lag = state.lag + WRITES_PER_TICK - replayed;
      next.copied = state.copied + replayed;
      if (next.lag === 0) next.phase = 'verify';
    } else {
      // From here the change stream keeps up: every write reaches the new database in the same tick.
      next.copied = written;
      next.verified = Math.min(state.verified + VERIFY_CHUNK, written);
      if (state.phase === 'verify' && next.verified === written) {
        next.phase = 'cutover';
        next.readsFrom = 'new';
      } else if (state.phase === 'cutover') {
        next.verified = written;
        next.cutoverTicks = state.cutoverTicks + 1;
        if (next.cutoverTicks === CUTOVER_TICKS) next.phase = 'done';
      }
    }
    return next;
  }

  const api = { PHASES, start, tick };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ResumeMigration = api;
})(typeof window !== 'undefined' ? window : globalThis);
