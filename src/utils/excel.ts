import * as XLSX from 'xlsx';
import { Classroom, GradeLevel, Student, Teacher } from '../types';

export function downloadTeacherTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([['ลำดับที่', 'ชื่อ-นามสกุล', 'รหัสผู้ใช้งาน', 'รหัสผ่าน', 'เจ้าหน้าที่']]);
  ws['!cols'] = [{ wch: 12 }, { wch: 30 }, { wch: 22 }, { wch: 20 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_ครู');
  XLSX.writeFile(wb, 'แบบฟอร์มนำเข้าข้อมูลครู.xlsx');
}

export function exportTeachersExcel(teachers: Teacher[], academicYearName: string) {
  const sorted = [...teachers].sort((a, b) => a.orderNo - b.orderNo);
  const rows = [
    ['ลำดับที่', 'ชื่อ-นามสกุล', 'รหัสผู้ใช้งาน', 'รหัสผ่าน', 'เจ้าหน้าที่'],
    ...sorted.map((t) => [t.orderNo, t.fullName, t.username, t.password, t.isStaff ? 'ใช่' : 'ไม่ใช่']),
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 12 }, { wch: 30 }, { wch: 22 }, { wch: 20 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'รายชื่อครู');
  XLSX.writeFile(wb, `รายชื่อครู_ปีการศึกษา_${academicYearName || 'ปัจจุบัน'}.xlsx`);
}

export async function parseTeachersExcel(
  file: File
): Promise<Array<{ orderNo: number; fullName: string; username: string; password: string; isStaff: boolean }>> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });

  const parsed: Array<{ orderNo: number; fullName: string; username: string; password: string; isStaff: boolean }> = [];
  data.forEach((row, index) => {
    const orderRaw = row['ลำดับที่'] ?? row['orderNo'] ?? row['ลำดับ'] ?? index + 1;
    const fullName = String(row['ชื่อ-นามสกุล'] ?? row['ชื่อ'] ?? row['fullName'] ?? '').trim();
    const username = String(row['รหัสผู้ใช้งาน'] ?? row['username'] ?? row['ชื่อผู้ใช้'] ?? '').trim();
    const password = String(row['รหัสผ่าน'] ?? row['password'] ?? '').trim();
    const staffRaw = String(row['เจ้าหน้าที่'] ?? row['isStaff'] ?? row['สิทธิ์เจ้าหน้าที่'] ?? '')
      .trim()
      .toLowerCase();
    const isStaff = ['true', '1', 'ใช่', 'เปิด', 'yes'].includes(staffRaw);
    const orderNo = Number(orderRaw) || index + 1;
    if (fullName && username) {
      parsed.push({
        orderNo,
        fullName,
        username,
        password: password || '1234',
        isStaff,
      });
    }
  });
  return parsed;
}

export function downloadStudentTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([['ลำดับที่', 'ชื่อนักเรียน', 'ชั้นเรียน']]);
  ws['!cols'] = [{ wch: 12 }, { wch: 32 }, { wch: 16 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_นักเรียน');
  XLSX.writeFile(wb, 'แบบฟอร์มนำเข้าข้อมูลนักเรียน.xlsx');
}

export function exportStudentsExcel(
  students: Student[],
  classrooms: Classroom[],
  academicYearName: string,
  filterLabel?: string
) {
  const roomMap = new Map(classrooms.map((c) => [c.id, c.displayName]));
  const sorted = [...students].sort((a, b) => a.orderNo - b.orderNo);
  const rows = [
    ['ลำดับที่', 'ชื่อนักเรียน', 'ชั้นเรียน'],
    ...sorted.map((s) => [s.orderNo, s.fullName, roomMap.get(s.classroomId) || '']),
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 12 }, { wch: 32 }, { wch: 16 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'รายชื่อนักเรียน');
  const suffix = filterLabel ? `_${filterLabel}` : '';
  XLSX.writeFile(wb, `รายชื่อนักเรียน_ปีการศึกษา_${academicYearName || 'ปัจจุบัน'}${suffix}.xlsx`);
}

export async function parseStudentsExcel(
  file: File
): Promise<Array<{ orderNo: number; fullName: string; classroomName: string }>> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });

  const parsed: Array<{ orderNo: number; fullName: string; classroomName: string }> = [];
  data.forEach((row, index) => {
    const orderRaw = row['ลำดับที่'] ?? row['orderNo'] ?? row['ลำดับ'] ?? index + 1;
    const fullName = String(row['ชื่อนักเรียน'] ?? row['ชื่อ-นามสกุล'] ?? row['fullName'] ?? '').trim();
    const classroomName = String(row['ชั้นเรียน'] ?? row['ห้องเรียน'] ?? row['classroom'] ?? '').trim();
    const orderNo = Number(orderRaw) || index + 1;
    if (fullName) {
      parsed.push({
        orderNo,
        fullName,
        classroomName,
      });
    }
  });
  return parsed;
}

export function downloadClassroomTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([['ลำดับที่', 'ชั้นเรียน', 'ห้องเรียน']]);
  ws['!cols'] = [{ wch: 12 }, { wch: 20 }, { wch: 16 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_ห้องเรียน');
  XLSX.writeFile(wb, 'แบบฟอร์มนำเข้าข้อมูลห้องเรียน.xlsx');
}

export function exportClassroomsExcel(
  classrooms: Classroom[],
  gradeLevels: GradeLevel[],
  academicYearName: string
) {
  const gradeMap = new Map(gradeLevels.map((g) => [g.id, g.name]));
  const rows = [
    ['ลำดับที่', 'ชั้นเรียน', 'ห้องเรียน', 'การแสดงผล'],
    ...classrooms.map((room, idx) => [
      room.sortOrder > 0 ? room.sortOrder : idx + 1,
      gradeMap.get(room.gradeLevelId) || '',
      room.roomNumber,
      room.displayName,
    ]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 12 }, { wch: 20 }, { wch: 16 }, { wch: 20 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'รายการห้องเรียน');
  XLSX.writeFile(wb, `รายการห้องเรียน_ปีการศึกษา_${academicYearName || 'ปัจจุบัน'}.xlsx`);
}

export async function parseClassroomsExcel(
  file: File
): Promise<Array<{ orderNo: number; gradeName: string; roomNumber: string }>> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });

  const parsed: Array<{ orderNo: number; gradeName: string; roomNumber: string }> = [];
  data.forEach((row, index) => {
    const orderRaw = row['ลำดับที่'] ?? row['orderNo'] ?? row['ลำดับ'] ?? index + 1;
    let gradeName = String(
      row['ชั้นเรียน'] ?? row['ระดับชั้น'] ?? row['grade'] ?? row['gradeName'] ?? ''
    ).trim();
    let roomNumber = String(
      row['ห้องเรียน'] ?? row['ห้อง'] ?? row['roomNumber'] ?? row['room'] ?? ''
    ).trim();
    const displayName = String(
      row['การแสดงผล'] ?? row['ชื่อห้องเรียน'] ?? row['displayName'] ?? ''
    ).trim();

    if ((!gradeName || !roomNumber) && displayName.includes('/')) {
      const [gPart, ...rest] = displayName.split('/');
      if (!gradeName) gradeName = gPart.trim();
      if (!roomNumber) roomNumber = rest.join('/').trim();
    }

    const orderNo = Number(orderRaw) || index + 1;
    if (gradeName && roomNumber) {
      parsed.push({
        orderNo,
        gradeName,
        roomNumber,
      });
    }
  });
  return parsed;
}
