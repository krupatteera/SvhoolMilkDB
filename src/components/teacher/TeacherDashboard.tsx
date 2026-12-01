import React, { useState, useMemo } from 'react';
import {
  Users,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserX,
  CalendarDays,
  BookOpenCheck,
} from 'lucide-react';
import { AcademicYear, AppDatabase, MilkStatus, Teacher } from '../../types';
import {
  formatThaiDate,
  getTodayIsoDate,
  getCurrentYearMonth,
  getNearestSchoolDay,
} from '../../utils/thaiDate';
import { sortClassrooms } from '../../utils/sort';
import { ThaiDatePicker } from '../ui/ThaiDatePicker';
import {
  MilkStatusDoughnutChart,
  ClassroomBarChart,
  MonthlyTrendChart,
} from '../charts/MilkCharts';
import { DashboardSkeleton } from '../ui/LoadingOverlay';

interface TeacherDashboardProps {
  db: AppDatabase;
  teacher: Teacher;
  academicYearId: string;
  academicYear?: AcademicYear;
  isLoading: boolean;
  onGoToMilkCheck: () => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  db,
  teacher,
  academicYearId,
  academicYear,
  isLoading,
  onGoToMilkCheck,
}) => {
  const yearHolidays = useMemo(
    () => db.holidays.filter((h) => h.academicYearId === academicYearId),
    [db.holidays, academicYearId]
  );

  const [selectedDate, setSelectedDate] = useState(() =>
    getNearestSchoolDay(getTodayIsoDate(), yearHolidays, academicYear)
  );
  const selectedMonth = selectedDate ? selectedDate.slice(0, 7) : getCurrentYearMonth();

  const isStaff = Boolean(teacher.isStaff);

  const assignedClassroomIds = useMemo(() => {
    const ids = db.homeroomTeachers
      .filter((h) => h.academicYearId === academicYearId && h.teacherId === teacher.id)
      .map((h) => h.classroomId);
    return new Set(ids);
  }, [db.homeroomTeachers, academicYearId, teacher.id]);

  // Staff sees all classrooms (own homeroom classrooms first); homeroom teacher sees strictly ONLY assigned classrooms
  const myClassrooms = useMemo(() => {
    const sorted = sortClassrooms(
      db.classrooms.filter((c) => c.academicYearId === academicYearId)
    );
    if (!isStaff) {
      return sorted.filter((c) => assignedClassroomIds.has(c.id));
    }
    const own = sorted.filter((c) => assignedClassroomIds.has(c.id));
    const others = sorted.filter((c) => !assignedClassroomIds.has(c.id));
    return [...own, ...others];
  }, [db.classrooms, academicYearId, assignedClassroomIds, isStaff]);

  const myClassroomSet = useMemo(
    () => new Set(myClassrooms.map((c) => c.id)),
    [myClassrooms]
  );

  const myStudents = useMemo(
    () =>
      db.students.filter(
        (s) => s.academicYearId === academicYearId && myClassroomSet.has(s.classroomId)
      ),
    [db.students, academicYearId, myClassroomSet]
  );

  const dayRecords = useMemo(
    () =>
      db.milkRecords.filter(
        (m) =>
          m.academicYearId === academicYearId &&
          m.date === selectedDate &&
          myClassroomSet.has(m.classroomId)
      ),
    [db.milkRecords, academicYearId, selectedDate, myClassroomSet]
  );

  const counts = useMemo(() => {
    const res: Record<MilkStatus, number> = {
      drank: 0,
      not_drank: 0,
      allergic: 0,
      absent: 0,
    };
    dayRecords.forEach((r) => {
      if (res[r.status] !== undefined) res[r.status] += 1;
    });
    return res;
  }, [dayRecords]);

  const classroomBreakdown = useMemo(() => {
    return myClassrooms.map((room) => {
      const roomRecords = dayRecords.filter((r) => r.classroomId === room.id);
      const c = { drank: 0, not_drank: 0, allergic: 0, absent: 0 };
      roomRecords.forEach((r) => {
        if (c[r.status] !== undefined) c[r.status] += 1;
      });
      return {
        name: room.displayName,
        ...c,
      };
    });
  }, [myClassrooms, dayRecords]);

  const monthlyTrend = useMemo(() => {
    const monthRecords = db.milkRecords.filter(
      (m) =>
        m.academicYearId === academicYearId &&
        m.date.startsWith(selectedMonth) &&
        myClassroomSet.has(m.classroomId)
    );
    const byDate = new Map<string, { drank: number; notDrankTotal: number }>();
    monthRecords.forEach((r) => {
      const entry = byDate.get(r.date) || { drank: 0, notDrankTotal: 0 };
      if (r.status === 'drank') entry.drank += 1;
      else entry.notDrankTotal += 1;
      byDate.set(r.date, entry);
    });
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, val]) => ({
        label: formatThaiDate(date).replace(/ \d{4}$/, ''),
        drank: val.drank,
        notDrankTotal: val.notDrankTotal,
      }));
  }, [db.milkRecords, academicYearId, selectedMonth, myClassroomSet]);

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  const totalChecked = counts.drank + counts.not_drank + counts.allergic + counts.absent;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            สวัสดี{isStaff ? 'เจ้าหน้าที่' : 'คุณครู'} {teacher.fullName}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            {isStaff
              ? `สิทธิ์เจ้าหน้าที่: ดูข้อมูลและเช็คการดื่มนมได้ทุกห้องเรียน (${myClassrooms.length} ห้อง)`
              : myClassrooms.length > 0
              ? `ห้องเรียนประจำชั้น: ${myClassrooms.map((c) => c.displayName).join(', ')}`
              : 'ยังไม่ได้รับมอบหมายห้องเรียนประจำชั้นในปีการศึกษานี้ (กรุณาติดต่อผู้ดูแลระบบ)'}
            {' · '}วันที่ {formatThaiDate(selectedDate)}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#0C7C82] shrink-0" />
            <ThaiDatePicker
              value={selectedDate}
              onChange={(d) => d && setSelectedDate(d)}
              holidays={yearHolidays}
              className="w-full sm:w-48"
            />
          </div>
          <button
            type="button"
            onClick={onGoToMilkCheck}
            className="h-[42px] px-4 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <BookOpenCheck className="w-4 h-4" />
            <span>ไปหน้าเช็คการดื่มนม</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>นักเรียนในความดูแล</span>
            <Users className="w-4 h-4 text-[#0C7C82]" />
          </div>
          <div className="text-3xl font-bold text-slate-900 tabular-nums">{myStudents.length}</div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            เช็คแล้ว {totalChecked} คน
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-[#0C7C82] text-xs font-semibold mb-2">
            <span>ดื่มนม</span>
            <CheckCircle2 className="w-4 h-4 text-[#26A69A]" />
          </div>
          <div className="text-3xl font-bold text-[#0C7C82] tabular-nums">{counts.drank}</div>
          <div className="text-xs text-slate-500 mt-1">รับประทานเรียบร้อย</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-[#9A6B00] text-xs font-semibold mb-2">
            <span>ไม่ได้ดื่ม</span>
            <XCircle className="w-4 h-4 text-[#FBC02D]" />
          </div>
          <div className="text-3xl font-bold text-[#9A6B00] tabular-nums">{counts.not_drank}</div>
          <div className="text-xs text-slate-500 mt-1">ไม่ได้รับประทาน</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-[#C64B1B] text-xs font-semibold mb-2">
            <span>แพ้นม</span>
            <AlertTriangle className="w-4 h-4 text-[#FF8A65]" />
          </div>
          <div className="text-3xl font-bold text-[#C64B1B] tabular-nums">{counts.allergic}</div>
          <div className="text-xs text-slate-500 mt-1">แพ้นมวัว</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-[#C62828] text-xs font-semibold mb-2">
            <span>ไม่ได้มา</span>
            <UserX className="w-4 h-4 text-[#EF5350]" />
          </div>
          <div className="text-3xl font-bold text-[#C62828] tabular-nums">{counts.absent}</div>
          <div className="text-xs text-slate-500 mt-1">ขาดเรียน / ลา</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-1">สัดส่วนการดื่มนมวันนี้</h3>
          <p className="text-xs text-slate-500 mb-4">วันที่ {formatThaiDate(selectedDate)}</p>
          <MilkStatusDoughnutChart counts={counts} />
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-1">สรุปรายห้องเรียน</h3>
          <p className="text-xs text-slate-500 mb-4">เปรียบเทียบสถานะการดื่มนม</p>
          {classroomBreakdown.length > 0 ? (
            <ClassroomBarChart items={classroomBreakdown} />
          ) : (
            <div className="h-[260px] flex items-center justify-center text-slate-400 text-sm">
              ไม่พบข้อมูลห้องเรียน
            </div>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-bold text-slate-900 mb-1">สถิติรายวันประจำเดือน</h3>
        <p className="text-xs text-slate-500 mb-4">แนวโน้มการดื่มนมนักเรียนในห้องที่รับผิดชอบ</p>
        {monthlyTrend.length > 0 ? (
          <MonthlyTrendChart points={monthlyTrend} />
        ) : (
          <div className="h-[200px] flex items-center justify-center text-slate-400 text-sm">
            ยังไม่มีข้อมูลบันทึกในเดือนนี้
          </div>
        )}
      </div>
    </div>
  );
};
