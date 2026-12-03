const test = require('node:test');
const assert = require('node:assert/strict');
const resume = require('../js/resume-data.js');
const { buildTables } = require('../js/resume-model.js');
const { runCommand } = require('../js/shell.js');

const context = { resume, tables: buildTables(resume), apps: ['terminal', 'skills', 'contact'], now: new Date(2026, 11, 3) };
const run = (input) => runCommand(context, input);

test('help lists the commands a visitor can type', () => {
  const result = run('help');
  assert.equal(result.type, 'text');
  ['resume', 'experience', 'skills', 'metrics', 'contact', 'open', 'clear'].forEach((command) =>
    assert.match(result.text, new RegExp(`\\b${command}\\b`)));
});

test('resume prints who he is and every company, newest first', () => {
  const { type, text } = run('resume');
  assert.equal(type, 'text');
  assert.match(text, /Vijith M V/);
  resume.jobs.forEach((job) => assert.ok(text.includes(job.company), job.company));
  assert.ok(text.indexOf('Equinox Solutions') < text.indexOf('Foradian Technologies'));
});

test('commands ignore case and surrounding spaces', () => {
  assert.deepEqual(run('  RESUME '), run('resume'));
});

test('contact returns each way to reach him', () => {
  const result = run('contact');
  assert.equal(result.type, 'table');
  assert.deepEqual(result.rows.map((row) => row[0]), ['email', 'linkedin', 'github']);
});

test('experience lists jobs newest first', () => {
  const result = run('experience');
  assert.equal(result.type, 'table');
  assert.equal(result.rows[0][result.columns.indexOf('company')], 'Equinox Solutions');
});

test('skills groups skills under their category', () => {
  const { type, text } = run('skills');
  assert.equal(type, 'text');
  assert.match(text, /Languages\n.*Ruby/);
});

test('metrics returns the production numbers', () => {
  assert.equal(run('metrics').rows.length, resume.metrics.length);
});

test('open launches a desktop app by name', () => {
  assert.deepEqual(run('open skills'), { type: 'open', app: 'skills' });
});

test('open rejects an app that does not exist, naming the ones that do', () => {
  const result = run('open paint');
  assert.equal(result.type, 'error');
  assert.match(result.text, /terminal, skills, contact/);
});

test('clear asks the terminal to clear itself', () => {
  assert.deepEqual(run('clear'), { type: 'clear' });
});

test('a select statement is run as SQL over the resume', () => {
  const result = run("select company from experience where company like 'navi%'");
  assert.equal(result.type, 'table');
  assert.deepEqual(result.columns, ['company']);
  assert.deepEqual(result.rows, [['Navi Technologies']]);
});

test('a failing select reports the database error', () => {
  const result = run('select * from pets');
  assert.equal(result.type, 'error');
  assert.equal(result.text, 'ERROR:  relation "pets" does not exist');
});

test('anything else is an unknown command that points to help', () => {
  const result = run('make coffee');
  assert.equal(result.type, 'error');
  assert.match(result.text, /command not found: make.*help/);
});

test('SQL is marked so the desktop can send it to the real database', () => {
  assert.equal(run('select * from metrics').sql, 'select * from metrics');
  assert.equal(run('WITH x AS (select 1) select * from x').sql, 'WITH x AS (select 1) select * from x');
  assert.equal(run('\\dt').sql, '\\dt');
  assert.equal(run('help').sql, undefined);
});

test('dropping the experience table is refused: a career is append-only', () => {
  const result = run('DROP TABLE experience;');
  assert.equal(result.type, 'error');
  assert.match(result.text, /permission denied: 13 years is append-only/);
  assert.equal(result.sql, undefined);
});

test('every statement that would change the resume is refused', () => {
  ['delete from projects', 'update metrics set value = 0', 'truncate skills', 'insert into skills values (1)', 'alter table contact drop column value']
    .forEach((statement) => assert.match(run(statement).text, /permission denied/, statement));
});

test('explaining a query on vijith prints a query plan about him', () => {
  const result = run('EXPLAIN SELECT * FROM vijith');
  assert.equal(result.type, 'text');
  assert.match(result.text, /Seq Scan on vijith/);
  assert.match(result.text, /13 years/);
  assert.equal(result.sql, undefined);
});

test('sudo is refused', () => {
  assert.match(run('sudo rm -rf /').text, /not in the sudoers file/);
});
