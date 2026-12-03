const test = require('node:test');
const assert = require('node:assert/strict');
const { streamEvents } = require('../js/activity.js');

const event = (type, repo, payload = {}) => ({ type, repo: { name: repo }, payload });

test('a push becomes a PUSH line naming the repository, never the commit messages', () => {
  const [line] = streamEvents([event('PushEvent', 'me/site', { commits: [{ message: 'secret wip' }] })]);
  assert.deepEqual(line, ['PUSH github', 'me/site']);
});

test('pull requests, new repositories and stars each get their own operation', () => {
  const lines = streamEvents([
    event('PullRequestEvent', 'org/api', { action: 'opened' }),
    event('CreateEvent', 'me/tool', { ref_type: 'repository' }),
    event('WatchEvent', 'postgres/postgres'),
  ]);
  assert.deepEqual(lines, [
    ['PR github', 'opened in org/api'],
    ['CREATE github', 'repository me/tool'],
    ['STAR github', 'postgres/postgres'],
  ]);
});

test('kinds of activity the ticker has no line for are left out', () => {
  assert.deepEqual(streamEvents([event('GollumEvent', 'me/wiki')]), []);
});

test('the same line is not repeated, and only the newest few are kept', () => {
  const pushes = Array.from({ length: 20 }, (_, index) => event('PushEvent', `me/repo-${index % 10}`));
  const lines = streamEvents(pushes);
  assert.equal(lines.length, 6);
  assert.equal(new Set(lines.map(String)).size, 6);
});

test('anything that is not a list of events gives no lines', () => {
  assert.deepEqual(streamEvents({ message: 'rate limit exceeded' }), []);
});
