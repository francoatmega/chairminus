'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { explainStatement, statementAt, substituteVariables } = require('../src/shared/tokenizer');

test('Explain uses only the statement under the cursor and preserves quoted semicolons', () => {
  const batch = 'SELECT 1; /* ; */ SELECT $$x;y$$; DELETE FROM orders';
  const current = statementAt(batch, batch.indexOf('x;y'), 'postgres');
  assert.equal(explainStatement(current.text, 'postgres'), 'EXPLAIN (FORMAT JSON) SELECT $$x;y$$');
  assert.equal(explainStatement("# a;\nSELECT ';' AS x; -- done", 'mysql'), "EXPLAIN SELECT ';' AS x");
});

test('Explain accepts plain statements, including writes, and its own history entries', () => {
  const query = 'UPDATE clientes SET saldo = 0 WHERE id = 1';
  for (const [dialect, prefix] of [
    ['postgres', 'EXPLAIN (FORMAT JSON)'],
    ['mysql', 'EXPLAIN'],
    ['sqlite', 'EXPLAIN QUERY PLAN'],
  ]) {
    const plan = prefix + ' ' + query;
    assert.equal(explainStatement(query, dialect), plan);
    assert.equal(explainStatement('explain /* comment */ ' + query, dialect), plan);
    assert.equal(explainStatement(plan + ';', dialect), plan);
  }
  assert.equal(explainStatement('WITH t AS (SELECT 1) SELECT * FROM t', 'mysql'),
    'EXPLAIN WITH t AS (SELECT 1) SELECT * FROM t');
});

test('Explain rejects a batch even when it comes from a variable', () => {
  for (const dialect of ['postgres', 'mysql', 'sqlite']) {
    const sql = substituteVariables('SELECT :value', { value: '1; DELETE FROM clientes' }, 'colon', dialect);
    assert.throws(() => explainStatement(sql, dialect), /single statement/);
    assert.throws(() => explainStatement('/* empty */;', dialect), /single statement/);
  }
});

test('Explain never forwards ANALYZE or unknown options that could execute a statement', () => {
  for (const dialect of ['postgres', 'mysql']) {
    for (const prefix of ['ANALYZE', 'explain AnAlYzE', 'EXPLAIN /* c */ ANALYSE',
      'EXPLAIN (ANALYZE TRUE, FORMAT JSON)', 'EXPLAIN FORMAT=TREE', 'EXPLAIN EXPLAIN ANALYZE']) {
      assert.throws(() => explainStatement(prefix + ' DELETE FROM clientes', dialect), /without EXPLAIN options/);
    }
    assert.equal(explainStatement("SELECT 'ANALYZE'", dialect).endsWith("SELECT 'ANALYZE'"), true);
  }
  assert.equal(explainStatement('EXPLAIN /*!80018 ANALYZE */ SELECT 1', 'mysql'), 'EXPLAIN SELECT 1');
  assert.throws(() => explainStatement('SELECT 1', 'redis'), /not available/);
});
