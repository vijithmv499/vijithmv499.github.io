// Turns GitHub's public activity feed into lines for the change-stream ticker.
// streamEvents(apiEvents) → [[operation, payload], ...], newest first.
// Only repository names are shown; commit messages and branch names stay out of the ticker.
(function (root) {
  const NEWEST_KEPT = 6;

  const LINES = {
    PushEvent: (event) => ['PUSH github', event.repo.name],
    PullRequestEvent: (event) => ['PR github', `${event.payload.action} in ${event.repo.name}`],
    CreateEvent: (event) => ['CREATE github', `${event.payload.ref_type} ${event.repo.name}`],
    WatchEvent: (event) => ['STAR github', event.repo.name],
  };

  function streamEvents(apiEvents) {
    if (!Array.isArray(apiEvents)) return [];
    const seen = new Set();
    return apiEvents
      .filter((event) => LINES[event.type])
      .map((event) => LINES[event.type](event))
      .filter((line) => !seen.has(String(line)) && seen.add(String(line)))
      .slice(0, NEWEST_KEPT);
  }

  const api = { streamEvents };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ResumeActivity = api;
})(typeof window !== 'undefined' ? window : globalThis);
