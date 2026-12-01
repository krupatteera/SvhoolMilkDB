import {
  AcademicYear,
  AppDatabase,
  Classroom,
  GradeLevel,
  Holiday,
  HomeroomTeacher,
  MilkRecord,
  MilkStatus,
  Student,
  SystemSettings,
  Teacher,
} from '../types';

export const DEFAULT_SPREADSHEET_ID = '1GZ-FXepC4BKDHtuQs3zBCfquWgYR4mc39hIQPs3fnFw';
export const DEFAULT_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbx3LQ0daGre0aA17o8Oy-kkhHS1Y8pPMt_bmqWKccWavE5Vb4CnnG60OsRlSf_dzjPS/exec';
const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

export type DbConnectionMode = 'api' | 'gas' | 'oauth' | 'public-ro' | 'disconnected';

export interface DbConnectionContext {
  mode: DbConnectionMode;
  spreadsheetId: string;
  accessToken?: string | null;
  gasUrl?: string;
}

export const SHEET_SCHEMAS: Record<string, string[]> = {
  Settings: ['key', 'value'],
  AcademicYears: ['id', 'name', 'term1Start', 'term1End', 'term2Start', 'term2End', 'isActive'],
  GradeLevels: ['id', 'academicYearId', 'name', 'sortOrder'],
  Classrooms: ['id', 'academicYearId', 'gradeLevelId', 'roomNumber', 'displayName', 'sortOrder'],
  Teachers: ['id', 'academicYearId', 'orderNo', 'fullName', 'username', 'password', 'isStaff'],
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
  Holidays: ['id', 'academicYearId', 'date', 'name'],
};

export const DEFAULT_SETTINGS: SystemSettings = {
  schoolName: '',
  affiliation: '',
  directorName: '',
  logoUrl: '',
  adminPin: '000000',
  activeAcademicYearId: '',
  gasWebAppUrl: '',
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
  holidays: [],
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

function parseRowsMapToDatabase(rowsMap: Record<string, string[][]>): AppDatabase {
  const settingsMap = new Map<string, string>();
  (rowsMap.Settings || []).forEach((row) => {
    if (row[0]) settingsMap.set(String(row[0]), String(row[1] ?? ''));
  });

  const rawPin = settingsMap.get('adminPin') || '';
  const normalizedPin = /^\d{6}$/.test(rawPin) ? rawPin : rawPin === '0' || !rawPin ? '000000' : rawPin;

  const settings: SystemSettings = {
    schoolName: settingsMap.get('schoolName') || '',
    affiliation: settingsMap.get('affiliation') || '',
    directorName: settingsMap.get('directorName') || '',
    logoUrl: settingsMap.get('logoUrl') || '',
    adminPin: normalizedPin,
    activeAcademicYearId: settingsMap.get('activeAcademicYearId') || '',
    gasWebAppUrl: settingsMap.get('gasWebAppUrl') || DEFAULT_GAS_WEBAPP_URL,
  };

  const academicYears: AcademicYear[] = (rowsMap.AcademicYears || [])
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

  const gradeLevels: GradeLevel[] = (rowsMap.GradeLevels || [])
    .filter((r) => r[0])
    .map((r) => ({
      id: String(r[0]),
      academicYearId: String(r[1] || ''),
      name: String(r[2] || ''),
      sortOrder: Number(r[3]) || 0,
    }));

  const classrooms: Classroom[] = (rowsMap.Classrooms || [])
    .filter((r) => r[0])
    .map((r) => ({
      id: String(r[0]),
      academicYearId: String(r[1] || ''),
      gradeLevelId: String(r[2] || ''),
      roomNumber: String(r[3] || ''),
      displayName: String(r[4] || ''),
      sortOrder: Number(r[5]) || 0,
    }));

  const teachers: Teacher[] = (rowsMap.Teachers || [])
    .filter((r) => r[0])
    .map((r) => {
      const staffStr = String(r[6] || '').trim().toLowerCase();
      return {
        id: String(r[0]),
        academicYearId: String(r[1] || ''),
        orderNo: Number(r[2]) || 0,
        fullName: String(r[3] || ''),
        username: String(r[4] || ''),
        password: String(r[5] || ''),
        isStaff: staffStr === 'true' || staffStr === '1' || staffStr === 'ใช่',
      };
    });

  const homeroomTeachers: HomeroomTeacher[] = (rowsMap.HomeroomTeachers || [])
    .filter((r) => r[0])
    .map((r) => ({
      id: String(r[0]),
      academicYearId: String(r[1] || ''),
      classroomId: String(r[2] || ''),
      teacherId: String(r[3] || ''),
    }));

  const students: Student[] = (rowsMap.Students || [])
    .filter((r) => r[0])
    .map((r) => ({
      id: String(r[0]),
      academicYearId: String(r[1] || ''),
      orderNo: Number(r[2]) || 0,
      fullName: String(r[3] || ''),
      classroomId: String(r[4] || ''),
    }));

  const milkRecords: MilkRecord[] = (rowsMap.MilkRecords || [])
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

  const holidays: Holiday[] = (rowsMap.Holidays || [])
    .filter((r) => r[0])
    .map((r) => ({
      id: String(r[0]),
      academicYearId: String(r[1] || ''),
      date: String(r[2] || ''),
      name: String(r[3] || ''),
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
    holidays,
  };
}

// --- Direct HTTP helpers for Google Sheets API (OAuth) ---
async function oauthFetch(url: string, accessToken: string, options: RequestInit = {}) {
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
    let errMsg = `Google Sheets API Error (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) errMsg = errBody.error.message;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  return res.json();
}

async function ensureSheetStructureOAuth(accessToken: string, spreadsheetId: string) {
  const meta = await oauthFetch(
    `${SHEETS_API}/${spreadsheetId}?fields=spreadsheetId,properties.title,sheets.properties`,
    accessToken
  );

  const existingTitles = new Set<string>(
    (meta.sheets || []).map((s: { properties?: { title?: string } }) => s.properties?.title || '')
  );

  const missingTabs = Object.keys(SHEET_SCHEMAS).filter((name) => !existingTitles.has(name));

  if (missingTabs.length > 0) {
    await oauthFetch(`${SHEETS_API}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: missingTabs.map((title) => ({
          addSheet: { properties: { title } },
        })),
      }),
    });

    await oauthFetch(`${SHEETS_API}/${spreadsheetId}/values:batchUpdate`, accessToken, {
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
                  ['directorName', ''],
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
}

// --- Vercel /api/sheets backend helpers ---
export async function checkServerApiStatus(): Promise<{
  configured: boolean;
  spreadsheetId: string;
} | null> {
  try {
    const res = await fetch('/api/sheets?action=status');
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    return (await res.json()) as { configured: boolean; spreadsheetId: string };
  } catch {
    return null;
  }
}

async function ensureSheetStructureServerApi(spreadsheetId: string) {
  const metaRes = await fetch(
    `/api/sheets?action=meta&spreadsheetId=${encodeURIComponent(spreadsheetId)}`
  );
  if (!metaRes.ok) {
    const err = await metaRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || err?.error || 'ไม่สามารถเข้าถึง Google Sheets ผ่านเซิร์ฟเวอร์ได้');
  }
  const meta = (await metaRes.json()) as {
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const existingTitles = new Set<string>(
    (meta.sheets || []).map((s) => s.properties?.title || '')
  );
  const missingTabs = Object.keys(SHEET_SCHEMAS).filter((name) => !existingTitles.has(name));

  if (missingTabs.length > 0) {
    await fetch('/api/sheets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'batchUpdateStructure',
        spreadsheetId,
        requests: missingTabs.map((title) => ({ addSheet: { properties: { title } } })),
      }),
    });

    await fetch('/api/sheets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'batchUpdateValues',
        spreadsheetId,
        data: missingTabs.map((title) => ({
          range: `${title}!A1`,
          values: [
            SHEET_SCHEMAS[title],
            ...(title === 'Settings'
              ? [
                  ['schoolName', ''],
                  ['affiliation', ''],
                  ['directorName', ''],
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
}

// --- Public Read-Only GViz fallback (no Firebase, no OAuth needed if sheet is shared as Viewer) ---
async function readGvizTab(spreadsheetId: string, sheetName: string): Promise<string[][]> {
  const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(
    sheetName
  )}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GViz HTTP ${res.status}`);
  const text = await res.text();
  const match = text.match(/setResponse\(([\s\S]*)\);?\s*$/);
  if (!match) throw new Error('Sheet is not publicly readable');
  const parsed = JSON.parse(match[1]) as {
    status?: string;
    table?: {
      rows?: Array<{ c?: Array<{ v?: unknown; f?: string } | null> }>;
    };
  };
  if (parsed.status === 'error') {
    throw new Error(`Tab ${sheetName} not found`);
  }
  const rows = parsed.table?.rows || [];
  return rows.map((r) =>
    (r.c || []).map((cell) => {
      if (!cell || cell.v === null || cell.v === undefined) return '';
      return String(cell.v);
    })
  );
}

export async function tryPublicReadSpreadsheet(spreadsheetId: string): Promise<AppDatabase | null> {
  try {
    const tabNames = Object.keys(SHEET_SCHEMAS);
    const results = await Promise.all(
      tabNames.map(async (name) => {
        try {
          const rows = await readGvizTab(spreadsheetId, name);
          return [name, rows] as const;
        } catch {
          return [name, [] as string[][]] as const;
        }
      })
    );
    const rowsMap: Record<string, string[][]> = {};
    let hasAnyRow = false;
    results.forEach(([name, rows]) => {
      rowsMap[name] = rows;
      if (rows.length > 0) hasAnyRow = true;
    });
    if (!hasAnyRow) return null;
    return parseRowsMapToDatabase(rowsMap);
  } catch {
    return null;
  }
}

// --- Unified Load & Save ---
export async function loadDatabase(ctx: DbConnectionContext): Promise<AppDatabase> {
  const tabNames = Object.keys(SHEET_SCHEMAS);

  if (ctx.mode === 'gas' && ctx.gasUrl) {
    const sep = ctx.gasUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${ctx.gasUrl}${sep}action=loadAll&t=${Date.now()}`);
    if (!res.ok) throw new Error(`Apps Script HTTP ${res.status}`);
    const json = (await res.json()) as {
      ok: boolean;
      data?: Record<string, string[][]>;
      error?: string;
    };
    if (!json.ok || !json.data) {
      throw new Error(json.error || 'ไม่สามารถอ่านข้อมูลจาก Google Apps Script ได้');
    }
    return parseRowsMapToDatabase(json.data);
  }

  if (ctx.mode === 'api') {
    await ensureSheetStructureServerApi(ctx.spreadsheetId);
    const ranges = [
      'Settings!A1:B100',
      'AcademicYears!A1:G500',
      'GradeLevels!A1:D2000',
      'Classrooms!A1:F5000',
      'Teachers!A1:G5000',
      'HomeroomTeachers!A1:D5000',
      'Students!A1:E30000',
      'MilkRecords!A1:I100000',
      'Holidays!A1:D5000',
    ];
    const qs = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
    const res = await fetch(
      `/api/sheets?action=batchGet&spreadsheetId=${encodeURIComponent(ctx.spreadsheetId)}&${qs}`
    );
    if (!res.ok) throw new Error('ไม่สามารถโหลดข้อมูลผ่าน API ได้');
    const json = (await res.json()) as { valueRanges?: Array<{ values?: string[][] }> };
    const rowsMap: Record<string, string[][]> = {};
    tabNames.forEach((name, idx) => {
      const vals = json.valueRanges?.[idx]?.values || [];
      rowsMap[name] = vals.length > 1 ? vals.slice(1) : [];
    });
    return parseRowsMapToDatabase(rowsMap);
  }

  if (ctx.mode === 'oauth' && ctx.accessToken) {
    await ensureSheetStructureOAuth(ctx.accessToken, ctx.spreadsheetId);
    const ranges = [
      'Settings!A1:B100',
      'AcademicYears!A1:G500',
      'GradeLevels!A1:D2000',
      'Classrooms!A1:F5000',
      'Teachers!A1:G5000',
      'HomeroomTeachers!A1:D5000',
      'Students!A1:E30000',
      'MilkRecords!A1:I100000',
      'Holidays!A1:D5000',
    ];
    const query = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
    const res = await oauthFetch(
      `${SHEETS_API}/${ctx.spreadsheetId}/values:batchGet?${query}`,
      ctx.accessToken
    );
    const valueRanges = (res.valueRanges || []) as Array<{ values?: string[][] }>;
    const rowsMap: Record<string, string[][]> = {};
    tabNames.forEach((name, idx) => {
      const vals = valueRanges[idx]?.values || [];
      rowsMap[name] = vals.length > 1 ? vals.slice(1) : [];
    });
    return parseRowsMapToDatabase(rowsMap);
  }

  if (ctx.mode === 'public-ro') {
    const pub = await tryPublicReadSpreadsheet(ctx.spreadsheetId);
    return pub || EMPTY_DATABASE;
  }

  return EMPTY_DATABASE;
}

async function replaceSheetValues(
  ctx: DbConnectionContext,
  sheetName: string,
  rows: (string | number | boolean)[][]
) {
  const stringRows = rows.map((r) => r.map((cell) => String(cell ?? '')));
  const headers = SHEET_SCHEMAS[sheetName];
  const allRows = [headers, ...stringRows];

  if (ctx.mode === 'gas' && ctx.gasUrl) {
    const res = await fetch(ctx.gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'replaceSheet',
        sheetName,
        rows: stringRows,
      }),
    });
    if (!res.ok) throw new Error(`Apps Script HTTP ${res.status}`);
    const json = (await res.json()) as { ok: boolean; error?: string };
    if (!json.ok) {
      throw new Error(json.error || 'บันทึกข้อมูลผ่าน Google Apps Script ไม่สำเร็จ');
    }
    return;
  }

  if (ctx.mode === 'api') {
    const res = await fetch('/api/sheets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'replaceSheet',
        spreadsheetId: ctx.spreadsheetId,
        sheetName,
        values: allRows,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || err?.error || 'บันทึกข้อมูลไม่สำเร็จ');
    }
    return;
  }

  if (ctx.mode === 'oauth' && ctx.accessToken) {
    await oauthFetch(`${SHEETS_API}/${ctx.spreadsheetId}/values/${sheetName}!A:Z:clear`, ctx.accessToken, {
      method: 'POST',
      body: JSON.stringify({}),
    });

    await oauthFetch(
      `${SHEETS_API}/${ctx.spreadsheetId}/values/${sheetName}!A1?valueInputOption=RAW`,
      ctx.accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({
          range: `${sheetName}!A1`,
          values: allRows,
        }),
      }
    );
    return;
  }

  throw new Error('ยังไม่ได้เชื่อมต่อสิทธิ์การเขียนข้อมูลไปยัง Google Sheets');
}

export async function saveSettings(ctx: DbConnectionContext, settings: SystemSettings) {
  await replaceSheetValues(ctx, 'Settings', [
    ['schoolName', settings.schoolName],
    ['affiliation', settings.affiliation],
    ['directorName', settings.directorName || ''],
    ['logoUrl', settings.logoUrl],
    ['adminPin', settings.adminPin || '000000'],
    ['activeAcademicYearId', settings.activeAcademicYearId || ''],
    ['gasWebAppUrl', settings.gasWebAppUrl || ctx.gasUrl || ''],
  ]);
}

export async function saveAcademicYears(ctx: DbConnectionContext, items: AcademicYear[]) {
  await replaceSheetValues(
    ctx,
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

export async function saveGradeLevels(ctx: DbConnectionContext, items: GradeLevel[]) {
  await replaceSheetValues(
    ctx,
    'GradeLevels',
    items.map((g) => [g.id, g.academicYearId, g.name, g.sortOrder])
  );
}

export async function saveClassrooms(ctx: DbConnectionContext, items: Classroom[]) {
  await replaceSheetValues(
    ctx,
    'Classrooms',
    items.map((c) => [c.id, c.academicYearId, c.gradeLevelId, c.roomNumber, c.displayName, c.sortOrder || 0])
  );
}

export async function saveTeachers(ctx: DbConnectionContext, items: Teacher[]) {
  await replaceSheetValues(
    ctx,
    'Teachers',
    items.map((t) => [
      t.id,
      t.academicYearId,
      t.orderNo,
      t.fullName,
      t.username,
      t.password,
      t.isStaff ? 'true' : 'false',
    ])
  );
}

export async function saveHomeroomTeachers(ctx: DbConnectionContext, items: HomeroomTeacher[]) {
  await replaceSheetValues(
    ctx,
    'HomeroomTeachers',
    items.map((h) => [h.id, h.academicYearId, h.classroomId, h.teacherId])
  );
}

export async function saveStudents(ctx: DbConnectionContext, items: Student[]) {
  await replaceSheetValues(
    ctx,
    'Students',
    items.map((s) => [s.id, s.academicYearId, s.orderNo, s.fullName, s.classroomId])
  );
}

export async function saveMilkRecords(ctx: DbConnectionContext, items: MilkRecord[]) {
  await replaceSheetValues(
    ctx,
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

export async function saveHolidays(ctx: DbConnectionContext, items: Holiday[]) {
  await replaceSheetValues(
    ctx,
    'Holidays',
    items.map((h) => [h.id, h.academicYearId, h.date, h.name])
  );
}

export async function resetAllDatabase(ctx: DbConnectionContext, keepAdminPin: string) {
  if (ctx.mode === 'gas' && ctx.gasUrl) {
    const res = await fetch(ctx.gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'resetAll',
        keepAdminPin: keepAdminPin || '000000',
      }),
    });
    if (!res.ok) throw new Error(`Apps Script HTTP ${res.status}`);
    const json = (await res.json()) as { ok: boolean; error?: string };
    if (!json.ok) throw new Error(json.error || 'ล้างข้อมูลไม่สำเร็จ');
    return;
  }

  const tabsToClear = [
    'AcademicYears',
    'GradeLevels',
    'Classrooms',
    'Teachers',
    'HomeroomTeachers',
    'Students',
    'MilkRecords',
    'Holidays',
  ];

  const batchData = [
    {
      range: 'Settings!A1',
      values: [
        SHEET_SCHEMAS.Settings,
        ['schoolName', ''],
        ['affiliation', ''],
        ['directorName', ''],
        ['logoUrl', ''],
        ['adminPin', keepAdminPin || '000000'],
        ['activeAcademicYearId', ''],
      ],
    },
    ...tabsToClear.map((t) => ({
      range: `${t}!A1`,
      values: [SHEET_SCHEMAS[t]],
    })),
  ];

  if (ctx.mode === 'api') {
    await fetch('/api/sheets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'batchClear',
        spreadsheetId: ctx.spreadsheetId,
        ranges: ['Settings!A:Z', ...tabsToClear.map((t) => `${t}!A:Z`)],
      }),
    });
    await fetch('/api/sheets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'batchUpdateValues',
        spreadsheetId: ctx.spreadsheetId,
        data: batchData,
      }),
    });
    return;
  }

  if (ctx.mode === 'oauth' && ctx.accessToken) {
    await oauthFetch(`${SHEETS_API}/${ctx.spreadsheetId}/values:batchClear`, ctx.accessToken, {
      method: 'POST',
      body: JSON.stringify({
        ranges: ['Settings!A:Z', ...tabsToClear.map((t) => `${t}!A:Z`)],
      }),
    });
    await oauthFetch(`${SHEETS_API}/${ctx.spreadsheetId}/values:batchUpdate`, ctx.accessToken, {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: batchData,
      }),
    });
    return;
  }

  throw new Error('ยังไม่ได้เชื่อมต่อสิทธิ์การแก้ไข Google Sheets');
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
