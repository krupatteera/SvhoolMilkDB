export type MilkStatus = 'drank' | 'not_drank' | 'allergic' | 'absent';

export interface SystemSettings {
  schoolName: string;
  affiliation: string;
  directorName?: string;
  logoUrl: string;
  adminPin: string;
  activeAcademicYearId: string;
  gasWebAppUrl?: string;
}

export interface AcademicYear {
  id: string;
  name: string;
  term1Start: string; // YYYY-MM-DD
  term1End: string;   // YYYY-MM-DD
  term2Start: string; // YYYY-MM-DD
  term2End: string;   // YYYY-MM-DD
  isActive: boolean;
}

export interface GradeLevel {
  id: string;
  academicYearId: string;
  name: string; // e.g., อ.1, ป.1
  sortOrder: number;
}

export interface Classroom {
  id: string;
  academicYearId: string;
  gradeLevelId: string;
  roomNumber: string; // e.g., 1
  displayName: string; // e.g., ป.1/1
  sortOrder: number;
}

export interface Teacher {
  id: string;
  academicYearId: string;
  orderNo: number;
  fullName: string;
  username: string;
  password: string;
  isStaff?: boolean;
}

export interface HomeroomTeacher {
  id: string;
  academicYearId: string;
  classroomId: string;
  teacherId: string;
}

export interface Student {
  id: string;
  academicYearId: string;
  orderNo: number;
  fullName: string;
  classroomId: string;
}

export interface MilkRecord {
  id: string;
  academicYearId: string;
  date: string; // YYYY-MM-DD
  classroomId: string;
  studentId: string;
  status: MilkStatus;
  note: string;
  recordedBy: string;
  updatedAt: string;
}

export interface Holiday {
  id: string;
  academicYearId: string;
  date: string; // YYYY-MM-DD
  name: string;
}

export interface AppDatabase {
  settings: SystemSettings;
  academicYears: AcademicYear[];
  gradeLevels: GradeLevel[];
  classrooms: Classroom[];
  teachers: Teacher[];
  homeroomTeachers: HomeroomTeacher[];
  students: Student[];
  milkRecords: MilkRecord[];
  holidays: Holiday[];
}

export type AuthSession =
  | { role: 'admin'; name: string }
  | { role: 'teacher'; teacher: Teacher }
  | null;

export type AdminTab =
  | 'dashboard'
  | 'settings'
  | 'academic-years'
  | 'calendar'
  | 'classes'
  | 'teachers'
  | 'homeroom'
  | 'students'
  | 'reports';

export type TeacherTab = 'dashboard' | 'milk-check' | 'reports';

export const MILK_STATUS_META: Record<
  MilkStatus,
  { label: string; shortCode: string; color: string; bgLight: string; textDark: string; border: string }
> = {
  drank: {
    label: 'ดื่มนม',
    shortCode: 'ด',
    color: '#26A69A',
    bgLight: 'bg-[#26A69A]/12',
    textDark: 'text-[#0C7C82]',
    border: 'border-[#26A69A]/40',
  },
  not_drank: {
    label: 'ไม่ได้ดื่ม',
    shortCode: 'ม',
    color: '#FFCA28',
    bgLight: 'bg-[#FFCA28]/18',
    textDark: 'text-[#9A6B00]',
    border: 'border-[#FBC02D]/50',
  },
  allergic: {
    label: 'แพ้นม',
    shortCode: 'พ',
    color: '#FF8A65',
    bgLight: 'bg-[#FF8A65]/18',
    textDark: 'text-[#C64B1B]',
    border: 'border-[#F57C00]/45',
  },
  absent: {
    label: 'ไม่ได้มา',
    shortCode: 'ข',
    color: '#EF5350',
    bgLight: 'bg-[#EF5350]/15',
    textDark: 'text-[#C62828]',
    border: 'border-[#D32F2F]/40',
  },
};
