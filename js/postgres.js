// A real PostgreSQL (PGlite: Postgres compiled to WebAssembly) running in the visitor's browser,
// seeded with the resume tables. Loaded only when the first query is typed: it is a few megabytes.
// connect(tables) → Promise of run(sql) → { type: 'table', columns, rows } | { type: 'error', text }
(function () {
  const PGLITE_MODULE = 'https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.6.1/dist/index.js';

  // psql's backslash commands are psql features, not SQL, so they are translated here.
  const LIST_TABLES = "select table_name as \"Name\" from information_schema.tables where table_schema = 'public' order by 1";
  const DESCRIBE_TABLE = 'select column_name as "Column", data_type as "Type" from information_schema.columns where table_name = $1 order by ordinal_position';

  function columnType(value) {
    if (Array.isArray(value)) return 'text[]';
    return typeof value === 'number' ? 'integer' : 'text';
  }

  async function seed(database, tables) {
    for (const [name, { rows }] of Object.entries(tables)) {
      const columns = Object.keys(rows[0]);
      await database.exec(`create table ${name} (${columns.map((column) => `"${column}" ${columnType(rows[0][column])}`).join(', ')})`);
      const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
      for (const row of rows) {
        await database.query(`insert into ${name} values (${placeholders})`, columns.map((column) => row[column]));
      }
    }
  }

  const shown = (value) => (value === null ? '' : value);

  async function connect(tables) {
    const { PGlite } = await import(PGLITE_MODULE);
    const database = new PGlite();
    await seed(database, tables);

    return async function run(sql) {
      const describe = sql.match(/^\\d\s+(\w+)/);
      const [statement, values] = describe ? [DESCRIBE_TABLE, [describe[1]]] : [/^\\d/.test(sql) ? LIST_TABLES : sql, []];
      try {
        const { fields, rows } = await database.query(statement, values, { rowMode: 'array' });
        if (describe && rows.length === 0) return { type: 'error', text: `Did not find any relation named "${describe[1]}".` };
        return { type: 'table', columns: fields.map((field) => field.name), rows: rows.map((row) => row.map(shown)) };
      } catch (error) {
        return { type: 'error', text: `ERROR:  ${error.message}` };
      }
    };
  }

  window.ResumePostgres = { connect };
})();
