// A tiny read-only SQL dialect for the resume terminal:
//   SELECT <cols | * | count(*)> FROM <table>
//     [WHERE col <op> value [AND ...]] [ORDER BY col [ASC|DESC]] [LIMIT n]
(function (root) {
  const SELECT_SHAPE =
    /^select\s+(.+?)\s+from\s+(\w+)(?:\s+where\s+(.+?))?(?:\s+order\s+by\s+(\w+)(?:\s+(asc|desc))?)?(?:\s+limit\s+(\d+))?$/i;
  const CONDITION_SHAPE = /^(\w+)\s*(!=|<>|>=|<=|=|>|<|\s+i?like\s+)\s*(?:'([^']*)'|(-?\d+(?:\.\d+)?))$/i;

  function runQuery(tables, input) {
    const sql = input.trim().replace(/;+\s*$/, '');
    const parts = SELECT_SHAPE.exec(sql);
    if (!parts) throw new Error(`syntax error at or near "${sql.split(/\s+/)[0] || ''}"`);
    const [, selection, tableName, where, orderColumn, direction, limit] = parts;

    const table = tables[tableName.toLowerCase()];
    if (!table) throw new Error(`relation "${tableName}" does not exist`);
    const knownColumns = Object.keys(table.rows[0] || {});
    const requireColumn = (name) => {
      const column = name.toLowerCase();
      if (!knownColumns.includes(column)) throw new Error(`column "${name}" does not exist`);
      return column;
    };

    let rows = table.rows;
    if (where) {
      const matchers = where.split(/\s+and\s+/i).map((text) => conditionMatcher(text, requireColumn));
      rows = rows.filter((row) => matchers.every((matches) => matches(row)));
    }
    if (/^count\(\s*\*\s*\)$/i.test(selection.trim())) return { columns: ['count'], rows: [[rows.length]] };

    if (orderColumn) {
      const column = requireColumn(orderColumn);
      const sign = (direction || 'asc').toLowerCase() === 'desc' ? -1 : 1;
      rows = [...rows].sort((a, b) => sign * compare(a[column], b[column]));
    }
    if (limit) rows = rows.slice(0, Number(limit));

    const columns = selection.trim() === '*' ? table.columns : selection.split(',').map((name) => requireColumn(name.trim()));
    return { columns, rows: rows.map((row) => columns.map((column) => display(row[column]))) };
  }

  function conditionMatcher(text, requireColumn) {
    const parts = CONDITION_SHAPE.exec(text.trim());
    if (!parts) throw new Error(`syntax error at or near "${text.trim()}"`);
    const column = requireColumn(parts[1]);
    const operator = parts[2].trim().toLowerCase();
    const expected = parts[3] !== undefined ? parts[3] : Number(parts[4]);
    const test = valueTest(operator, expected);
    // A list column (e.g. tech) matches when any member does, or the joined text does.
    return (row) => {
      const actual = row[column];
      const matched = Array.isArray(actual) ? actual.some(test) || test(display(actual)) : test(actual);
      return operator === '!=' || operator === '<>' ? !matched : matched;
    };
  }

  function valueTest(operator, expected) {
    if (operator === 'like' || operator === 'ilike') {
      const pattern = String(expected).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
      const shape = new RegExp(`^${pattern}$`, 'i');
      return (actual) => shape.test(String(actual));
    }
    if (operator === '=' || operator === '!=' || operator === '<>') return (actual) => compare(actual, expected) === 0;
    const accepts = { '>': (c) => c > 0, '<': (c) => c < 0, '>=': (c) => c >= 0, '<=': (c) => c <= 0 }[operator];
    return (actual) => accepts(compare(actual, expected));
  }

  function compare(a, b) {
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).toLowerCase().localeCompare(String(b).toLowerCase());
  }

  function display(value) {
    return Array.isArray(value) ? value.join(', ') : value;
  }

  const api = { runQuery };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ResumeQuery = api;
})(typeof window !== 'undefined' ? window : globalThis);
