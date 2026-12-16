'use strict';
const { displayValue, isNumericType } = require('../shared/dialect');

const DATE_TYPE = /^(date|datetime|localdatetime|timestamp|timestamptz|date_nanos)\b/i;
const ISO_DATE = /^(\d{4}-\d\d-\d\d)(?:[ T](\d\d:\d\d:\d\d(?:\.\d+)?)(Z|[+-]\d\d(?::?\d\d)?)?)?$/;
const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

// An Excel date has no time zone. Preserve wall time for unzoned SQL values and
// use UTC for explicit offsets, including PostgreSQL's short offsets (+02).
function excelDate(text) {
  const match = ISO_DATE.exec(text);
  if (!match) return null;
  const [, day, time = '00:00:00', zone = 'Z'] = match;
  const calendar = new Date(day);
  if (!Number.isFinite(+calendar) || calendar.toISOString().slice(0, 10) !== day) return null;
  const date = new Date(`${day}T${time}${zone.length === 3 ? zone + ':00' : zone}`);
  return date.getUTCFullYear() >= 1900 && date.getUTCFullYear() <= 9999 ? date : null;
}

function cell(value, type) {
  if (value == null || typeof value === 'boolean') return value;
  if (value instanceof Date) return value;
  if (typeof value === 'number') {
    return Number.isFinite(value) && (!Number.isInteger(value) || Math.abs(value) < 1e15) ? value : String(value);
  }
  const text = displayValue(value);
  if (typeof value !== 'string') return text;
  if (DATE_TYPE.test(type)) return excelDate(text) || text;
  // PostgreSQL returns numbers as strings. Excel only keeps 15 significant
  // digits, so leave larger identifiers and high-precision decimals as text.
  if (isNumericType(type) && NUMBER.test(text)) {
    const digits = text.split(/e/i)[0].replace(/[-+.]/g, '').replace(/^0+/, '');
    const n = Number(text);
    if (digits.length <= 15 && Number.isFinite(n) && (n !== 0 || !digits)) return n;
  }
  return text;
}

// Widths must be set before streaming the first row. Sample only the first page
// and leave room for timestamps, which Calc otherwise displays as ###.
function columns(names, types, rows) {
  const sample = rows.slice(0, 100);
  return names.map((name, i) => {
    let width = Math.max(name.length + 3, DATE_TYPE.test(types[i]) ? 24 : 10);
    for (const row of sample) width = Math.max(width, displayValue(row[i]).length + 3);
    return { width: Math.min(width, 48) };
  });
}

async function writeXlsx(filePath, pages, session, progress) {
  const { createWorkbookWriter, toFile } = require('@jetstreamapp/simple-excel/node');
  // toFile streams to a temporary file and only replaces the target on close.
  const book = createWorkbookWriter(toFile(filePath), { dates: 'utc', cellOverflow: 'throw' });
  const dateOnly = book.registerStyle({ numFmt: 'yyyy-mm-dd' });
  let sheet;
  let total = 0;
  try {
    for await (const { names, types = [], rows } of pages) {
      if (!sheet) {
        sheet = book.addSheet('Data', { header: names, columns: columns(names, types, rows), freeze: { rows: 1 } });
      }
      for (const row of rows) {
        if (session?.cancelled) throw new Error('Cancelled');
        const values = row.map((value, i) => cell(value, types[i]));
        // The default Date format includes a time, even for plain SQL dates.
        const styles = values.map((v, i) => v instanceof Date && row[i].length === 10 ? dateOnly : undefined);
        await sheet.writeRow(values, styles);
        total++;
        if (total % 2000 === 0) progress?.({ rows: total });
      }
      if (total % 2000 !== 0) progress?.({ rows: total });
    }
    await sheet.close();
    if (session?.cancelled) throw new Error('Cancelled');
    await book.close();
    return { rows: total };
  } catch (err) {
    await book.abort(err);
    throw err;
  }
}

module.exports = { writeXlsx };
