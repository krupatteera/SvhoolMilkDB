export const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export const THAI_DAYS_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

export function toBuddhistYear(ceYear: number): number {
  return ceYear + 543;
}

export function formatThaiDate(isoDate?: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parseInt(parts[0], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (isNaN(year) || isNaN(monthIdx) || isNaN(day) || monthIdx < 0 || monthIdx > 11) {
    return isoDate;
  }
  return `${day} ${THAI_MONTHS_SHORT[monthIdx]} ${toBuddhistYear(year)}`;
}

export function formatThaiDateFull(isoDate?: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parseInt(parts[0], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (isNaN(year) || isNaN(monthIdx) || isNaN(day) || monthIdx < 0 || monthIdx > 11) {
    return isoDate;
  }
  return `${day} ${THAI_MONTHS_FULL[monthIdx]} พ.ศ. ${toBuddhistYear(year)}`;
}

export function formatThaiMonthYear(yearMonth?: string): string {
  if (!yearMonth) return '-';
  const parts = yearMonth.split('-');
  if (parts.length !== 2) return yearMonth;
  const year = parseInt(parts[0], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  if (isNaN(year) || isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) {
    return yearMonth;
  }
  return `${THAI_MONTHS_FULL[monthIdx]} ${toBuddhistYear(year)}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getDaysInMonth(year: number, monthIndexZeroBased: number): number {
  return new Date(year, monthIndexZeroBased + 1, 0).getDate();
}

export function buildIsoDate(year: number, monthIndexZeroBased: number, day: number): string {
  return `${year}-${String(monthIndexZeroBased + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isWeekendIso(isoDate: string): { isWeekend: boolean; label: string } {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return { isWeekend: false, label: '' };
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay();
  if (dayOfWeek === 0) return { isWeekend: true, label: 'วันอาทิตย์ (วันหยุดประจำสัปดาห์)' };
  if (dayOfWeek === 6) return { isWeekend: true, label: 'วันเสาร์ (วันหยุดประจำสัปดาห์)' };
  return { isWeekend: false, label: '' };
}

export function getHolidayInfo(
  isoDate: string,
  holidays: Array<{ date: string; name: string }>
): { isHoliday: boolean; isWeekend: boolean; reason: string } {
  const custom = holidays.find((h) => h.date === isoDate);
  const weekend = isWeekendIso(isoDate);
  if (custom && weekend.isWeekend) {
    return { isHoliday: true, isWeekend: true, reason: `${weekend.label} / ${custom.name}` };
  }
  if (custom) {
    return { isHoliday: true, isWeekend: false, reason: custom.name || 'วันหยุดพิเศษ' };
  }
  if (weekend.isWeekend) {
    return { isHoliday: true, isWeekend: true, reason: weekend.label };
  }
  return { isHoliday: false, isWeekend: false, reason: '' };
}

export function isDateInAcademicYear(
  isoDate: string,
  academicYear?: {
    name?: string;
    term1Start?: string;
    term1End?: string;
    term2Start?: string;
    term2End?: string;
  }
): { valid: boolean; termLabel: string; reason: string } {
  if (!academicYear) {
    return {
      valid: false,
      termLabel: '',
      reason: 'ยังไม่ได้กำหนดปีการศึกษาปัจจุบัน',
    };
  }

  const { term1Start, term1End, term2Start, term2End, name } = academicYear;
  const hasTerm1 = Boolean(term1Start || term1End);
  const hasTerm2 = Boolean(term2Start || term2End);

  if (!hasTerm1 && !hasTerm2) {
    return {
      valid: false,
      termLabel: '',
      reason: `ปีการศึกษา ${name || ''} ยังไม่ได้กำหนดวันเริ่มต้น-สิ้นสุดภาคเรียนที่ 1 และ 2`,
    };
  }

  const inRange = (date: string, start?: string, end?: string) => {
    if (!start && !end) return false;
    if (start && date < start) return false;
    if (end && date > end) return false;
    return true;
  };

  if (inRange(isoDate, term1Start, term1End)) {
    return { valid: true, termLabel: 'ภาคเรียนที่ 1', reason: '' };
  }
  if (inRange(isoDate, term2Start, term2End)) {
    return { valid: true, termLabel: 'ภาคเรียนที่ 2', reason: '' };
  }

  return {
    valid: false,
    termLabel: '',
    reason: `วันที่เลือกอยู่นอกช่วงภาคเรียนที่ 1 และ 2 ของปีการศึกษา ${name || ''}`,
  };
}

export function getNearestSchoolDay(
  startIso: string,
  holidays: Array<{ date: string; name: string }>,
  academicYear?: {
    name?: string;
    term1Start?: string;
    term1End?: string;
    term2Start?: string;
    term2End?: string;
  }
): string {
  if (!startIso || !/^\d{4}-\d{2}-\d{2}$/.test(startIso)) return startIso;
  const [y, m, d] = startIso.split('-').map(Number);
  const base = new Date(y, m - 1, d);

  const isAllowed = (iso: string) => {
    if (getHolidayInfo(iso, holidays).isHoliday) return false;
    if (academicYear) {
      return isDateInAcademicYear(iso, academicYear).valid;
    }
    return true;
  };

  // Search backward from startIso
  const maxOffset = academicYear ? 365 : 30;
  for (let offset = 0; offset <= maxOffset; offset++) {
    const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() - offset);
    const iso = buildIsoDate(dt.getFullYear(), dt.getMonth(), dt.getDate());
    if (isAllowed(iso)) {
      return iso;
    }
  }

  // If academicYear is provided and today is before term1Start / term2Start, search forward from term starts
  if (academicYear) {
    const candidates = [academicYear.term1Start, academicYear.term2Start].filter(Boolean) as string[];
    for (const c of candidates) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(c)) continue;
      const [cy, cm, cd] = c.split('-').map(Number);
      const cBase = new Date(cy, cm - 1, cd);
      for (let offset = 0; offset <= 365; offset++) {
        const dt = new Date(cBase.getFullYear(), cBase.getMonth(), cBase.getDate() + offset);
        const iso = buildIsoDate(dt.getFullYear(), dt.getMonth(), dt.getDate());
        if (isAllowed(iso)) return iso;
      }
    }
  }

  return startIso;
}

export function getSchoolDaysInMonth(
  yearMonth: string,
  holidays: Array<{ date: string; name: string }>,
  academicYear?: {
    name?: string;
    term1Start?: string;
    term1End?: string;
    term2Start?: string;
    term2End?: string;
  }
): string[] {
  if (!yearMonth || !/^\d{4}-\d{2}$/.test(yearMonth)) return [];
  const [y, m] = yearMonth.split('-').map(Number);
  const daysCount = getDaysInMonth(y, m - 1);
  const result: string[] = [];

  for (let day = 1; day <= daysCount; day++) {
    const iso = buildIsoDate(y, m - 1, day);
    if (getHolidayInfo(iso, holidays).isHoliday) continue;
    if (academicYear && !isDateInAcademicYear(iso, academicYear).valid) continue;
    result.push(iso);
  }
  return result;
}

