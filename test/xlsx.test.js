'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { openWorkbook } = require('@jetstreamapp/simple-excel');
const { exportRows, exportTable } = require('../src/main/transfer');

async function destination(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chairminus-xlsx-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  return { format: 'xlsx', filePath: path.join(dir, 'out.xlsx') };
}

async function readRows({ filePath }) {
  const book = await openWorkbook(await fs.readFile(filePath), { dates: 'utc' });
  try {
    assert.equal(book.sheets.length, 1);
    return await Array.fromAsync(book.sheet(0).rows({ blankRows: true }));
  } finally {
    await book.close();
  }
}

test('XLSX result keeps typed numbers, dates and booleans, but never runs cell text as a formula', async (t) => {
  const out = await destination(t);
  const names = ['Item', 'Price', 'Day', 'Time', 'Paid', 'Note', 'Code'];
  const types = ['text', 'numeric', 'date', 'timestamptz', 'bool', 'text', 'text'];
  const rows = [
    ['Café & chá 🍎', '12.50', '2024-02-29', '2024-02-29 15:00:00-03', true, null, '00123'],
    ['=2+2', 0, '2024-02-30', '2024-02-29 18:00:00', false, '', '2024-02-29'],
  ];
  assert.deepEqual(await exportRows({ ...out, names, types, rows }), { rows: 2 });
  const date = new Date('2024-02-29');
  const time = new Date('2024-02-29T18:00:00Z');
  assert.deepEqual(await readRows(out), [
    names,
    ['Café & chá 🍎', 12.5, date, time, true, null, '00123'],
    ['=2+2', 0, '2024-02-30', time, false, '', '2024-02-29'],
  ]);
});

test('XLSX preserves exact decimals, large integers, binary values and expressions as text', async (t) => {
  const out = await destination(t);
  const names = ['amount', 'id', 'payload', 'pending'];
  const types = ['newdecimal', 'int8', 'bytea', 'timestamp'];
  const rows = [['0.1234567890123456', '9223372036854775807', { __bin: 'ff' }, { __expr: 'NOW()' }]];
  await exportRows({ ...out, names, types, rows });
  assert.deepEqual(await readRows(out), [names, ['0.1234567890123456', '9223372036854775807', '0xff', 'NOW()']]);
});

test('XLSX table writes one header, matching types to visible columns across pages', async (t) => {
  const out = await destination(t);
  const fields = [{ name: 'id', type: 'int4' }, { name: 'secret', type: 'text' }, { name: 'day', type: 'date' }];
  const driver = {
    sql: true,
    describeTable: async () => ({ columns: fields }),
    async *pages() {
      yield { fields, rows: [['1', 'hidden', '2024-02-29']] };
      yield { fields, rows: [['2', 'hidden', null]] };
    },
  };
  const result = await exportTable({ op: (fn) => fn(driver) }, { ...out, columnNames: ['day', 'id'] }, () => {});
  assert.equal(result.rows, 2);
  assert.deepEqual(await readRows(out), [['day', 'id'], [new Date('2024-02-29'), 1], [null, 2]]);
});

test('XLSX empty results retain their column names', async (t) => {
  const out = await destination(t);
  await exportRows({ ...out, names: ['id'], rows: [] });
  assert.deepEqual(await readRows(out), [['id']]);
});

test('XLSX empty tables can get their header from the table description', async (t) => {
  const out = await destination(t);
  const driver = {
    sql: true,
    describeTable: async () => ({ columns: [{ name: 'id' }, { name: 'name' }] }),
    async *pages() {},
  };
  const result = await exportTable({ op: (fn) => fn(driver) }, out);
  assert.equal(result.rows, 0);
  assert.deepEqual(await readRows(out), [['id', 'name']]);
});

test('cancelled XLSX export preserves the previous file and removes partial output', async (t) => {
  const out = await destination(t);
  await fs.writeFile(out.filePath, 'previous');
  const session = { cancelled: false };
  const req = { ...out, names: ['id'], rows: Array.from({ length: 2001 }, (_, i) => [i]) };
  await assert.rejects(exportRows(req, session, () => { session.cancelled = true; }), /Cancelled/);
  assert.equal(await fs.readFile(out.filePath, 'utf8'), 'previous');
  assert.deepEqual(await fs.readdir(path.dirname(out.filePath)), ['out.xlsx']);
});

test('XLSX and CSV align missing document fields, JSON still exports whole documents', async (t) => {
  const out = await destination(t);
  const columns = [{ name: 'id', type: 'int' }, { name: 'day', type: 'date' }];
  const driver = {
    sql: false,
    describeTable: async () => ({ columns }),
    async *pages() {
      yield { fields: columns, rows: [[1, '2024-02-29']], docs: [{ id: 1, day: '2024-02-29' }] };
      yield { fields: [columns[0]], rows: [[2]], docs: [{ id: 2, extra: { value: true } }] };
    },
  };
  const save = (format) => exportTable({ op: (fn) => fn(driver) }, { ...out, format }, () => {});
  await save('xlsx');
  assert.deepEqual(await readRows(out), [['id', 'day'], [1, new Date('2024-02-29')], [2]]);
  await save('csv');
  assert.equal(await fs.readFile(out.filePath, 'utf8'), 'id,day\n1,2024-02-29\n2,\n');
  await save('json');
  assert.deepEqual(JSON.parse(await fs.readFile(out.filePath, 'utf8')), [{ id: 1, day: '2024-02-29' }, { id: 2, extra: { value: true } }]);
});

test('XLSX reports oversized cells without leaving an unreadable file', async (t) => {
  const out = await destination(t);
  await assert.rejects(exportRows({ ...out, names: ['note'], rows: [['x'.repeat(32768)]] }), { code: 'CELL_TOO_LONG' });
  assert.deepEqual(await fs.readdir(path.dirname(out.filePath)), []);
});
