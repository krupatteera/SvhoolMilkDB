import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Printer, CalendarDays, CalendarRange, Milk, CalendarOff } from 'lucide-react';
import { AcademicYear, AppDatabase, MilkStatus } from '../../types';
import {
  formatThaiDateFull,
  formatThaiMonthYear,
  getCurrentYearMonth,
  getDaysInMonth,
  getHolidayInfo,
  getNearestSchoolDay,
  getTodayIsoDate,
  isDateInAcademicYear,
  buildIsoDate,
} from '../../utils/thaiDate';
import { sortClassrooms } from '../../utils/sort';
import { ThaiDatePicker } from '../ui/ThaiDatePicker';
import { ThaiMonthPicker } from '../ui/ThaiMonthPicker';

interface PrintReportsViewProps {
  db: AppDatabase;
  academicYear?: AcademicYear;
  restrictToTeacherId?: string;
  prioritizeTeacherId?: string;
}

const renderStatusSymbol = (status?: MilkStatus) => {
  if (status === 'drank') {
    return <span className="font-bold text-black">✓</span>;
  }
  if (status === 'not_drank') {
    return <span className="font-bold text-black">✗</span>;
  }
  if (status === 'allergic') {
    return <span className="font-bold text-black">พ</span>;
  }
  if (status === 'absent') {
    return <span className="font-bold text-black">ข</span>;
  }
  return '';
};

export const PrintReportsView: React.FC<PrintReportsViewProps> = ({
  db,
  academicYear,
  restrictToTeacherId,
  prioritizeTeacherId,
}) => {
  const yearId = academicYear?.id || '';

  const yearHolidays = useMemo(
    () => db.holidays.filter((h) => h.academicYearId === yearId),
    [db.holidays, yearId]
  );

  const [reportMode, setReportMode] = useState<'daily' | 'monthly'>('daily');
  const [selectedDate, setSelectedDate] = useState(() =>
    getNearestSchoolDay(getTodayIsoDate(), yearHolidays, academicYear)
  );
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth());
  const printContainerRef = useRef<HTMLDivElement | null>(null);
  const [printScale, setPrintScale] = useState(1);

  useEffect(() => {
    if (!academicYear) return;
    if (
      !isDateInAcademicYear(selectedDate, academicYear).valid ||
      getHolidayInfo(selectedDate, yearHolidays).isHoliday
    ) {
      const nearest = getNearestSchoolDay(getTodayIsoDate(), yearHolidays, academicYear);
      if (nearest && nearest !== selectedDate) {
        setSelectedDate(nearest);
      }
    }
  }, [
    academicYear,
    academicYear?.id,
    academicYear?.term1Start,
    academicYear?.term1End,
    academicYear?.term2Start,
    academicYear?.term2End,
    yearHolidays,
    selectedDate,
  ]);

  const dailyHolidayInfo = useMemo(
    () => getHolidayInfo(selectedDate, yearHolidays),
    [selectedDate, yearHolidays]
  );

  const prioritizedRoomIds = useMemo(() => {
    if (!prioritizeTeacherId) return new Set<string>();
    return new Set(
      db.homeroomTeachers
        .filter((h) => h.academicYearId === yearId && h.teacherId === prioritizeTeacherId)
        .map((h) => h.classroomId)
    );
  }, [db.homeroomTeachers, yearId, prioritizeTeacherId]);

  const yearRooms = useMemo(() => {
    const all = sortClassrooms(db.classrooms.filter((c) => c.academicYearId === yearId));

    if (restrictToTeacherId) {
      const assignedIds = new Set(
        db.homeroomTeachers
          .filter((h) => h.academicYearId === yearId && h.teacherId === restrictToTeacherId)
          .map((h) => h.classroomId)
      );
      return all.filter((r) => assignedIds.has(r.id));
    }
    if (prioritizeTeacherId && prioritizedRoomIds.size > 0) {
      const own = all.filter((r) => prioritizedRoomIds.has(r.id));
      const others = all.filter((r) => !prioritizedRoomIds.has(r.id));
      return [...own, ...others];
    }
    return all;
  }, [db.classrooms, db.homeroomTeachers, yearId, restrictToTeacherId, prioritizeTeacherId, prioritizedRoomIds]);

  const [selectedRoomId, setSelectedRoomId] = useState('');

  useEffect(() => {
    if (yearRooms.length === 0) {
      setSelectedRoomId('');
    } else if (!yearRooms.some((r) => r.id === selectedRoomId)) {
      setSelectedRoomId(yearRooms[0].id);
    }
  }, [yearRooms, selectedRoomId]);

  const selectedRoom = yearRooms.find((r) => r.id === selectedRoomId);

  const homeroomTeacherNames = useMemo(() => {
    const teacherIds = db.homeroomTeachers
      .filter((h) => h.academicYearId === yearId && h.classroomId === selectedRoomId)
      .map((h) => h.teacherId);
    return teacherIds
      .map(
        (id) =>
          db.teachers.find((t) => t.academicYearId === yearId && t.id === id)?.fullName
      )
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

  // Monthly report matrix — exclude weekends and custom holidays of this academic year
  const [monthYearNum, monthNum] = (selectedMonth || getCurrentYearMonth()).split('-').map(Number);
  const daysCount = getDaysInMonth(monthYearNum, monthNum - 1);

  const schoolDays = useMemo(() => {
    return Array.from({ length: daysCount }, (_, i) => i + 1).filter((d) => {
      const iso = buildIsoDate(monthYearNum, monthNum - 1, d);
      return !getHolidayInfo(iso, yearHolidays).isHoliday;
    });
  }, [daysCount, monthYearNum, monthNum, yearHolidays]);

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

  const monthlyGrandTotals = useMemo(() => {
    const totals = { drank: 0, not_drank: 0, allergic: 0, absent: 0 };
    roomStudents.forEach((stu) => {
      schoolDays.forEach((d) => {
        const iso = buildIsoDate(monthYearNum, monthNum - 1, d);
        const st = monthlyMatrixMap.get(`${stu.id}_${iso}`);
        if (st) totals[st] += 1;
      });
    });
    return totals;
  }, [roomStudents, schoolDays, monthYearNum, monthNum, monthlyMatrixMap]);

  const computePrintScale = useCallback(() => {
    const el = printContainerRef.current;
    if (!el) return 1;

    const prevWidth = el.style.width;
    const prevMaxWidth = el.style.maxWidth;
    el.style.width = '1040px';
    el.style.maxWidth = '1040px';

    const contentWidth = Math.max(el.scrollWidth, 1040);
    const contentHeight = el.scrollHeight;

    el.style.width = prevWidth;
    el.style.maxWidth = prevMaxWidth;

    const scaleX = 1040 / contentWidth;
    const scaleY = 702 / Math.max(contentHeight, 1);
    const nextScale = Math.min(1, scaleX, scaleY);
    const clamped = Math.max(0.35, Math.floor(nextScale * 1000) / 1000);
    setPrintScale(clamped);
    return clamped;
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      computePrintScale();
    });
    window.addEventListener('beforeprint', computePrintScale);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('beforeprint', computePrintScale);
    };
  }, [
    computePrintScale,
    reportMode,
    selectedDate,
    selectedMonth,
    selectedRoomId,
    roomStudents.length,
    schoolDays.length,
  ]);

  const handlePrint = () => {
    const scale = computePrintScale();
    if (printContainerRef.current) {
      printContainerRef.current.style.setProperty('--print-scale', String(scale));
    }
    window.print();
  };

  const isCompactRows = roomStudents.length > 22;
  const isUltraCompactRows = roomStudents.length > 35;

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
            <h2 className="text-lg font-bold text-slate-900">พิมพ์รายงานข้อมูล (PDF ขาวดำ แนวนอน)</h2>
            <p className="text-xs sm:text-sm text-slate-500">
              เอกสารจัดรูปแบบตารางสีขาวดำแนวนอนพอดี 1 หน้ากระดาษ และไม่แสดงวันเสาร์-อาทิตย์หรือวันหยุดที่กำหนดไว้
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
              <ThaiDatePicker
                value={selectedDate}
                onChange={(d) => d && setSelectedDate(d)}
                holidays={yearHolidays}
                disableHolidays={true}
                academicYear={academicYear}
                restrictToAcademicYear={true}
              />
            ) : (
              <ThaiMonthPicker value={selectedMonth} onChange={setSelectedMonth} />
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              {restrictToTeacherId ? 'ห้องเรียนประจำชั้นของท่าน' : 'เลือกชั้นเรียน'}
            </label>
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              disabled={yearRooms.length === 0}
              className="w-full h-[42px] px-3.5 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#0C7C82] disabled:bg-slate-50"
            >
              {yearRooms.length === 0 && (
                <option value="">
                  {restrictToTeacherId ? '-- ยังไม่ได้กำหนดห้องประจำชั้น --' : '-- ยังไม่มีห้องเรียน --'}
                </option>
              )}
              {yearRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.displayName}
                  {prioritizedRoomIds.has(r.id) ? ' (ประจำชั้น)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handlePrint}
              disabled={!selectedRoom || (reportMode === 'daily' && dailyHolidayInfo.isHoliday)}
              className="w-full sm:w-auto h-[42px] px-5 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>พิมพ์รายงาน / PDF (ขาวดำ แนวนอน 1 หน้า)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Printable Sheet Document (Landscape, Strictly Black & White, Auto-Fit 1-Page) */}
      <div
        ref={printContainerRef}
        style={{ '--print-scale': printScale } as React.CSSProperties}
        className="bg-white border border-black rounded-xl p-4 sm:p-5 text-black print-only-container grayscale"
      >
        {/* Compact Official Black & White Report Header */}
        <div
          className={`flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-black ${
            isCompactRows ? 'pb-1.5 mb-1.5' : 'pb-2 mb-2.5'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 border border-black p-1 flex items-center justify-center shrink-0 overflow-hidden bg-white">
              {db.settings.logoUrl ? (
                <img
                  src={db.settings.logoUrl}
                  alt="โลโก้โรงเรียน"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain grayscale"
                />
              ) : (
                <Milk className="w-6 h-6 text-black" />
              )}
            </div>
            <div className="text-black">
              <h1 className="text-sm sm:text-base font-bold leading-tight text-black">
                {reportMode === 'daily'
                  ? 'รายงานการบันทึกการดื่มนมนักเรียนรายวัน'
                  : 'รายงานสรุปการดื่มนมนักเรียนประจำเดือน'}
              </h1>
              <p className="text-xs font-semibold text-black leading-tight mt-0.5">
                {db.settings.schoolName || 'โรงเรียน'}
                {db.settings.affiliation ? ` · ${db.settings.affiliation}` : ''}
              </p>
              <p className="text-[11px] text-black leading-tight mt-0.5">
                ปีการศึกษา {academicYear.name} · ชั้นเรียน{' '}
                <strong>{selectedRoom?.displayName || '-'}</strong>
                {homeroomTeacherNames.length > 0 && (
                  <> · ครูประจำชั้น: {homeroomTeacherNames.join(', ')}</>
                )}
              </p>
            </div>
          </div>

          <div className="text-center sm:text-right text-[11px] text-black shrink-0 leading-tight">
            <div className="font-bold text-xs text-black">
              {reportMode === 'daily'
                ? formatThaiDateFull(selectedDate)
                : `ประจำเดือน ${formatThaiMonthYear(selectedMonth)}`}
            </div>
            <div className="mt-0.5 tabular-nums text-black">
              จำนวนนักเรียนทั้งหมด {roomStudents.length} คน
            </div>
            {reportMode === 'monthly' && (
              <div className="mt-0.5 tabular-nums text-black">
                วันเปิดเรียนในเดือนนี้ {schoolDays.length} วัน
              </div>
            )}
          </div>
        </div>

        {/* Unassigned Homeroom Teacher Notice */}
        {restrictToTeacherId && yearRooms.length === 0 ? (
          <div className="border border-black p-6 text-center text-xs text-black my-4">
            <p className="font-bold">ยังไม่ได้รับมอบหมายห้องเรียนประจำชั้นในปีการศึกษา {academicYear.name}</p>
            <p className="mt-1">ครูประจำชั้นสามารถดูและพิมพ์รายงานได้เฉพาะชั้นเรียนของตนเองเท่านั้น</p>
          </div>
        ) : (
          <>
            {/* Report Body: Daily */}
            {reportMode === 'daily' && (
              <>
                {dailyHolidayInfo.isHoliday ? (
                  <div className="border border-black p-6 text-center text-xs text-black my-4">
                    <CalendarOff className="w-6 h-6 mx-auto mb-1.5 text-black" />
                    <p className="font-bold">
                      วันที่ {formatThaiDateFull(selectedDate)} เป็นวันหยุด ({dailyHolidayInfo.reason})
                    </p>
                    <p className="mt-1">ไม่แสดงตารางบันทึกการดื่มนมในวันหยุด กรุณาเลือกวันเปิดเรียนอื่น</p>
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto print-overflow-visible">
                      <table
                        className={`w-full leading-tight border-collapse border border-black text-black ${
                          isUltraCompactRows
                            ? 'text-[9.5px]'
                            : isCompactRows
                            ? 'text-[10px]'
                            : 'text-[11px]'
                        }`}
                      >
                        <thead>
                          <tr className="bg-white text-black">
                            <th
                              rowSpan={2}
                              className="border border-black px-2 py-1 w-12 text-center font-bold"
                            >
                              ลำดับ
                            </th>
                            <th
                              rowSpan={2}
                              className="border border-black px-2.5 py-1 text-left font-bold min-w-[190px]"
                            >
                              ชื่อ - นามสกุล
                            </th>
                            <th
                              colSpan={4}
                              className="border border-black px-2 py-1 text-center font-bold"
                            >
                              สถานะ
                            </th>
                            <th
                              rowSpan={2}
                              className="border border-black px-2.5 py-1 text-left font-bold min-w-[180px]"
                            >
                              หมายเหตุ
                            </th>
                          </tr>
                          <tr className="bg-white text-black">
                            <th className="border border-black px-2 py-1 w-20 text-center font-bold">
                              ดื่มนม
                            </th>
                            <th className="border border-black px-2 py-1 w-20 text-center font-bold">
                              ไม่ได้ดื่ม
                            </th>
                            <th className="border border-black px-2 py-1 w-20 text-center font-bold">
                              แพ้นม
                            </th>
                            <th className="border border-black px-2 py-1 w-20 text-center font-bold">
                              ไม่ได้มา
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {roomStudents.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="border border-black px-3 py-6 text-center text-black">
                                ไม่มีรายชื่อนักเรียนในห้องเรียนนี้
                              </td>
                            </tr>
                          ) : (
                            <>
                              {roomStudents.map((stu) => {
                                const rec = dailyRecordMap.get(stu.id);
                                const cellPy = isUltraCompactRows
                                  ? 'py-[1px]'
                                  : isCompactRows
                                  ? 'py-[2px]'
                                  : 'py-[3px]';
                                return (
                                  <tr key={stu.id} className="bg-white text-black">
                                    <td className={`border border-black px-2 ${cellPy} text-center tabular-nums`}>
                                      {stu.orderNo}
                                    </td>
                                    <td className={`border border-black px-2.5 ${cellPy}`}>
                                      {stu.fullName}
                                    </td>
                                    <td className={`border border-black px-2 ${cellPy} text-center`}>
                                      {rec?.status === 'drank' ? renderStatusSymbol('drank') : ''}
                                    </td>
                                    <td className={`border border-black px-2 ${cellPy} text-center`}>
                                      {rec?.status === 'not_drank' ? renderStatusSymbol('not_drank') : ''}
                                    </td>
                                    <td className={`border border-black px-2 ${cellPy} text-center`}>
                                      {rec?.status === 'allergic' ? renderStatusSymbol('allergic') : ''}
                                    </td>
                                    <td className={`border border-black px-2 ${cellPy} text-center`}>
                                      {rec?.status === 'absent' ? renderStatusSymbol('absent') : ''}
                                    </td>
                                    <td className={`border border-black px-2.5 ${cellPy}`}>
                                      {rec?.note || ''}
                                    </td>
                                  </tr>
                                );
                              })}
                              <tr className="bg-white font-bold text-black">
                                <td colSpan={2} className="border border-black px-2.5 py-1 text-right">
                                  รวม (คน)
                                </td>
                                <td className="border border-black px-2 py-1 text-center tabular-nums">
                                  {dailySummary.drank}
                                </td>
                                <td className="border border-black px-2 py-1 text-center tabular-nums">
                                  {dailySummary.not_drank}
                                </td>
                                <td className="border border-black px-2 py-1 text-center tabular-nums">
                                  {dailySummary.allergic}
                                </td>
                                <td className="border border-black px-2 py-1 text-center tabular-nums">
                                  {dailySummary.absent}
                                </td>
                                <td className="border border-black px-2.5 py-1 tabular-nums">
                                  ทั้งหมด {roomStudents.length} คน
                                </td>
                              </tr>
                            </>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Explanation Note inside Daily Document */}
                    <div className="mt-2 text-[10.5px] text-black flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="font-bold">หมายเหตุสัญลักษณ์:</span>
                      <span>
                        <strong>✓</strong> = ดื่มนม
                      </span>
                      <span>
                        <strong>✗</strong> = ไม่ได้ดื่ม
                      </span>
                      <span>
                        <strong>พ</strong> = แพ้นม
                      </span>
                      <span>
                        <strong>ข</strong> = ไม่ได้มา
                      </span>
                    </div>
                  </>
                )}
              </>
            )}

            {/* Report Body: Monthly Matrix (Excludes Sat-Sun & Holidays) */}
            {reportMode === 'monthly' && (
              <>
                <div className="overflow-x-auto print-overflow-visible">
                  <table
                    className={`w-full leading-tight border-collapse border border-black text-black ${
                      isUltraCompactRows ? 'text-[9px]' : 'text-[10px]'
                    }`}
                  >
                    <thead>
                      <tr className="bg-white text-black">
                        <th className="border border-black px-1 py-1 text-center w-7 font-bold">ที่</th>
                        <th className="border border-black px-1.5 py-1 text-left min-w-[130px] font-bold">
                          ชื่อ - นามสกุล
                        </th>
                        {schoolDays.map((d) => (
                          <th
                            key={d}
                            className="border border-black px-0.5 py-1 text-center w-6 tabular-nums font-bold"
                          >
                            {d}
                          </th>
                        ))}
                        <th className="border border-black px-1 py-1 text-center w-10 font-bold">
                          ดื่มนม
                        </th>
                        <th className="border border-black px-1 py-1 text-center w-11 font-bold">
                          ไม่ได้ดื่ม
                        </th>
                        <th className="border border-black px-1 py-1 text-center w-9 font-bold">
                          แพ้นม
                        </th>
                        <th className="border border-black px-1 py-1 text-center w-10 font-bold">
                          ไม่ได้มา
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {roomStudents.length === 0 ? (
                        <tr>
                          <td
                            colSpan={schoolDays.length + 6}
                            className="border border-black px-3 py-6 text-center text-black"
                          >
                            ไม่มีรายชื่อนักเรียนในห้องเรียนนี้
                          </td>
                        </tr>
                      ) : (
                        <>
                          {roomStudents.map((stu) => {
                            const totals = { drank: 0, not_drank: 0, allergic: 0, absent: 0 };
                            const cellPy = isUltraCompactRows ? 'py-[1px]' : 'py-[2px]';
                            return (
                              <tr key={stu.id} className="bg-white text-black">
                                <td className={`border border-black px-1 ${cellPy} text-center tabular-nums`}>
                                  {stu.orderNo}
                                </td>
                                <td className={`border border-black px-1.5 ${cellPy} whitespace-nowrap`}>
                                  {stu.fullName}
                                </td>
                                {schoolDays.map((d) => {
                                  const iso = buildIsoDate(monthYearNum, monthNum - 1, d);
                                  const st = monthlyMatrixMap.get(`${stu.id}_${iso}`);
                                  if (st) totals[st] += 1;
                                  return (
                                    <td
                                      key={d}
                                      className={`border border-black px-0.5 ${cellPy} text-center`}
                                    >
                                      {renderStatusSymbol(st)}
                                    </td>
                                  );
                                })}
                                <td className={`border border-black px-1 ${cellPy} text-center font-bold tabular-nums`}>
                                  {totals.drank}
                                </td>
                                <td className={`border border-black px-1 ${cellPy} text-center font-bold tabular-nums`}>
                                  {totals.not_drank}
                                </td>
                                <td className={`border border-black px-1 ${cellPy} text-center font-bold tabular-nums`}>
                                  {totals.allergic}
                                </td>
                                <td className={`border border-black px-1 ${cellPy} text-center font-bold tabular-nums`}>
                                  {totals.absent}
                                </td>
                              </tr>
                            );
                          })}
                          <tr className="bg-white font-bold text-black">
                            <td
                              colSpan={schoolDays.length + 2}
                              className="border border-black px-2 py-1 text-right"
                            >
                              รวมทั้งหมด (ครั้ง)
                            </td>
                            <td className="border border-black px-1 py-1 text-center tabular-nums">
                              {monthlyGrandTotals.drank}
                            </td>
                            <td className="border border-black px-1 py-1 text-center tabular-nums">
                              {monthlyGrandTotals.not_drank}
                            </td>
                            <td className="border border-black px-1 py-1 text-center tabular-nums">
                              {monthlyGrandTotals.allergic}
                            </td>
                            <td className="border border-black px-1 py-1 text-center tabular-nums">
                              {monthlyGrandTotals.absent}
                            </td>
                          </tr>
                        </>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Explanation Note inside Monthly Document */}
                <div className="mt-2 text-[10.5px] text-black flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-bold">หมายเหตุสัญลักษณ์:</span>
                  <span>
                    <strong>✓</strong> = ดื่มนม
                  </span>
                  <span>
                    <strong>✗</strong> = ไม่ได้ดื่ม
                  </span>
                  <span>
                    <strong>พ</strong> = แพ้นม
                  </span>
                  <span>
                    <strong>ข</strong> = ไม่ได้มา
                  </span>
                  <span>· ตารางไม่แสดงวันที่เป็นวันเสาร์-อาทิตย์ และวันหยุดตามปฏิทิน</span>
                </div>
              </>
            )}

            {/* Compact Signature Block (Plain Black, Stays on Same Landscape Page) */}
            <div
              className={`grid grid-cols-2 gap-8 text-center text-black print-break-inside-avoid ${
                isCompactRows ? 'mt-2.5 pt-1 text-[10px]' : 'mt-4 pt-2 text-[11px]'
              }`}
            >
              <div>
                <p>ลงชื่อ......................................................ผู้บันทึกข้อมูล</p>
                <p className="mt-0.5 text-black">
                  ({homeroomTeacherNames[0] || '......................................................'})
                </p>
                <p className="text-black">ครูประจำชั้น {selectedRoom?.displayName || ''}</p>
              </div>
              <div>
                <p>ลงชื่อ......................................................ผู้รับรอง</p>
                <p className="mt-0.5 text-black">
                  ({db.settings.directorName?.trim() || '......................................................'})
                </p>
                <p className="text-black">ผู้อำนวยการสถานศึกษา</p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
