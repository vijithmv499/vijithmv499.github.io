const test = require('node:test');
const assert = require('node:assert/strict');
const { runQuery } = require('../js/query.js');

const tables = {
  jobs: {
    columns: ['id', 'company', 'tech'],
    rows: [
      { id: 1, company: 'Foradian', tech: ['Ruby on Rails', 'MySQL'], notes: 'hidden by default' },
      { id: 2, company: 'Navi', tech: ['Spring Boot', 'PostgreSQL', 'Apache Kafka'], notes: 'x' },
      { id: 3, company: 'Beskar', tech: ['Python', 'Go', 'PostgreSQL'], notes: 'y' },
    ],
  },
};

const companies = (result) => result.rows.map((row) => row[result.columns.indexOf('company')]);

test('select * returns every row with the table default columns', () => {
  const result = runQuery(tables, 'SELECT * FROM jobs;');
  assert.deepEqual(result.columns, ['id', 'company', 'tech']);
  assert.equal(result.rows.length, 3);
  assert.deepEqual(result.rows[0], [1, 'Foradian', 'Ruby on Rails, MySQL']);
});

test('select named columns returns only those, including non-default ones', () => {
  const result = runQuery(tables, 'select company, notes from jobs');
  assert.deepEqual(result.columns, ['company', 'notes']);
  assert.deepEqual(result.rows[0], ['Foradian', 'hidden by default']);
});

test('where = on text ignores case', () => {
  assert.deepEqual(companies(runQuery(tables, "select * from jobs where company = 'navi'")), ['Navi']);
});

test('where = on a list column matches any member', () => {
  const result = runQuery(tables, "select * from jobs where tech = 'postgresql'");
  assert.deepEqual(companies(result), ['Navi', 'Beskar']);
});

test('where like supports % wildcards', () => {
  assert.deepEqual(companies(runQuery(tables, "select * from jobs where tech like '%kafka%'")), ['Navi']);
  assert.deepEqual(companies(runQuery(tables, "select * from jobs where company like 'b%'")), ['Beskar']);
});

test('where != excludes matches', () => {
  assert.deepEqual(companies(runQuery(tables, "select * from jobs where company != 'Navi'")), ['Foradian', 'Beskar']);
});

test('where compares numbers', () => {
  assert.deepEqual(companies(runQuery(tables, 'select * from jobs where id >= 2')), ['Navi', 'Beskar']);
});

test('where conditions combine with and', () => {
  const result = runQuery(tables, "select * from jobs where tech = 'PostgreSQL' and id > 2");
  assert.deepEqual(companies(result), ['Beskar']);
});

test('order by and limit shape the result', () => {
  const result = runQuery(tables, 'select * from jobs order by id desc limit 2');
  assert.deepEqual(companies(result), ['Beskar', 'Navi']);
});

test('count(*) returns the number of matching rows', () => {
  const result = runQuery(tables, "select count(*) from jobs where tech = 'PostgreSQL'");
  assert.deepEqual(result, { columns: ['count'], rows: [[2]] });
});

test('unknown table reports a missing relation', () => {
  assert.throws(() => runQuery(tables, 'select * from pets'), /relation "pets" does not exist/);
});

test('unknown column reports a missing column', () => {
  assert.throws(() => runQuery(tables, 'select salary from jobs'), /column "salary" does not exist/);
  assert.throws(() => runQuery(tables, "select * from jobs where salary = '1'"), /column "salary" does not exist/);
});

test('anything that is not a select is a syntax error', () => {
  assert.throws(() => runQuery(tables, 'drop table jobs'), /syntax error/);
});
