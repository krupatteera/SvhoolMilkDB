import React, { useState, useMemo, useEffect } from 'react';
import { Printer, CalendarDays, CalendarRange, Milk } from 'lucide-react';
import {
  AcademicYear,
  AppDatabase,
  MILK_STATUS_META,
  MilkStatus,
} from '../../types';
import {
  formatThaiDateFull,
  formatThaiMonthYear,
  getCurrentYearMonth,
  getDaysInMonth,
  getTodayIsoDate,
  buildIsoDate,
} from '../../utils/thaiDate';
import { ThaiDatePicker } from '../ui/ThaiDatePicker';
import { ThaiMonthPicker } from '../ui/ThaiMonthPicker';

interface PrintReportsViewProps {
  db: AppDatabase;
  academicYear?: AcademicYear;
  restrictToTeacherId?: string;
}

export const PrintReportsView: React.FC<PrintReportsViewProps> = ({
  db,
  academicYear,
  restrictToTeacherId,
}) => {
  const yearId = academicYear?.id || '';

  const [reportMode, setReportMode] = useState<'daily' | 'monthly'>('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayIsoDate());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth());

  const yearRooms = useMemo(() => {
    const all = db.classrooms
      .filter((c) => c.academicYearId === yearId)
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'th'));

    if (restrictToTeacherId) {
      const assignedIds = new Set(
        db.homeroomTeachers
          .filter((h) => h.academicYearId === yearId && h.teacherId === restrictToTeacherId)
          .map((h) => h.classroomId)
      );
      const assigned = all.filter((r) => assignedIds.has(r.id));
      return assigned.length > 0 ? assigned : all;
    }
    return all;
  }, [db.classrooms, db.homeroomTeachers, yearId, restrictToTeacherId]);

  const [selectedRoomId, setSelectedRoomId] = useState('');

  useEffect(() => {
    if (yearRooms.length > 0 && !yearRooms.some((r) => r.id === selectedRoomId)) {
      setSelectedRoomId(yearRooms[0].id);
    }
  }, [yearRooms, selectedRoomId]);

  const selectedRoom = yearRooms.find((r) => r.id === selectedRoomId);

  const homeroomTeacherNames = useMemo(() => {
    const teacherIds = db.homeroomTeachers
      .filter((h) => h.academicYearId === yearId && h.classroomId === selectedRoomId)
      .map((h) => h.teacherId);
    return teacherIds
      .map((id) => db.teachers.find((t) => t.id === id)?.fullName)
      .filter(Boolean) as string[];
  }, [db.homeroomTeachers, db.teachers, yearId, selectedRoomId]);

  const roomStudents = useMemo(
    () =>
      db.students
        .filter((s) => s.academicYearId === yearId && s.classroomId === selectedRoomId)
        .sort((a, b) => a.orderNo - b.orderNo),
    [db.students, yearId, selectedRoomId]
  );

  // Daily report records
  const dailyRecordMap = useMemo(() => {
    const map = new Map<string, { status: MilkStatus; note: string }>();
    db.milkRecords
      .filter(
        (m) =>
          m.academicYearId === yearId &&
          m.date === selectedDate &&
          m.classroomId === selectedRoomId
      )
      .forEach((m) => {
        map.set(m.studentId, { status: m.status, note: m.note });
      });
    return map;
  }, [db.milkRecords, yearId, selectedDate, selectedRoomId]);

  const dailySummary = useMemo(() => {
    const c = { drank: 0, not_drank: 0, allergic: 0, absent: 0 };
    roomStudents.forEach((s) => {
      const rec = dailyRecordMap.get(s.id);
      if (rec) c[rec.status] += 1;
    });
    return c;
  }, [roomStudents, dailyRecordMap]);

  // Monthly report matrix
  const [monthYearNum, monthNum] = (selectedMonth || getCurrentYearMonth()).split('-').map(Number);
  const daysCount = getDaysInMonth(monthYearNum, monthNum - 1);
  const dayNumbers = Array.from({ length: daysCount }, (_, i) => i + 1);

  const monthlyMatrixMap = useMemo(() => {
    const map = new Map<string, MilkStatus>();
    db.milkRecords
      .filter(
        (m) =>
          m.academicYearId === yearId &&
          m.classroomId === selectedRoomId &&
          m.date.startsWith(selectedMonth)
      )
      .forEach((m) => {
        map.set(`${m.studentId}_${m.date}`, m.status);
      });
    return map;
  }, [db.milkRecords, yearId, selectedRoomId, selectedMonth]);

  if (!academicYear) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500">
        กรุณาตั้งค่าปีการศึกษาปัจจุบันก่อนพิมพ์รายงาน
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Controls (Hidden when printing) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">พิมพ์รายงานข้อมูล (PDF)</h2>
            <p className="text-xs sm:text-sm text-slate-500">
              เลือกรูปแบบรายงานรายวันหรือรายเดือน แยกตามชั้นเรียน แล้วกดพิมพ์หรือบันทึกเป็น PDF
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setReportMode('daily')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                reportMode === 'daily'
                  ? 'bg-white text-[#0C7C82] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              <span>รายงานรายวัน</span>
            </button>
            <button
              type="button"
              onClick={() => setReportMode('monthly')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                reportMode === 'monthly'
                  ? 'bg-white text-[#0C7C82] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarRange className="w-4 h-4" />
              <span>รายงานรายเดือน</span>
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              {reportMode === 'daily' ? 'เลือกวันที่ (พ.ศ.)' : 'เลือกเดือน / ปี พ.ศ.'}
            </label>
            {reportMode === 'daily' ? (
              <ThaiDatePicker value={selectedDate} onChange={(d) => d && setSelectedDate(d)} />
            ) : (
              <ThaiMonthPicker value={selectedMonth} onChange={setSelectedMonth} />
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">เลือกชั้นเรียน</label>
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="w-full h-[42px] px-3.5 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#0C7C82]"
            >
              {yearRooms.length === 0 && <option value="">-- ยังไม่มีห้องเรียน --</option>}
              {yearRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.displayName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!selectedRoom}
              className="w-full sm:w-auto h-[42px] px-5 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>พิมพ์รายงาน / PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Printable Sheet Document */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 print-only-container">
        {/* Official Report Header */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-4 border-b-2 border-slate-800 mb-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl border border-slate-200 p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
              {db.settings.logoUrl ? (
                <img
                  src={db.settings.logoUrl}
                  alt="โลโก้โรงเรียน"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              ) : (
                <Milk className="w-8 h-8 text-[#0C7C82]" />
              )}
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                {reportMode === 'daily'
                  ? 'รายงานการบันทึกการดื่มนมนักเรียนรายวัน'
                  : 'รายงานสรุปการดื่มนมนักเรียนประจำเดือน'}
              </h1>
              <p className="text-sm font-semibold text-slate-700">
                {db.settings.schoolName || 'โรงเรียน'} · {db.settings.affiliation || ''}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                ปีการศึกษา {academicYear.name} · ชั้นเรียน{' '}
                <strong>{selectedRoom?.displayName || '-'}</strong>
                {homeroomTeacherNames.length > 0 && (
                  <> · ครูประจำชั้น: {homeroomTeacherNames.join(', ')}</>
                )}
              </p>
            </div>
          </div>

          <div className="text-center sm:text-right text-xs text-slate-700 shrink-0">
            <div className="font-bold text-sm text-[#0C7C82]">
              {reportMode === 'daily'
                ? formatThaiDateFull(selectedDate)
                : `ประจำเดือน ${formatThaiMonthYear(selectedMonth)}`}
            </div>
            <div className="mt-1 tabular-nums">จำนวนนักเรียนทั้งหมด {roomStudents.length} คน</div>
          </div>
        </div>

        {/* Report Body: Daily */}
        {reportMode === 'daily' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 text-xs">
              <div className="border border-slate-300 rounded-lg px-3 py-2 flex items-center justify-between">
                <span>ดื่มนม</span>
                <strong className="text-sm tabular-nums text-[#0C7C82]">{dailySummary.drank} คน</strong>
              </div>
              <div className="border border-slate-300 rounded-lg px-3 py-2 flex items-center justify-between">
                <span>ไม่ได้ดื่ม</span>
                <strong className="text-sm tabular-nums text-[#9A6B00]">{dailySummary.not_drank} คน</strong>
              </div>
              <div className="border border-slate-300 rounded-lg px-3 py-2 flex items-center justify-between">
                <span>แพ้นม</span>
                <strong className="text-sm tabular-nums text-[#C64B1B]">{dailySummary.allergic} คน</strong>
              </div>
              <div className="border border-slate-300 rounded-lg px-3 py-2 flex items-center justify-between">
                <span>ไม่ได้มา</span>
                <strong className="text-sm tabular-nums text-[#C62828]">{dailySummary.absent} คน</strong>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm border border-slate-300">
                <thead className="bg-slate-100 text-slate-800">
                  <tr>
                    <th className="border border-slate-300 px-3 py-2 w-16 text-center">ลำดับ</th>
                    <th className="border border-slate-300 px-3 py-2 text-left">ชื่อ - นามสกุล</th>
                    <th className="border border-slate-300 px-3 py-2 w-32 text-center">สถานะ</th>
                    <th className="border border-slate-300 px-3 py-2 text-left">หมายเหตุ</th>
                  </tr>
                </thead>
                <tbody>
                  {roomStudents.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="border border-slate-300 px-4 py-8 text-center text-slate-400">
                        ไม่มีรายชื่อนักเรียนในห้องเรียนนี้
                      </td>
                    </tr>
                  ) : (
                    roomStudents.map((stu) => {
                      const rec = dailyRecordMap.get(stu.id);
                      const meta = rec ? MILK_STATUS_META[rec.status] : null;
                      return (
                        <tr key={stu.id}>
                          <td className="border border-slate-300 px-3 py-1.5 text-center tabular-nums">
                            {stu.orderNo}
                          </td>
                          <td className="border border-slate-300 px-3 py-1.5">{stu.fullName}</td>
                          <td className="border border-slate-300 px-3 py-1.5 text-center font-semibold">
                            {meta ? meta.label : '-'}
                          </td>
                          <td className="border border-slate-300 px-3 py-1.5 text-slate-600">
                            {rec?.note || '-'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Report Body: Monthly Matrix */}
        {reportMode === 'monthly' && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border border-slate-300">
                <thead className="bg-slate-100 text-slate-800">
                  <tr>
                    <th className="border border-slate-300 px-1.5 py-1.5 text-center w-8">ที่</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left min-w-[140px]">
                      ชื่อ - นามสกุล
                    </th>
                    {dayNumbers.map((d) => (
                      <th
                        key={d}
                        className="border border-slate-300 px-1 py-1.5 text-center w-6 tabular-nums"
                      >
                        {d}
                      </th>
                    ))}
                    <th className="border border-slate-300 px-1.5 py-1.5 text-center bg-[#26A69A]/15">
                      ด
                    </th>
                    <th className="border border-slate-300 px-1.5 py-1.5 text-center bg-[#FFCA28]/20">
                      ม
                    </th>
                    <th className="border border-slate-300 px-1.5 py-1.5 text-center bg-[#FF8A65]/20">
                      พ
                    </th>
                    <th className="border border-slate-300 px-1.5 py-1.5 text-center bg-[#EF5350]/15">
                      ข
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {roomStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={dayNumbers.length + 6}
                        className="border border-slate-300 px-4 py-8 text-center text-slate-400"
                      >
                        ไม่มีรายชื่อนักเรียนในห้องเรียนนี้
                      </td>
                    </tr>
                  ) : (
                    roomStudents.map((stu) => {
                      const totals = { drank: 0, not_drank: 0, allergic: 0, absent: 0 };
                      return (
                        <tr key={stu.id}>
                          <td className="border border-slate-300 px-1.5 py-1 text-center tabular-nums">
                            {stu.orderNo}
                          </td>
                          <td className="border border-slate-300 px-2 py-1 whitespace-nowrap">
                            {stu.fullName}
                          </td>
                          {dayNumbers.map((d) => {
                            const iso = buildIsoDate(monthYearNum, monthNum - 1, d);
                            const st = monthlyMatrixMap.get(`${stu.id}_${iso}`);
                            if (st) totals[st] += 1;
                            const short = st ? MILK_STATUS_META[st].shortCode : '';
                            return (
                              <td
                                key={d}
                                className="border border-slate-300 px-0.5 py-1 text-center font-semibold"
                              >
                                {short}
                              </td>
                            );
                          })}
                          <td className="border border-slate-300 px-1.5 py-1 text-center font-bold tabular-nums">
                            {totals.drank}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 text-center font-bold tabular-nums">
                            {totals.not_drank}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 text-center font-bold tabular-nums">
                            {totals.allergic}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 text-center font-bold tabular-nums">
                            {totals.absent}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-3 text-xs text-slate-600 flex flex-wrap gap-4">
              <span>
                <strong>สัญลักษณ์:</strong>
              </span>
              <span>ด = ดื่มนม</span>
              <span>ม = ไม่ได้ดื่ม</span>
              <span>พ = แพ้นม</span>
              <span>ข = ไม่ได้มา</span>
            </div>
          </>
        )}

        {/* Signature Block */}
        <div className="mt-10 pt-6 grid grid-cols-2 gap-8 text-xs sm:text-sm text-center print-break-inside-avoid">
          <div>
            <p>ลงชื่อ......................................................ผู้บันทึกข้อมูล</p>
            <p className="mt-1 text-slate-600">
              ({homeroomTeacherNames[0] || '......................................................'})
            </p>
            <p className="text-slate-500">ครูประจำชั้น {selectedRoom?.displayName || ''}</p>
          </div>
          <div>
            <p>ลงชื่อ......................................................ผู้รับรอง</p>
            <p className="mt-1 text-slate-600">
              (......................................................)
            </p>
            <p className="text-slate-500">ผู้อำนวยการสถานศึกษา / รองผู้อำนวยการ</p>
          </div>
        </div>
      </div>
    </div>
  );
};
