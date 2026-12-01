export const DEFAULT_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbx3LQ0daGre0aA17o8Oy-kkhHS1Y8pPMt_bmqWKccWavE5Vb4CnnG60OsRlSf_dzjPS/exec';

export function buildAppsScriptCode(
  spreadsheetId: string,
  webAppUrl: string = DEFAULT_GAS_WEBAPP_URL
): string {
  return `const SPREADSHEET_ID = '${spreadsheetId}';
const WEBAPP_URL = '${webAppUrl}';

const SCHEMAS = {
  Settings: ['key', 'value'],
  AcademicYears: ['id', 'name', 'term1Start', 'term1End', 'term2Start', 'term2End', 'isActive'],
  GradeLevels: ['id', 'academicYearId', 'name', 'sortOrder'],
  Classrooms: ['id', 'academicYearId', 'gradeLevelId', 'roomNumber', 'displayName', 'sortOrder'],
  Teachers: ['id', 'academicYearId', 'orderNo', 'fullName', 'username', 'password', 'isStaff'],
  HomeroomTeachers: ['id', 'academicYearId', 'classroomId', 'teacherId'],
  Students: ['id', 'academicYearId', 'orderNo', 'fullName', 'classroomId'],
  MilkRecords: ['id', 'academicYearId', 'date', 'classroomId', 'studentId', 'status', 'note', 'recordedBy', 'updatedAt'],
  Holidays: ['id', 'academicYearId', 'date', 'name']
};

function writeRowsAsText(sheet, rows) {
  sheet.clearContents();
  if (!rows || rows.length === 0) return;
  var numRows = rows.length;
  var numCols = rows.reduce(function(max, r) { return Math.max(max, r.length); }, 0);
  var textRows = rows.map(function(row) {
    var out = [];
    for (var i = 0; i < numCols; i++) {
      var cell = row[i];
      out.push(cell === null || cell === undefined ? '' : String(cell));
    }
    return out;
  });
  var range = sheet.getRange(1, 1, numRows, numCols);
  range.setNumberFormat('@');
  range.setValues(textRows);
}

function ensureStructure(ss) {
  Object.keys(SCHEMAS).forEach(function(name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      if (name === 'Settings') {
        writeRowsAsText(sheet, [
          SCHEMAS[name],
          ['schoolName', ''],
          ['affiliation', ''],
          ['directorName', ''],
          ['logoUrl', ''],
          ['adminPin', '000000'],
          ['activeAcademicYearId', ''],
          ['gasWebAppUrl', WEBAPP_URL]
        ]);
      } else {
        writeRowsAsText(sheet, [SCHEMAS[name]]);
      }
    } else if (sheet.getLastRow() === 0) {
      if (name === 'Settings') {
        writeRowsAsText(sheet, [
          SCHEMAS[name],
          ['schoolName', ''],
          ['affiliation', ''],
          ['directorName', ''],
          ['logoUrl', ''],
          ['adminPin', '000000'],
          ['activeAcademicYearId', ''],
          ['gasWebAppUrl', WEBAPP_URL]
        ]);
      } else {
        writeRowsAsText(sheet, [SCHEMAS[name]]);
      }
    }
  });
}

function readSheetRows(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var values = sheet.getDataRange().getDisplayValues();
  return values.slice(1).map(function(row) {
    return row.map(function(cell) {
      return String(cell === null || cell === undefined ? '' : cell);
    });
  });
}

function jsonOutput(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    ensureStructure(ss);
    var result = {};
    Object.keys(SCHEMAS).forEach(function(name) {
      result[name] = readSheetRows(ss, name);
    });
    return jsonOutput({ ok: true, webAppUrl: WEBAPP_URL, data: result });
  } catch (err) {
    return jsonOutput({ ok: false, error: err.message });
  }
}

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents || '{}');
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    ensureStructure(ss);

    if (payload.action === 'replaceSheet' && payload.sheetName && SCHEMAS[payload.sheetName]) {
      var sheet = ss.getSheetByName(payload.sheetName);
      var headers = SCHEMAS[payload.sheetName];
      var rows = [headers].concat(payload.rows || []);
      writeRowsAsText(sheet, rows);
      return jsonOutput({ ok: true });
    }

    if (payload.action === 'resetAll') {
      Object.keys(SCHEMAS).forEach(function(name) {
        var sheet = ss.getSheetByName(name);
        var headers = SCHEMAS[name];
        if (name === 'Settings') {
          writeRowsAsText(sheet, [
            headers,
            ['schoolName', ''],
            ['affiliation', ''],
            ['directorName', ''],
            ['logoUrl', ''],
            ['adminPin', payload.keepAdminPin || '000000'],
            ['activeAcademicYearId', ''],
            ['gasWebAppUrl', WEBAPP_URL]
          ]);
        } else {
          writeRowsAsText(sheet, [headers]);
        }
      });
      return jsonOutput({ ok: true });
    }

    return jsonOutput({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return jsonOutput({ ok: false, error: err.message });
  }
}`;
}
