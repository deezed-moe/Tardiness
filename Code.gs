const ZONE = 'Asia/Kuala_Lumpur';
const RECORD_HEADERS = [
  'Report ID', 'Created At', 'Date', 'Time', 'Prefect', 'Prefect Tingkatan',
  'Student Name', 'Class', 'Drive File ID', 'Drive Link'
];

// Run this once from the Apps Script editor after setting Script Properties.
function authorizeServices() {
  const props = PropertiesService.getScriptProperties();
  SpreadsheetApp.openById(requiredProperty(props, 'LOOKUP_SPREADSHEET_ID')).getSheets();
  SpreadsheetApp.openById(requiredProperty(props, 'RECORDS_SPREADSHEET_ID')).getSheets();
  DriveApp.getFolderById(requiredProperty(props, 'DRIVE_FOLDER_ID')).getName();
}

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const expected = props.getProperty('SHARED_TOKEN');
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!expected || payload.token !== expected) return json({ ok: false, error: 'Unauthorized.' });
    if (payload.action === 'lookups') return json(readLookups(props));
    if (payload.action === 'history') return json(readHistory(props, payload.dorm));
    if (payload.action === 'submit') return json(saveReport(payload, props));
    return json({ ok: false, error: 'Unknown action.' });
  } catch (error) {
    return json({ ok: false, error: String(error.message || error) });
  }
}

function readLookups(props) {
  const id = props.getProperty('LOOKUP_SPREADSHEET_ID');
  if (!id) throw new Error('LOOKUP_SPREADSHEET_ID is not configured.');
  const book = SpreadsheetApp.openById(id);
  const students = [];
  book.getSheets().forEach(sheet => {
    const match = /^Tingkatan\s+(\d+)$/i.exec(sheet.getName().trim());
    if (!match) return;
    const values = sheet.getDataRange().getDisplayValues();
    const columns = findColumns(values, ['NAMA MURID', 'KELAS']);
    if (!columns) return;
    for (let r = columns.headerRow + 1; r < values.length; r++) {
      const name = clean(values[r][columns.map['NAMA MURID']]);
      const className = clean(values[r][columns.map.KELAS]);
      if (name && className) students.push({ name: name, className: className, level: 'Tingkatan ' + match[1] });
    }
  });

  const prefectSheet = book.getSheetByName('Pengawas');
  if (!prefectSheet) throw new Error('The lookup spreadsheet needs a Pengawas tab.');
  const prefectValues = prefectSheet.getDataRange().getDisplayValues();
  const prefectColumns = findColumns(prefectValues, ['NAMA', 'TINGKATAN']);
  if (!prefectColumns) throw new Error('The Pengawas tab needs NAMA and TINGKATAN headers.');
  const prefects = [];
  for (let r = prefectColumns.headerRow + 1; r < prefectValues.length; r++) {
    const name = clean(prefectValues[r][prefectColumns.map.NAMA]);
    const level = clean(prefectValues[r][prefectColumns.map.TINGKATAN]);
    if (name && level) prefects.push({ name: name, level: level });
  }
  return { ok: true, students: students, prefects: prefects };
}

function findColumns(values, required) {
  const limit = Math.min(values.length, 10);
  for (let r = 0; r < limit; r++) {
    const map = {};
    values[r].forEach((value, index) => { map[headerKey(value)] = index; });
    if (required.every(key => Object.prototype.hasOwnProperty.call(map, key))) return { headerRow: r, map: map };
  }
  return null;
}

function readHistory(props, dorm) {
  const sheet = getRecordsSheet(props, dorm);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { ok: true, records: [] };
  const data = sheet.getRange(2, 1, lastRow - 1, RECORD_HEADERS.length).getDisplayValues();
  const records = data.filter(row => row[0] && row[6]).map(row => ({
    reportId: row[0], date: row[2], time: row[3], prefect: row[4], prefectLevel: row[5],
    name: row[6], className: row[7]
  })).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  return { ok: true, records: records.slice(0, 2000) };
}

function saveReport(payload, props) {
  const dorm = String(payload.dorm || '');
  if (!['Aspura', 'Aspuri'].includes(dorm)) throw new Error('Invalid asrama.');
  const date = String(payload.date || '').trim();
  const time = String(payload.time || '').trim();
  const prefects = Array.isArray(payload.prefects) ? payload.prefects : [];
  const prefect = prefects.map(p => clean(p.name)).filter(Boolean).join('; ');
  const prefectLevel = prefects.map(p => clean(p.level)).filter(Boolean).join('; ');
  const students = Array.isArray(payload.students) ? payload.students : [];
  const pdfBase64 = String(payload.pdfBase64 || '');
  if (!validDate(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Invalid date or time.');
  if (!prefects.length || prefects.length > 10 || prefects.some(p => !clean(p.name) || !clean(p.level))) throw new Error('Invalid prefect details.');
  if (students.length < 1 || students.length > 30 || students.some(s => !clean(s.name) || !clean(s.className))) throw new Error('Invalid student list.');
  if (!pdfBase64.startsWith('JVBERi0') || pdfBase64.length > 2500000) throw new Error('Invalid or oversized PDF.');

  const sheet = getRecordsSheet(props, dorm);

  const root = DriveApp.getFolderById(requiredProperty(props, 'DRIVE_FOLDER_ID'));
  const month = date.slice(0, 7);
  const folder = findOrCreateFolder(root, month);
  const safePrefect = prefect.normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 50) || 'Pengawas';
  const fileName = 'Rekod-Lewat-' + dorm + '-' + date + '-' + time.replace(':', '') + '-' + safePrefect + '.pdf';
  const blob = Utilities.newBlob(Utilities.base64Decode(pdfBase64), 'application/pdf', fileName);
  const file = folder.createFile(blob);
  const reportId = Utilities.getUuid();
  const createdAt = new Date();
  const rows = students.map(student => [
    reportId, createdAt, date, time, safeCell(prefect), safeCell(prefectLevel),
    safeCell(clean(student.name)), safeCell(clean(student.className)), file.getId(), file.getUrl()
  ]);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, RECORD_HEADERS.length).setValues(rows); }
  finally { lock.releaseLock(); }
  return { ok: true, reportId: reportId, fileName: fileName };
}

function getRecordsSheet(props, dorm) {
  const spreadsheet = SpreadsheetApp.openById(requiredProperty(props, 'RECORDS_SPREADSHEET_ID'));
  const name = String(dorm || '');
  if (!['Aspura', 'Aspuri'].includes(name)) throw new Error('Invalid asrama.');
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) sheet = spreadsheet.insertSheet(name);
  ensureHeaders(sheet, RECORD_HEADERS);
  return sheet;
}

function ensureHeaders(sheet, headers) {
  if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  else {
    const existingWidth = sheet.getLastColumn();
    if (existingWidth === headers.length - 1) {
      const prior = sheet.getRange(1, 1, 1, existingWidth).getDisplayValues()[0].map(headerKey);
      const expected = headers.slice(0, -1).map(headerKey);
      if (expected.every((value, index) => prior[index] === value)) sheet.getRange(1, headers.length).setValue(headers[headers.length - 1]);
    }
    const current = sheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0].map(headerKey);
    if (headers.some((value, index) => current[index] !== headerKey(value))) throw new Error('The first row of the records tab must contain the expected headers.');
  }
}
function findOrCreateFolder(parent, name) { const found = parent.getFoldersByName(name); return found.hasNext() ? found.next() : parent.createFolder(name); }
function requiredProperty(props, key) { const value = props.getProperty(key); if (!value) throw new Error(key + ' is not configured.'); return value; }
function headerKey(value) { return String(value || '').trim().toLocaleUpperCase().replace(/\s+/g, ' '); }
function clean(value) { return String(value || '').trim().slice(0, 300); }
function safeCell(value) { const text = String(value || ''); return /^[=+\-@\t\r]/.test(text) ? "'" + text : text; }
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parts = value.split('-').map(Number); const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return date.getUTCFullYear() === parts[0] && date.getUTCMonth() === parts[1] - 1 && date.getUTCDate() === parts[2];
}
function json(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
