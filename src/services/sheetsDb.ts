import {
  AcademicYear,
  AppDatabase,
  Classroom,
  GradeLevel,
  HomeroomTeacher,
  MilkRecord,
  MilkStatus,
  Student,
  SystemSettings,
  Teacher,
} from '../types';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
export const DEFAULT_SPREADSHEET_TITLE = 'SchoolMilkDB';

export const SHEET_SCHEMAS: Record<string, string[]> = {
  Settings: ['key', 'value'],
  AcademicYears: ['id', 'name', 'term1Start', 'term1End', 'term2Start', 'term2End', 'isActive'],
  GradeLevels: ['id', 'academicYearId', 'name', 'sortOrder'],
  Classrooms: ['id', 'academicYearId', 'gradeLevelId', 'roomNumber', 'displayName'],
  Teachers: ['id', 'academicYearId', 'orderNo', 'fullName', 'username', 'password'],
  HomeroomTeachers: ['id', 'academicYearId', 'classroomId', 'teacherId'],
  Students: ['id', 'academicYearId', 'orderNo', 'fullName', 'classroomId'],
  MilkRecords: [
    'id',
    'academicYearId',
    'date',
    'classroomId',
    'studentId',
    'status',
    'note',
    'recordedBy',
    'updatedAt',
  ],
};

export const DEFAULT_SETTINGS: SystemSettings = {
  schoolName: '',
  affiliation: '',
  logoUrl: '',
  adminPin: '000000',
  activeAcademicYearId: '',
};

export const EMPTY_DATABASE: AppDatabase = {
  settings: { ...DEFAULT_SETTINGS },
  academicYears: [],
  gradeLevels: [],
  classrooms: [],
  teachers: [],
  homeroomTeachers: [],
  students: [],
  milkRecords: [],
};

export class AuthExpiredError extends Error {
  constructor() {
    super('Google session expired');
    this.name = 'AuthExpiredError';
  }
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return trimmed;
}

async function apiFetch(url: string, accessToken: string, options: RequestInit = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new AuthExpiredError();
  }

  if (!res.ok) {
    let errMsg = `Google API Error (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        errMsg = errBody.error.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(errMsg);
  }

  return res.json();
}

async function ensureSheetStructure(accessToken: string, spreadsheetId: string) {
  const meta = await apiFetch(
    `${SHEETS_API}/${spreadsheetId}?fields=spreadsheetId,properties.title,sheets.properties`,
    accessToken
  );

  const existingTitles = new Set<string>(
    (meta.sheets || []).map((s: { properties?: { title?: string } }) => s.properties?.title || '')
  );

  const missingTabs = Object.keys(SHEET_SCHEMAS).filter((name) => !existingTitles.has(name));

  if (missingTabs.length > 0) {
    await apiFetch(`${SHEETS_API}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: missingTabs.map((title) => ({
          addSheet: { properties: { title } },
        })),
      }),
    });

    await apiFetch(`${SHEETS_API}/${spreadsheetId}/values:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: missingTabs.map((title) => ({
          range: `${title}!A1`,
          values: [
            SHEET_SCHEMAS[title],
            ...(title === 'Settings'
              ? [
                  ['schoolName', ''],
                  ['affiliation', ''],
                  ['logoUrl', ''],
                  ['adminPin', '000000'],
                  ['activeAcademicYearId', ''],
                ]
              : []),
          ],
        })),
      }),
    });
  }

  return {
    spreadsheetId: meta.spreadsheetId as string,
    title: (meta.properties?.title as string) || DEFAULT_SPREADSHEET_TITLE,
  };
}

export async function findOrCreateSpreadsheet(
  accessToken: string,
  preferredSpreadsheetId?: string
): Promise<{ spreadsheetId: string; title: string; isNew: boolean }> {
  if (preferredSpreadsheetId) {
    try {
      const info = await ensureSheetStructure(accessToken, preferredSpreadsheetId);
      return { ...info, isNew: false };
    } catch (err) {
      if (err instanceof AuthExpiredError) throw err;
      // Fallback to creating a new spreadsheet if preferred ID is inaccessible
    }
  }

  // Create new spreadsheet with all required tabs using Google Sheets API only
  const tabNames = Object.keys(SHEET_SCHEMAS);
  const created = await apiFetch(SHEETS_API, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: DEFAULT_SPREADSHEET_TITLE },
      sheets: tabNames.map((title) => ({ properties: { title } })),
    }),
  });

  const newId = created.spreadsheetId as string;

  // Populate headers and default settings (no sample data)
  await apiFetch(`${SHEETS_API}/${newId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: tabNames.map((title) => ({
        range: `${title}!A1`,
        values: [
          SHEET_SCHEMAS[title],
          ...(title === 'Settings'
            ? [
                ['schoolName', ''],
                ['affiliation', ''],
                ['logoUrl', ''],
                ['adminPin', '000000'],
                ['activeAcademicYearId', ''],
              ]
            : []),
        ],
      })),
    }),
  });

  return { spreadsheetId: newId, title: DEFAULT_SPREADSHEET_TITLE, isNew: true };
}

export async function loadAllData(
  accessToken: string,
  spreadsheetId: string
): Promise<AppDatabase> {
  const ranges = [
    'Settings!A1:B100',
    'AcademicYears!A1:G500',
    'GradeLevels!A1:D2000',
    'Classrooms!A1:E5000',
    'Teachers!A1:F5000',
    'HomeroomTeachers!A1:D5000',
    'Students!A1:E30000',
    'MilkRecords!A1:I100000',
  ];
  const query = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
  const res = await apiFetch(`${SHEETS_API}/${spreadsheetId}/values:batchGet?${query}`, accessToken);
  const valueRanges = (res.valueRanges || []) as Array<{ values?: string[][] }>;

  const getRows = (idx: number): string[][] => {
    const vals = valueRanges[idx]?.values || [];
    return vals.length > 1 ? vals.slice(1) : [];
  };

  // 0: Settings
  const settingsMap = new Map<string, string>();
  getRows(0).forEach((row) => {
    if (row[0]) settingsMap.set(String(row[0]), String(row[1] ?? ''));
  });
  const settings: SystemSettings = {
    schoolName: settingsMap.get('schoolName') || '',
    affiliation: settingsMap.get('affiliation') || '',
    logoUrl: settingsMap.get('logoUrl') || '',
    adminPin: settingsMap.get('adminPin') || '000000',
    activeAcademicYearId: settingsMap.get('activeAcademicYearId') || '',
  };

  // 1: AcademicYears
  const academicYears: AcademicYear[] = getRows(1)
    .filter((r) => r[0])
    .map((r) => ({
      id: String(r[0]),
      name: String(r[1] || ''),
      term1Start: String(r[2] || ''),
      term1End: String(r[3] || ''),
      term2Start: String(r[4] || ''),
      term2End: String(r[5] || ''),
      isActive: String(r[6]).toLowerCase() === 'true' || r[0] === settings.activeAcademicYearId,
    }));

  // 2: GradeLevels
  const gradeLevels: GradeLevel[] = getRows(2)
    .filter((r) => r[0])
    .map((r) => ({
      id: String(r[0]),
      academicYearId: String(r[1] || ''),
      name: String(r[2] || ''),
      sortOrder: Number(r[3]) || 0,
    }));

  // 3: Classrooms
  const classrooms: Classroom[] = getRows(3)
    .filter((r) => r[0])
    .map((r) => ({
      id: String(r[0]),
      academicYearId: String(r[1] || ''),
      gradeLevelId: String(r[2] || ''),
      roomNumber: String(r[3] || ''),
      displayName: String(r[4] || ''),
    }));

  // 4: Teachers
  const teachers: Teacher[] = getRows(4)
    .filter((r) => r[0])
    .map((r) => ({
      id: String(r[0]),
      academicYearId: String(r[1] || ''),
      orderNo: Number(r[2]) || 0,
      fullName: String(r[3] || ''),
      username: String(r[4] || ''),
      password: String(r[5] || ''),
    }));

  // 5: HomeroomTeachers
  const homeroomTeachers: HomeroomTeacher[] = getRows(5)
    .filter((r) => r[0])
    .map((r) => ({
      id: String(r[0]),
      academicYearId: String(r[1] || ''),
      classroomId: String(r[2] || ''),
      teacherId: String(r[3] || ''),
    }));

  // 6: Students
  const students: Student[] = getRows(6)
    .filter((r) => r[0])
    .map((r) => ({
      id: String(r[0]),
      academicYearId: String(r[1] || ''),
      orderNo: Number(r[2]) || 0,
      fullName: String(r[3] || ''),
      classroomId: String(r[4] || ''),
    }));

  // 7: MilkRecords
  const milkRecords: MilkRecord[] = getRows(7)
    .filter((r) => r[0])
    .map((r) => ({
      id: String(r[0]),
      academicYearId: String(r[1] || ''),
      date: String(r[2] || ''),
      classroomId: String(r[3] || ''),
      studentId: String(r[4] || ''),
      status: (r[5] as MilkStatus) || 'drank',
      note: String(r[6] || ''),
      recordedBy: String(r[7] || ''),
      updatedAt: String(r[8] || ''),
    }));

  return {
    settings,
    academicYears,
    gradeLevels,
    classrooms,
    teachers,
    homeroomTeachers,
    students,
    milkRecords,
  };
}

async function replaceSheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  rows: (string | number | boolean)[][]
) {
  const headers = SHEET_SCHEMAS[sheetName];
  const allRows = [headers, ...rows.map((r) => r.map((cell) => String(cell ?? '')))];

  await apiFetch(`${SHEETS_API}/${spreadsheetId}/values/${sheetName}!A:Z:clear`, accessToken, {
    method: 'POST',
    body: JSON.stringify({}),
  });

  await apiFetch(
    `${SHEETS_API}/${spreadsheetId}/values/${sheetName}!A1?valueInputOption=RAW`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range: `${sheetName}!A1`,
        values: allRows,
      }),
    }
  );
}

export async function saveSettings(
  accessToken: string,
  spreadsheetId: string,
  settings: SystemSettings
) {
  await replaceSheetValues(accessToken, spreadsheetId, 'Settings', [
    ['schoolName', settings.schoolName],
    ['affiliation', settings.affiliation],
    ['logoUrl', settings.logoUrl],
    ['adminPin', settings.adminPin || '000000'],
    ['activeAcademicYearId', settings.activeAcademicYearId || ''],
  ]);
}

export async function saveAcademicYears(
  accessToken: string,
  spreadsheetId: string,
  items: AcademicYear[]
) {
  await replaceSheetValues(
    accessToken,
    spreadsheetId,
    'AcademicYears',
    items.map((a) => [
      a.id,
      a.name,
      a.term1Start,
      a.term1End,
      a.term2Start,
      a.term2End,
      a.isActive ? 'true' : 'false',
    ])
  );
}

export async function saveGradeLevels(
  accessToken: string,
  spreadsheetId: string,
  items: GradeLevel[]
) {
  await replaceSheetValues(
    accessToken,
    spreadsheetId,
    'GradeLevels',
    items.map((g) => [g.id, g.academicYearId, g.name, g.sortOrder])
  );
}

export async function saveClassrooms(
  accessToken: string,
  spreadsheetId: string,
  items: Classroom[]
) {
  await replaceSheetValues(
    accessToken,
    spreadsheetId,
    'Classrooms',
    items.map((c) => [c.id, c.academicYearId, c.gradeLevelId, c.roomNumber, c.displayName])
  );
}

export async function saveTeachers(
  accessToken: string,
  spreadsheetId: string,
  items: Teacher[]
) {
  await replaceSheetValues(
    accessToken,
    spreadsheetId,
    'Teachers',
    items.map((t) => [t.id, t.academicYearId, t.orderNo, t.fullName, t.username, t.password])
  );
}

export async function saveHomeroomTeachers(
  accessToken: string,
  spreadsheetId: string,
  items: HomeroomTeacher[]
) {
  await replaceSheetValues(
    accessToken,
    spreadsheetId,
    'HomeroomTeachers',
    items.map((h) => [h.id, h.academicYearId, h.classroomId, h.teacherId])
  );
}

export async function saveStudents(
  accessToken: string,
  spreadsheetId: string,
  items: Student[]
) {
  await replaceSheetValues(
    accessToken,
    spreadsheetId,
    'Students',
    items.map((s) => [s.id, s.academicYearId, s.orderNo, s.fullName, s.classroomId])
  );
}

export async function saveMilkRecords(
  accessToken: string,
  spreadsheetId: string,
  items: MilkRecord[]
) {
  await replaceSheetValues(
    accessToken,
    spreadsheetId,
    'MilkRecords',
    items.map((m) => [
      m.id,
      m.academicYearId,
      m.date,
      m.classroomId,
      m.studentId,
      m.status,
      m.note,
      m.recordedBy,
      m.updatedAt,
    ])
  );
}

export async function resetAllDatabase(
  accessToken: string,
  spreadsheetId: string,
  keepAdminPin: string
) {
  const tabsToClear = [
    'AcademicYears',
    'GradeLevels',
    'Classrooms',
    'Teachers',
    'HomeroomTeachers',
    'Students',
    'MilkRecords',
  ];

  await apiFetch(`${SHEETS_API}/${spreadsheetId}/values:batchClear`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      ranges: ['Settings!A:Z', ...tabsToClear.map((t) => `${t}!A:Z`)],
    }),
  });

  await apiFetch(`${SHEETS_API}/${spreadsheetId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: [
        {
          range: 'Settings!A1',
          values: [
            SHEET_SCHEMAS.Settings,
            ['schoolName', ''],
            ['affiliation', ''],
            ['logoUrl', ''],
            ['adminPin', keepAdminPin || '000000'],
            ['activeAcademicYearId', ''],
          ],
        },
        ...tabsToClear.map((t) => ({
          range: `${t}!A1`,
          values: [SHEET_SCHEMAS[t]],
        })),
      ],
    }),
  });
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
