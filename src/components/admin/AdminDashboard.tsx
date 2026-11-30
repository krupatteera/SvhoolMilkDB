import React, { useState, useMemo } from 'react';
import {
  Users,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserX,
  School,
  CalendarDays,
} from 'lucide-react';
import { AppDatabase, MILK_STATUS_META, MilkStatus } from '../../types';
import { formatThaiDate, getTodayIsoDate, getCurrentYearMonth } from '../../utils/thaiDate';
import { sortClassrooms } from '../../utils/sort';
import { ThaiDatePicker } from '../ui/ThaiDatePicker';
import {
  MilkStatusDoughnutChart,
  ClassroomBarChart,
  MonthlyTrendChart,
} from '../charts/MilkCharts';
import { DashboardSkeleton } from '../ui/LoadingOverlay';

interface AdminDashboardProps {
  db: AppDatabase;
  academicYearId: string;
  isLoading: boolean;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  db,
  academicYearId,
  isLoading,
}) => {
  const [selectedDate, setSelectedDate] = useState(getTodayIsoDate());
  const selectedMonth = selectedDate ? selectedDate.slice(0, 7) : getCurrentYearMonth();

  const yearClassrooms = useMemo(
    () => sortClassrooms(db.classrooms.filter((c) => c.academicYearId === academicYearId)),
    [db.classrooms, academicYearId]
  );

  const yearStudents = useMemo(
    () => db.students.filter((s) => s.academicYearId === academicYearId),
    [db.students, academicYearId]
  );

  const yearTeachers = useMemo(
    () => db.teachers.filter((t) => t.academicYearId === academicYearId),
    [db.teachers, academicYearId]
  );

  const yearHolidays = useMemo(
    () => db.holidays.filter((h) => h.academicYearId === academicYearId),
    [db.holidays, academicYearId]
  );

  const dayRecords = useMemo(
    () =>
      db.milkRecords.filter(
        (m) => m.academicYearId === academicYearId && m.date === selectedDate
      ),
    [db.milkRecords, academicYearId, selectedDate]
  );

  const counts = useMemo(() => {
    const res: Record<MilkStatus, number> = {
      drank: 0,
      not_drank: 0,
      allergic: 0,
      absent: 0,
    };
    dayRecords.forEach((r) => {
      if (res[r.status] !== undefined) {
        res[r.status] += 1;
      }
    });
    return res;
  }, [dayRecords]);

  const classroomBreakdown = useMemo(() => {
    return yearClassrooms.map((room) => {
      const roomStudents = yearStudents.filter((s) => s.classroomId === room.id);
      const roomRecords = dayRecords.filter((r) => r.classroomId === room.id);
      const c = { drank: 0, not_drank: 0, allergic: 0, absent: 0 };
      roomRecords.forEach((r) => {
        if (c[r.status] !== undefined) c[r.status] += 1;
      });
      return {
        id: room.id,
        name: room.displayName,
        totalStudents: roomStudents.length,
        checkedCount: roomRecords.length,
        ...c,
      };
    });
  }, [yearClassrooms, yearStudents, dayRecords]);

  const monthlyTrend = useMemo(() => {
    const monthRecords = db.milkRecords.filter(
      (m) => m.academicYearId === academicYearId && m.date.startsWith(selectedMonth)
    );
    const byDate = new Map<string, { drank: number; notDrankTotal: number }>();
    monthRecords.forEach((r) => {
      const entry = byDate.get(r.date) || { drank: 0, notDrankTotal: 0 };
      if (r.status === 'drank') {
        entry.drank += 1;
      } else {
        entry.notDrankTotal += 1;
      }
      byDate.set(r.date, entry);
    });
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, val]) => ({
        label: formatThaiDate(date).replace(/ \d{4}$/, ''),
        drank: val.drank,
        notDrankTotal: val.notDrankTotal,
      }));
  }, [db.milkRecords, academicYearId, selectedMonth]);

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  const totalChecked = counts.drank + counts.not_drank + counts.allergic + counts.absent;
  const drankRate = totalChecked > 0 ? ((counts.drank / totalChecked) * 100).toFixed(1) : '0.0';

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">ภาพรวมการดื่มนมนักเรียน</h2>
          <p className="text-xs sm:text-sm text-slate-500">
            ข้อมูลประจำวันที่ {formatThaiDate(selectedDate)} · ครูทั้งหมด {yearTeachers.length} คน · ห้องเรียน {yearClassrooms.length} ห้อง
          </p>
        </div>
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <span className="text-xs font-semibold text-slate-500 whitespace-nowrap flex items-center gap-1">
            <CalendarDays className="w-4 h-4 text-[#0C7C82]" />
            เลือกวันที่:
          </span>
          <ThaiDatePicker
            value={selectedDate}
            onChange={(d) => d && setSelectedDate(d)}
            holidays={yearHolidays}
            className="w-full sm:w-52"
          />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>นักเรียนทั้งหมด</span>
            <Users className="w-4 h-4 text-[#0C7C82]" />
          </div>
          <div className="text-3xl font-bold text-slate-900 tabular-nums">
            {yearStudents.length}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            บันทึกแล้ววันนี้ {totalChecked} คน
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-[#0C7C82] text-xs font-semibold mb-2">
            <span>ดื่มนม</span>
            <CheckCircle2 className="w-4 h-4 text-[#26A69A]" />
          </div>
          <div className="text-3xl font-bold text-[#0C7C82] tabular-nums">{counts.drank}</div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            คิดเป็น {drankRate}% ของผู้บันทึก
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-[#9A6B00] text-xs font-semibold mb-2">
            <span>ไม่ได้ดื่ม</span>
            <XCircle className="w-4 h-4 text-[#FBC02D]" />
          </div>
          <div className="text-3xl font-bold text-[#9A6B00] tabular-nums">{counts.not_drank}</div>
          <div className="text-xs text-slate-500 mt-1">นักเรียนไม่รับประทาน</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-[#C64B1B] text-xs font-semibold mb-2">
            <span>แพ้นม</span>
            <AlertTriangle className="w-4 h-4 text-[#FF8A65]" />
          </div>
          <div className="text-3xl font-bold text-[#C64B1B] tabular-nums">{counts.allergic}</div>
          <div className="text-xs text-slate-500 mt-1">งดดื่มเนื่องจากแพ้นม</div>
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

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-1">สัดส่วนสถานะการดื่มนม</h3>
          <p className="text-xs text-slate-500 mb-4">วันที่ {formatThaiDate(selectedDate)}</p>
          <MilkStatusDoughnutChart counts={counts} />
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-1">เปรียบเทียบการดื่มนมรายห้องเรียน</h3>
          <p className="text-xs text-slate-500 mb-4">จำแนกตามชั้นเรียน/ห้องเรียน</p>
          {classroomBreakdown.length > 0 ? (
            <ClassroomBarChart items={classroomBreakdown} />
          ) : (
            <div className="h-[260px] flex flex-col items-center justify-center text-slate-400 text-sm">
              <School className="w-8 h-8 mb-2 opacity-60" />
              ยังไม่มีข้อมูลห้องเรียนในปีการศึกษานี้
            </div>
          )}
        </div>
      </div>

      {/* Monthly Trend Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-bold text-slate-900 mb-1">แนวโน้มการดื่มนมรายวันในเดือนนี้</h3>
        <p className="text-xs text-slate-500 mb-4">แสดงจำนวนนักเรียนที่บันทึกข้อมูลในแต่ละวัน</p>
        {monthlyTrend.length > 0 ? (
          <MonthlyTrendChart points={monthlyTrend} />
        ) : (
          <div className="h-[200px] flex items-center justify-center text-slate-400 text-sm">
            ยังไม่มีประวัติการบันทึกข้อมูลในเดือนนี้
          </div>
        )}
      </div>

      {/* Classroom Status Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">สรุปผลการบันทึกแยกตามห้องเรียน</h3>
            <p className="text-xs text-slate-500">วันที่ {formatThaiDate(selectedDate)}</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FCFC] text-slate-600 text-xs border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">ห้องเรียน</th>
                <th className="px-4 py-3 font-semibold text-right">นักเรียนทั้งหมด</th>
                <th className="px-4 py-3 font-semibold text-right">บันทึกแล้ว</th>
                <th className="px-4 py-3 font-semibold text-right text-[#0C7C82]">ดื่มนม</th>
                <th className="px-4 py-3 font-semibold text-right text-[#9A6B00]">ไม่ได้ดื่ม</th>
                <th className="px-4 py-3 font-semibold text-right text-[#C64B1B]">แพ้นม</th>
                <th className="px-4 py-3 font-semibold text-right text-[#C62828]">ไม่ได้มา</th>
                <th className="px-4 py-3 font-semibold text-center">สถานะ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {classroomBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                    ยังไม่มีข้อมูลห้องเรียน กรุณาเพิ่มชั้นเรียนและห้องเรียนในเมนูจัดการชั้นเรียน
                  </td>
                </tr>
              ) : (
                classroomBreakdown.map((room) => {
                  const done = room.totalStudents > 0 && room.checkedCount >= room.totalStudents;
                  return (
                    <tr key={room.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-semibold text-slate-900">{room.name}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{room.totalStudents}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium">
                        {room.checkedCount}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-[#0C7C82]">
                        {room.drank}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#9A6B00]">
                        {room.not_drank}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#C64B1B]">
                        {room.allergic}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#C62828]">
                        {room.absent}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {done ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold ${MILK_STATUS_META.drank.bgLight} ${MILK_STATUS_META.drank.textDark}`}
                          >
                            บันทึกครบ
                          </span>
                        ) : room.checkedCount > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[#FFCA28]/20 text-[#9A6B00]">
                            บางส่วน
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-500">
                            ยังไม่บันทึก
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
