export function buildAppsScriptCode(spreadsheetId: string): string {
  return `const SPREADSHEET_ID = '${spreadsheetId}';

const SCHEMAS = {
  Settings: ['key', 'value'],
  AcademicYears: ['id', 'name', 'term1Start', 'term1End', 'term2Start', 'term2End', 'isActive'],
  GradeLevels: ['id', 'academicYearId', 'name', 'sortOrder'],
  Classrooms: ['id', 'academicYearId', 'gradeLevelId', 'roomNumber', 'displayName'],
  Teachers: ['id', 'academicYearId', 'orderNo', 'fullName', 'username', 'password'],
  HomeroomTeachers: ['id', 'academicYearId', 'classroomId', 'teacherId'],
  Students: ['id', 'academicYearId', 'orderNo', 'fullName', 'classroomId'],
  MilkRecords: ['id', 'academicYearId', 'date', 'classroomId', 'studentId', 'status', 'note', 'recordedBy', 'updatedAt']
};

function ensureStructure(ss) {
  Object.keys(SCHEMAS).forEach(function(name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.getRange(1, 1, 1, SCHEMAS[name].length).setValues([SCHEMAS[name]]);
      if (name === 'Settings') {
        sheet.getRange(2, 1, 6, 2).setValues([
          ['schoolName', ''],
          ['affiliation', ''],
          ['logoUrl', ''],
          ['adminPin', '000000'],
          ['activeAcademicYearId', ''],
          ['gasWebAppUrl', '']
        ]);
      }
    } else if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, SCHEMAS[name].length).setValues([SCHEMAS[name]]);
    }
  });
}

function readSheetRows(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var values = sheet.getDataRange().getValues();
  return values.slice(1).map(function(row) {
    return row.map(function(cell) {
      if (cell instanceof Date) {
        return Utilities.formatDate(cell, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
      }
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
    return jsonOutput({ ok: true, data: result });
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
      sheet.clearContents();
      var headers = SCHEMAS[payload.sheetName];
      var rows = [headers].concat(payload.rows || []);
      if (rows.length > 0) {
        sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
      }
      return jsonOutput({ ok: true });
    }

    if (payload.action === 'resetAll') {
      Object.keys(SCHEMAS).forEach(function(name) {
        var sheet = ss.getSheetByName(name);
        sheet.clearContents();
        var headers = SCHEMAS[name];
        if (name === 'Settings') {
          var initRows = [
            headers,
            ['schoolName', ''],
            ['affiliation', ''],
            ['logoUrl', ''],
            ['adminPin', payload.keepAdminPin || '000000'],
            ['activeAcademicYearId', '']
          ];
          sheet.getRange(1, 1, initRows.length, 2).setValues(initRows);
        } else {
          sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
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
