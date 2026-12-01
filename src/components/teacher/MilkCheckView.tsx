import React, { useState, useMemo, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserX,
  Save,
  Trash2,
  Pencil,
  CheckCheck,
  MessageSquareText,
  CalendarRange,
  Layers,
} from 'lucide-react';
import {
  AcademicYear,
  AppDatabase,
  MILK_STATUS_META,
  MilkRecord,
  MilkStatus,
  Teacher,
} from '../../types';
import {
  formatThaiDate,
  formatThaiMonthYear,
  getCurrentYearMonth,
  getHolidayInfo,
  getNearestSchoolDay,
  getSchoolDaysInMonth,
  getTodayIsoDate,
  isDateInAcademicYear,
} from '../../utils/thaiDate';
import { sortClassrooms } from '../../utils/sort';
import { confirmAction, confirmDelete, showWarning } from '../../utils/swal';
import { ThaiDatePicker } from '../ui/ThaiDatePicker';
import { ThaiMonthPicker } from '../ui/ThaiMonthPicker';
import { Modal } from '../ui/Modal';
import { generateId } from '../../services/sheetsDb';

interface MilkCheckViewProps {
  db: AppDatabase;
  teacher: Teacher;
  academicYearId: string;
  academicYear?: AcademicYear;
  onSaveMilkRecords: (allRecords: MilkRecord[]) => Promise<void>;
}

interface DraftRow {
  status: MilkStatus;
  note: string;
  existingId?: string;
}

export const MilkCheckView: React.FC<MilkCheckViewProps> = ({
  db,
  teacher,
  academicYearId,
  academicYear,
  onSaveMilkRecords,
}) => {
  const yearHolidays = useMemo(
    () => db.holidays.filter((h) => h.academicYearId === academicYearId),
    [db.holidays, academicYearId]
  );

  const [selectedDate, setSelectedDate] = useState(() =>
    getNearestSchoolDay(getTodayIsoDate(), yearHolidays, academicYear)
  );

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

  const holidayInfo = useMemo(
    () => getHolidayInfo(selectedDate, yearHolidays),
    [selectedDate, yearHolidays]
  );

  const termCheck = useMemo(
    () => isDateInAcademicYear(selectedDate, academicYear),
    [selectedDate, academicYear]
  );

  const yearRooms = useMemo(
    () => sortClassrooms(db.classrooms.filter((c) => c.academicYearId === academicYearId)),
    [db.classrooms, academicYearId]
  );

  const isStaff = Boolean(teacher.isStaff);

  const assignedRoomIds = useMemo(() => {
    return new Set(
      db.homeroomTeachers
        .filter((h) => h.academicYearId === academicYearId && h.teacherId === teacher.id)
        .map((h) => h.classroomId)
    );
  }, [db.homeroomTeachers, academicYearId, teacher.id]);

  // Staff can access ALL classrooms; homeroom teachers see strictly ONLY assigned classrooms
  const myRooms = useMemo(
    () => (isStaff ? yearRooms : yearRooms.filter((r) => assignedRoomIds.has(r.id))),
    [yearRooms, assignedRoomIds, isStaff]
  );

  const [selectedRoomId, setSelectedRoomId] = useState('');

  useEffect(() => {
    if (myRooms.length === 0) {
      setSelectedRoomId('');
    } else if (!selectedRoomId || !myRooms.some((r) => r.id === selectedRoomId)) {
      setSelectedRoomId(myRooms[0].id);
    }
  }, [myRooms, selectedRoomId]);

  const canCheckMilk = myRooms.length > 0 && !holidayInfo.isHoliday && termCheck.valid;

  const roomStudents = useMemo(
    () =>
      db.students
        .filter((s) => s.academicYearId === academicYearId && s.classroomId === selectedRoomId)
        .sort((a, b) => a.orderNo - b.orderNo),
    [db.students, academicYearId, selectedRoomId]
  );

  // Local draft map for editing current date + room
  const [drafts, setDrafts] = useState<Map<string, DraftRow>>(new Map());

  // Note Edit Modal
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteTargetStudent, setNoteTargetStudent] = useState<{ id: string; name: string } | null>(null);
  const [noteInput, setNoteInput] = useState('');

  // Staff Monthly Bulk Check Modal
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkRoomId, setBulkRoomId] = useState('');
  const [bulkMonth, setBulkMonth] = useState(getCurrentYearMonth());
  const [bulkStatus, setBulkStatus] = useState<MilkStatus>('drank');
  const [bulkNote, setBulkNote] = useState('');
  const [bulkOverwrite, setBulkOverwrite] = useState(true);

  const bulkSchoolDays = useMemo(
    () => getSchoolDaysInMonth(bulkMonth, yearHolidays, academicYear),
    [bulkMonth, yearHolidays, academicYear]
  );

  const bulkStudents = useMemo(
    () =>
      db.students
        .filter((s) => s.academicYearId === academicYearId && s.classroomId === bulkRoomId)
        .sort((a, b) => a.orderNo - b.orderNo),
    [db.students, academicYearId, bulkRoomId]
  );

  // Staff Daily All-Rooms Check Modal
  const [dailyAllModalOpen, setDailyAllModalOpen] = useState(false);
  const [dailyAllDate, setDailyAllDate] = useState(selectedDate);
  const [dailyAllRoomIds, setDailyAllRoomIds] = useState<string[]>([]);
  const [dailyAllStatus, setDailyAllStatus] = useState<MilkStatus>('drank');
  const [dailyAllNote, setDailyAllNote] = useState('');
  const [dailyAllOverwrite, setDailyAllOverwrite] = useState(true);

  const dailyAllTermCheck = useMemo(
    () => isDateInAcademicYear(dailyAllDate, academicYear),
    [dailyAllDate, academicYear]
  );
  const dailyAllHolidayInfo = useMemo(
    () => getHolidayInfo(dailyAllDate, yearHolidays),
    [dailyAllDate, yearHolidays]
  );

  const roomDailyProgress = useMemo(() => {
    return myRooms.map((room) => {
      const total = db.students.filter(
        (s) => s.academicYearId === academicYearId && s.classroomId === room.id
      ).length;
      const checked = db.milkRecords.filter(
        (m) =>
          m.academicYearId === academicYearId &&
          m.date === selectedDate &&
          m.classroomId === room.id
      ).length;
      return { room, total, checked };
    });
  }, [myRooms, db.students, db.milkRecords, academicYearId, selectedDate]);

  useEffect(() => {
    const existingMap = new Map<string, DraftRow>();
    const recordsForDay = db.milkRecords.filter(
      (m) =>
        m.academicYearId === academicYearId &&
        m.date === selectedDate &&
        m.classroomId === selectedRoomId
    );
    recordsForDay.forEach((rec) => {
      existingMap.set(rec.studentId, {
        status: rec.status,
        note: rec.note || '',
        existingId: rec.id,
      });
    });
    setDrafts(existingMap);
  }, [db.milkRecords, academicYearId, selectedDate, selectedRoomId]);

  const setStudentStatus = (studentId: string, status: MilkStatus) => {
    if (!canCheckMilk) return;
    setDrafts((prev) => {
      const next = new Map<string, DraftRow>(prev);
      const curr = next.get(studentId);
      next.set(studentId, {
        status,
        note: curr?.note || '',
        existingId: curr?.existingId,
      });
      return next;
    });
  };

  const handleMarkAllDrank = () => {
    if (!canCheckMilk) return;
    setDrafts((prev) => {
      const next = new Map<string, DraftRow>(prev);
      roomStudents.forEach((stu) => {
        const curr = next.get(stu.id);
        next.set(stu.id, {
          status: 'drank',
          note: curr?.note || '',
          existingId: curr?.existingId,
        });
      });
      return next;
    });
  };

  const openNoteModal = (studentId: string, studentName: string) => {
    if (!canCheckMilk) return;
    const curr = drafts.get(studentId);
    setNoteTargetStudent({ id: studentId, name: studentName });
    setNoteInput(curr?.note || '');
    setNoteModalOpen(true);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTargetStudent) return;
    setDrafts((prev) => {
      const next = new Map<string, DraftRow>(prev);
      const curr = next.get(noteTargetStudent.id);
      next.set(noteTargetStudent.id, {
        status: curr?.status || 'drank',
        note: noteInput.trim(),
        existingId: curr?.existingId,
      });
      return next;
    });
    setNoteModalOpen(false);
  };

  const handleClearStudentRecord = async (studentId: string, studentName: string) => {
    if (!canCheckMilk) return;
    const curr = drafts.get(studentId);
    if (!curr) return;

    const ok = await confirmDelete(
      `ลบการเช็คของ "${studentName}"?`,
      `ต้องการลบสถานะการดื่มนมและหมายเหตุของนักเรียนคนนี้ในวันที่ ${formatThaiDate(selectedDate)} ใช่หรือไม่`
    );
    if (!ok) return;

    // Remove from drafts and persist immediately if it existed in DB
    const nextDrafts = new Map(drafts);
    nextDrafts.delete(studentId);
    setDrafts(nextDrafts);

    if (curr.existingId) {
      await onSaveMilkRecords(db.milkRecords.filter((m) => m.id !== curr.existingId));
    }
  };

  const handleSaveAll = async () => {
    if (myRooms.length === 0) {
      await showWarning(
        'ยังไม่ได้รับมอบหมายห้องเรียนประจำชั้น',
        'กรุณาติดต่อผู้ดูแลระบบเพื่อกำหนดครูประจำชั้น'
      );
      return;
    }
    if (!termCheck.valid) {
      await showWarning('วันที่อยู่นอกช่วงปีการศึกษา', termCheck.reason);
      return;
    }
    if (holidayInfo.isHoliday) {
      await showWarning('ไม่สามารถบันทึกข้อมูลในวันหยุดได้', holidayInfo.reason);
      return;
    }
    if (!selectedDate || !selectedRoomId) {
      await showWarning('กรุณาเลือกวันที่และชั้นเรียน');
      return;
    }
    if (drafts.size === 0) {
      await showWarning('ยังไม่มีรายการที่เช็ค', 'กรุณาเลือกสถานะการดื่มนมอย่างน้อย 1 คน');
      return;
    }

    const nowIso = new Date().toISOString();
    const unaffected = db.milkRecords.filter(
      (m) =>
        !(
          m.academicYearId === academicYearId &&
          m.date === selectedDate &&
          m.classroomId === selectedRoomId
        )
    );

    const newForDay: MilkRecord[] = [];
    roomStudents.forEach((stu) => {
      const d = drafts.get(stu.id);
      if (d) {
        newForDay.push({
          id: d.existingId || generateId('mlk'),
          academicYearId,
          date: selectedDate,
          classroomId: selectedRoomId,
          studentId: stu.id,
          status: d.status,
          note: d.note,
          recordedBy: teacher.fullName,
          updatedAt: nowIso,
        });
      }
    });

    await onSaveMilkRecords([...unaffected, ...newForDay]);
  };

  const openBulkMonthModal = () => {
    if (!isStaff || myRooms.length === 0) return;
    setBulkRoomId(selectedRoomId || myRooms[0].id);
    setBulkMonth(selectedDate ? selectedDate.slice(0, 7) : getCurrentYearMonth());
    setBulkStatus('drank');
    setBulkNote('');
    setBulkOverwrite(true);
    setBulkModalOpen(true);
  };

  const handleSaveBulkMonth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkRoomId) {
      await showWarning('กรุณาเลือกห้องเรียน');
      return;
    }
    if (bulkStudents.length === 0) {
      await showWarning('ไม่มีรายชื่อนักเรียนในห้องเรียนนี้');
      return;
    }
    if (bulkSchoolDays.length === 0) {
      await showWarning(
        'ไม่พบวันเปิดเรียนในเดือนที่เลือก',
        'เดือนที่เลือกไม่มีวันเปิดเรียนตามปฏิทินและช่วงภาคเรียนของปีการศึกษานี้'
      );
      return;
    }

    const roomObj = myRooms.find((r) => r.id === bulkRoomId);
    const statusLabel = MILK_STATUS_META[bulkStatus].label;
    const totalCount = bulkStudents.length * bulkSchoolDays.length;

    const ok = await confirmAction(
      `เช็คการดื่มนมทั้งเดือน ห้อง ${roomObj?.displayName || ''}?`,
      `เดือน ${formatThaiMonthYear(bulkMonth)} (${bulkSchoolDays.length} วันเปิดเรียน × ${bulkStudents.length} คน = ${totalCount} รายการ) สถานะ "${statusLabel}"`
    );
    if (!ok) return;

    const daySet = new Set(bulkSchoolDays);
    const nowIso = new Date().toISOString();
    const existingMap = new Map<string, MilkRecord>();
    const untouched: MilkRecord[] = [];

    db.milkRecords.forEach((m) => {
      if (
        m.academicYearId === academicYearId &&
        m.classroomId === bulkRoomId &&
        daySet.has(m.date)
      ) {
        existingMap.set(`${m.studentId}_${m.date}`, m);
      } else {
        untouched.push(m);
      }
    });

    const updatedRoomMonth: MilkRecord[] = [];
    bulkSchoolDays.forEach((isoDate) => {
      bulkStudents.forEach((stu) => {
        const key = `${stu.id}_${isoDate}`;
        const existing = existingMap.get(key);
        if (existing && !bulkOverwrite) {
          updatedRoomMonth.push(existing);
        } else {
          updatedRoomMonth.push({
            id: existing?.id || generateId('mlk'),
            academicYearId,
            date: isoDate,
            classroomId: bulkRoomId,
            studentId: stu.id,
            status: bulkStatus,
            note: bulkNote.trim(),
            recordedBy: teacher.fullName,
            updatedAt: nowIso,
          });
        }
      });
    });

    setBulkModalOpen(false);
    setSelectedRoomId(bulkRoomId);
    await onSaveMilkRecords([...untouched, ...updatedRoomMonth]);
  };

  const openDailyAllRoomsModal = () => {
    if (!isStaff || myRooms.length === 0) return;
    setDailyAllDate(selectedDate);
    setDailyAllRoomIds(myRooms.map((r) => r.id));
    setDailyAllStatus('drank');
    setDailyAllNote('');
    setDailyAllOverwrite(true);
    setDailyAllModalOpen(true);
  };

  const toggleDailyAllRoom = (roomId: string) => {
    setDailyAllRoomIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId]
    );
  };

  const selectUncheckedRoomsForDailyAll = () => {
    const uncheckedIds = myRooms
      .filter((room) => {
        const total = db.students.filter(
          (s) => s.academicYearId === academicYearId && s.classroomId === room.id
        ).length;
        const checked = db.milkRecords.filter(
          (m) =>
            m.academicYearId === academicYearId &&
            m.date === dailyAllDate &&
            m.classroomId === room.id
        ).length;
        return total > 0 && checked < total;
      })
      .map((r) => r.id);
    setDailyAllRoomIds(uncheckedIds);
  };

  const handleSaveDailyAllRooms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dailyAllTermCheck.valid) {
      await showWarning('วันที่อยู่นอกช่วงปีการศึกษา', dailyAllTermCheck.reason);
      return;
    }
    if (dailyAllHolidayInfo.isHoliday) {
      await showWarning('ไม่สามารถบันทึกข้อมูลในวันหยุดได้', dailyAllHolidayInfo.reason);
      return;
    }
    if (dailyAllRoomIds.length === 0) {
      await showWarning('กรุณาเลือกห้องเรียนอย่างน้อย 1 ห้อง');
      return;
    }

    const selectedRoomSet = new Set(dailyAllRoomIds);
    const targetStudents = db.students.filter(
      (s) => s.academicYearId === academicYearId && selectedRoomSet.has(s.classroomId)
    );
    if (targetStudents.length === 0) {
      await showWarning('ไม่พบรายชื่อนักเรียนในห้องเรียนที่เลือก');
      return;
    }

    const statusLabel = MILK_STATUS_META[dailyAllStatus].label;
    const ok = await confirmAction(
      `เช็คการดื่มนมรายวัน ${dailyAllRoomIds.length} ห้องเรียน?`,
      `วันที่ ${formatThaiDate(dailyAllDate)} · นักเรียนทั้งหมด ${targetStudents.length} คน · สถานะ "${statusLabel}"`
    );
    if (!ok) return;

    const nowIso = new Date().toISOString();
    const existingMap = new Map<string, MilkRecord>();
    const untouched: MilkRecord[] = [];

    db.milkRecords.forEach((m) => {
      if (
        m.academicYearId === academicYearId &&
        m.date === dailyAllDate &&
        selectedRoomSet.has(m.classroomId)
      ) {
        existingMap.set(`${m.classroomId}_${m.studentId}`, m);
      } else {
        untouched.push(m);
      }
    });

    const newForDay: MilkRecord[] = [];
    targetStudents.forEach((stu) => {
      const key = `${stu.classroomId}_${stu.id}`;
      const existing = existingMap.get(key);
      if (existing && !dailyAllOverwrite) {
        newForDay.push(existing);
      } else {
        newForDay.push({
          id: existing?.id || generateId('mlk'),
          academicYearId,
          date: dailyAllDate,
          classroomId: stu.classroomId,
          studentId: stu.id,
          status: dailyAllStatus,
          note: dailyAllNote.trim(),
          recordedBy: teacher.fullName,
          updatedAt: nowIso,
        });
      }
    });

    setDailyAllModalOpen(false);
    setSelectedDate(dailyAllDate);
    await onSaveMilkRecords([...untouched, ...newForDay]);
  };

  const summary = useMemo(() => {
    const c = { drank: 0, not_drank: 0, allergic: 0, absent: 0 };
    drafts.forEach((d) => {
      c[d.status] += 1;
    });
    return c;
  }, [drafts]);

  const statusButtons: Array<{
    key: MilkStatus;
    label: string;
    icon: React.ReactNode;
    activeClass: string;
  }> = [
    {
      key: 'drank',
      label: 'ดื่มนม',
      icon: <CheckCircle2 className="w-4 h-4" />,
      activeClass: 'bg-[#26A69A] text-white border-[#26A69A] shadow-sm',
    },
    {
      key: 'not_drank',
      label: 'ไม่ได้ดื่ม',
      icon: <XCircle className="w-4 h-4" />,
      activeClass: 'bg-[#FBC02D] text-slate-900 border-[#FBC02D] shadow-sm',
    },
    {
      key: 'allergic',
      label: 'แพ้นม',
      icon: <AlertTriangle className="w-4 h-4" />,
      activeClass: 'bg-[#FF8A65] text-white border-[#FF8A65] shadow-sm',
    },
    {
      key: 'absent',
      label: 'ไม่ได้มา',
      icon: <UserX className="w-4 h-4" />,
      activeClass: 'bg-[#EF5350] text-white border-[#EF5350] shadow-sm',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Controls Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">เช็คการดื่มนมนักเรียน</h2>
            <p className="text-xs sm:text-sm text-slate-500">
              {isStaff
                ? 'สิทธิ์เจ้าหน้าที่: เช็คการดื่มนมได้ทุกห้องเรียน และเช็คทั้งเดือนในครั้งเดียว'
                : 'แสดงเฉพาะห้องเรียนประจำชั้นของท่าน'}
              {' · '}ยึดวันที่เปิดเรียนตามปีการศึกษา {academicYear?.name || '-'}
              {termCheck.valid ? ` (${termCheck.termLabel})` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isStaff && (
              <>
                <button
                  type="button"
                  onClick={openDailyAllRoomsModal}
                  disabled={myRooms.length === 0}
                  className="h-10 px-3.5 rounded-lg border border-[#0C7C82] bg-[#0C7C82]/8 text-[#0C7C82] hover:bg-[#0C7C82]/15 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <Layers className="w-4 h-4" />
                  <span>เช็ครายวันทุกห้อง (เจ้าหน้าที่)</span>
                </button>
                <button
                  type="button"
                  onClick={openBulkMonthModal}
                  disabled={myRooms.length === 0}
                  className="h-10 px-3.5 rounded-lg border border-[#0288D1] bg-[#0288D1]/8 text-[#0288D1] hover:bg-[#0288D1]/15 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <CalendarRange className="w-4 h-4" />
                  <span>เช็คดื่มนมทั้งเดือน (เจ้าหน้าที่)</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleMarkAllDrank}
              disabled={roomStudents.length === 0 || !canCheckMilk}
              className="h-10 px-3.5 rounded-lg border border-[#26A69A] text-[#0C7C82] hover:bg-[#26A69A]/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <CheckCheck className="w-4 h-4" />
              <span>เช็คดื่มนมทั้งหมด</span>
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={roomStudents.length === 0 || !canCheckMilk}
              className="h-10 px-5 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-sm font-semibold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>บันทึกข้อมูลลง Google Sheets</span>
            </button>
          </div>
        </div>

        {/* Unassigned Homeroom Teacher Warning (Regular Teachers Only) */}
        {!isStaff && myRooms.length === 0 && (
          <div className="rounded-xl bg-[#FFCA28]/18 border border-[#FBC02D]/50 px-4 py-3 flex items-center gap-3 text-sm text-[#9A6B00]">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div>
              <span className="font-bold">ยังไม่ได้รับมอบหมายห้องเรียนประจำชั้น: </span>
              <span>
                คุณครูจะเช็คการดื่มนมได้เฉพาะชั้นเรียนของตนเองเท่านั้น กรุณาติดต่อผู้ดูแลระบบเพื่อกำหนดครูประจำชั้น
              </span>
            </div>
          </div>
        )}

        {isStaff && myRooms.length === 0 && (
          <div className="rounded-xl bg-[#FFCA28]/18 border border-[#FBC02D]/50 px-4 py-3 flex items-center gap-3 text-sm text-[#9A6B00]">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div>
              <span className="font-bold">ยังไม่มีข้อมูลห้องเรียนในปีการศึกษาปัจจุบัน: </span>
              <span>กรุณาให้ผู้ดูแลระบบเพิ่มชั้นเรียนและห้องเรียนก่อน</span>
            </div>
          </div>
        )}

        {/* Academic Year Term Date Warning Banner */}
        {!termCheck.valid && (
          <div className="rounded-xl bg-[#EF5350]/10 border border-[#EF5350]/30 px-4 py-3 flex items-center gap-3 text-sm text-[#C62828]">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div>
              <span className="font-bold">วันที่ {formatThaiDate(selectedDate)} ไม่สามารถเช็คชื่อได้: </span>
              <span>{termCheck.reason}</span>
            </div>
          </div>
        )}

        {/* Holiday Warning Banner */}
        {termCheck.valid && holidayInfo.isHoliday && (
          <div className="rounded-xl bg-[#EF5350]/10 border border-[#EF5350]/30 px-4 py-3 flex items-center gap-3 text-sm text-[#C62828]">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div>
              <span className="font-bold">วันที่ {formatThaiDate(selectedDate)} เป็นวันหยุด: </span>
              <span>{holidayInfo.reason} — ไม่สามารถเช็คการดื่มนมได้ กรุณาเลือกวันเปิดเรียนอื่น</span>
            </div>
          </div>
        )}

        {/* Date & Classroom Pickers */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">วันที่เช็คชื่อ (พ.ศ.)</label>
            <ThaiDatePicker
              value={selectedDate}
              onChange={(d) => d && setSelectedDate(d)}
              holidays={yearHolidays}
              disableHolidays={true}
              academicYear={academicYear}
              restrictToAcademicYear={true}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              {isStaff ? 'เลือกห้องเรียน (สิทธิ์เจ้าหน้าที่ · ทุกห้อง)' : 'ห้องเรียนประจำชั้นของท่าน'}
            </label>
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              disabled={myRooms.length === 0}
              className="w-full h-[42px] px-3.5 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#0C7C82] disabled:bg-slate-50"
            >
              {myRooms.length === 0 ? (
                <option value="">
                  {isStaff ? '-- ยังไม่มีห้องเรียน --' : '-- ยังไม่ได้กำหนดห้องประจำชั้น --'}
                </option>
              ) : (
                myRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.displayName}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`px-2.5 py-1 rounded-md font-semibold ${MILK_STATUS_META.drank.bgLight} ${MILK_STATUS_META.drank.textDark}`}>
              ดื่มนม {summary.drank}
            </span>
            <span className={`px-2.5 py-1 rounded-md font-semibold ${MILK_STATUS_META.not_drank.bgLight} ${MILK_STATUS_META.not_drank.textDark}`}>
              ไม่ได้ดื่ม {summary.not_drank}
            </span>
            <span className={`px-2.5 py-1 rounded-md font-semibold ${MILK_STATUS_META.allergic.bgLight} ${MILK_STATUS_META.allergic.textDark}`}>
              แพ้นม {summary.allergic}
            </span>
            <span className={`px-2.5 py-1 rounded-md font-semibold ${MILK_STATUS_META.absent.bgLight} ${MILK_STATUS_META.absent.textDark}`}>
              ไม่ได้มา {summary.absent}
            </span>
          </div>
        </div>

        {/* Staff Quick Classroom Switcher with Daily Progress */}
        {isStaff && roomDailyProgress.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <div className="text-xs font-bold text-slate-600 mb-2">
              สลับห้องเรียนอย่างรวดเร็ว · สถานะวันที่ {formatThaiDate(selectedDate)}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {roomDailyProgress.map(({ room, total, checked }) => {
                const isSelected = room.id === selectedRoomId;
                const isDone = total > 0 && checked >= total;
                const isPartial = checked > 0 && checked < total;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setSelectedRoomId(room.id)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer tabular-nums ${
                      isSelected
                        ? 'bg-[#0C7C82] text-white border-[#0C7C82] shadow-sm'
                        : isDone
                        ? 'bg-[#26A69A]/10 text-[#0C7C82] border-[#26A69A]/30 hover:bg-[#26A69A]/20'
                        : isPartial
                        ? 'bg-[#FFCA28]/18 text-[#9A6B00] border-[#FBC02D]/40 hover:bg-[#FFCA28]/30'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-[#0C7C82]'
                    }`}
                  >
                    <span>{room.displayName}</span>
                    <span className="opacity-80">
                      ({checked}/{total})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Student Milk Check Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FCFC] text-slate-600 text-xs border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold w-20">ลำดับ</th>
                <th className="px-4 py-3 font-semibold min-w-[180px]">ชื่อนักเรียน</th>
                <th className="px-4 py-3 font-semibold min-w-[360px]">สถานะการดื่มนม</th>
                <th className="px-4 py-3 font-semibold min-w-[200px]">หมายเหตุ</th>
                <th className="px-4 py-3 font-semibold text-right w-28">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {roomStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                    {myRooms.length === 0
                      ? 'ยังไม่ได้กำหนดห้องเรียนประจำชั้นให้กับท่าน'
                      : 'ยังไม่มีรายชื่อนักเรียนในห้องเรียนนี้'}
                  </td>
                </tr>
              ) : (
                roomStudents.map((stu) => {
                  const draft = drafts.get(stu.id);
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3 tabular-nums font-semibold text-slate-500">
                        {stu.orderNo}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{stu.fullName}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {statusButtons.map((btn) => {
                            const active = draft?.status === btn.key;
                            return (
                              <button
                                key={btn.key}
                                type="button"
                                disabled={!canCheckMilk}
                                onClick={() => setStudentStatus(stu.id, btn.key)}
                                className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${
                                  active
                                    ? btn.activeClass
                                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                                }`}
                              >
                                {btn.icon}
                                <span>{btn.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {draft?.note ? (
                          <button
                            type="button"
                            disabled={!canCheckMilk}
                            onClick={() => openNoteModal(stu.id, stu.fullName)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#35B4B0]/15 text-xs text-slate-700 max-w-[220px] truncate cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            title="คลิกเพื่อแก้ไขหมายเหตุ"
                          >
                            <MessageSquareText className="w-3.5 h-3.5 text-[#0C7C82] shrink-0" />
                            <span className="truncate">{draft.note}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canCheckMilk}
                            onClick={() => openNoteModal(stu.id, stu.fullName)}
                            className="text-xs text-slate-400 hover:text-[#0C7C82] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            + เพิ่มหมายเหตุ
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!canCheckMilk}
                          onClick={() => openNoteModal(stu.id, stu.fullName)}
                          className="p-2 rounded-lg text-slate-500 hover:text-[#0C7C82] hover:bg-[#35B4B0]/12 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          title="แก้ไขหมายเหตุ"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {draft && (
                          <button
                            type="button"
                            disabled={!canCheckMilk}
                            onClick={() => handleClearStudentRecord(stu.id, stu.fullName)}
                            className="p-2 rounded-lg text-slate-500 hover:text-[#D32F2F] hover:bg-[#EF5350]/12 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            title="ลบรายการเช็คนี้"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      {/* Note Edit Modal */}
      <Modal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        title="หมายเหตุการดื่มนม"
        subtitle={noteTargetStudent?.name}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveNote} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              รายละเอียดหมายเหตุ
            </label>
            <textarea
              rows={3}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="เช่น ท้องเสีย, ลาป่วย, นำนมกลับบ้าน..."
              className="w-full p-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82]"
            />
          </div>
          <div className="flex justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setNoteInput('');
              }}
              className="h-9 px-3 rounded-lg text-xs font-semibold text-[#D32F2F] hover:bg-[#EF5350]/10 cursor-pointer"
            >
              ล้างข้อความ
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                className="h-9 px-4 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#0C7C82] text-white text-xs font-semibold cursor-pointer"
              >
                บันทึกหมายเหตุ
              </button>
            </div>
          </div>
        </form>
      </Modal>
      {/* Staff Monthly Bulk Check Modal */}
      <Modal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        title="เช็คการดื่มนมรายห้องทั้งเดือน (สิทธิ์เจ้าหน้าที่)"
        subtitle={`ปีการศึกษา ${academicYear?.name || '-'} · บันทึกเฉพาะวันเปิดเรียน (เว้นเสาร์-อาทิตย์ และวันหยุดอัตโนมัติ)`}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveBulkMonth} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                เลือกห้องเรียน
              </label>
              <select
                value={bulkRoomId}
                onChange={(e) => setBulkRoomId(e.target.value)}
                className="w-full h-[42px] px-3 border border-slate-200 rounded-lg text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#0C7C82]"
                required
              >
                {myRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.displayName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                เลือกเดือน / ปี พ.ศ.
              </label>
              <ThaiMonthPicker value={bulkMonth} onChange={setBulkMonth} />
            </div>
          </div>

          <div className="rounded-xl bg-[#F8FCFC] border border-[#35B4B0]/40 p-3.5 text-xs space-y-1">
            <div className="font-bold text-[#0C7C82]">
              สรุปขอบเขตการบันทึกเดือน {formatThaiMonthYear(bulkMonth)}
            </div>
            <div className="text-slate-600 tabular-nums">
              นักเรียนในห้อง: <strong>{bulkStudents.length}</strong> คน · วันเปิดเรียนตามปีการศึกษา:{' '}
              <strong>{bulkSchoolDays.length}</strong> วัน
            </div>
            {bulkSchoolDays.length === 0 ? (
              <div className="text-[#D32F2F] font-semibold">
                ไม่พบวันเปิดเรียนตามภาคเรียนที่ 1/2 ของปีการศึกษา {academicYear?.name || ''} ในเดือนนี้
              </div>
            ) : (
              <div className="text-slate-500 tabular-nums">
                จะบันทึกทั้งหมด {bulkStudents.length * bulkSchoolDays.length} รายการ (ไม่รวมวันเสาร์-อาทิตย์ และวันหยุดตามปฏิทิน)
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              สถานะการดื่มนมทั้งเดือน
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {statusButtons.map((btn) => {
                const active = bulkStatus === btn.key;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={() => setBulkStatus(btn.key)}
                    className={`h-10 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      active
                        ? btn.activeClass
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {btn.icon}
                    <span>{btn.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              หมายเหตุร่วม (ไม่บังคับ)
            </label>
            <input
              type="text"
              value={bulkNote}
              onChange={(e) => setBulkNote(e.target.value)}
              placeholder="เช่น เช็คดื่มนมประจำเดือน..."
              className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82]"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={bulkOverwrite}
              onChange={(e) => setBulkOverwrite(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-[#0C7C82] focus:ring-[#0C7C82]"
            />
            <span>
              <strong>บันทึกทับข้อมูลเดิม</strong> หากในเดือนนี้มีวันที่เคยเช็คไว้แล้ว (หากไม่ติ๊ก ระบบจะเติมเฉพาะวันที่ยังไม่ได้เช็ค)
            </span>
          </label>

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBulkModalOpen(false)}
              className="h-10 px-4 rounded-lg border border-slate-200 text-slate-600 text-sm font-semibold cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={bulkStudents.length === 0 || bulkSchoolDays.length === 0}
              className="h-10 px-5 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4" />
              <span>ยืนยันเช็คทั้งเดือน</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Staff Daily All-Rooms Check Modal */}
      <Modal
        open={dailyAllModalOpen}
        onClose={() => setDailyAllModalOpen(false)}
        title="เช็คการดื่มนมรายวันทุกห้องเรียน (สิทธิ์เจ้าหน้าที่)"
        subtitle={`ปีการศึกษา ${academicYear?.name || '-'} · เลือกห้องเรียนและสถานะเพื่อบันทึกพร้อมกันในวันเดียว`}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveDailyAllRooms} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              วันที่ต้องการเช็ค (พ.ศ.)
            </label>
            <ThaiDatePicker
              value={dailyAllDate}
              onChange={(d) => d && setDailyAllDate(d)}
              holidays={yearHolidays}
              disableHolidays={true}
              academicYear={academicYear}
              restrictToAcademicYear={true}
            />
          </div>

          {(!dailyAllTermCheck.valid || dailyAllHolidayInfo.isHoliday) && (
            <div className="rounded-lg bg-[#EF5350]/10 border border-[#EF5350]/30 px-3 py-2 text-xs text-[#C62828] font-medium">
              {!dailyAllTermCheck.valid
                ? dailyAllTermCheck.reason
                : `วันหยุด: ${dailyAllHolidayInfo.reason}`}
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className="text-xs font-bold text-slate-700">
                เลือกห้องเรียน ({dailyAllRoomIds.length}/{myRooms.length} ห้อง)
              </label>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setDailyAllRoomIds(myRooms.map((r) => r.id))}
                  className="text-[#0C7C82] font-semibold hover:underline cursor-pointer"
                >
                  เลือกทุกห้อง
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={selectUncheckedRoomsForDailyAll}
                  className="text-[#0288D1] font-semibold hover:underline cursor-pointer"
                >
                  เฉพาะห้องที่ยังไม่เช็คครบ
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setDailyAllRoomIds([])}
                  className="text-slate-500 hover:underline cursor-pointer"
                >
                  ล้างการเลือก
                </button>
              </div>
            </div>

            <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl p-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2">
              {myRooms.map((room) => {
                const checked = dailyAllRoomIds.includes(room.id);
                const total = db.students.filter(
                  (s) => s.academicYearId === academicYearId && s.classroomId === room.id
                ).length;
                const doneCount = db.milkRecords.filter(
                  (m) =>
                    m.academicYearId === academicYearId &&
                    m.date === dailyAllDate &&
                    m.classroomId === room.id
                ).length;
                return (
                  <label
                    key={room.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#35B4B0]/12 border-[#0C7C82] text-slate-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDailyAllRoom(room.id)}
                        className="accent-[#0C7C82] rounded"
                      />
                      <span className="truncate">{room.displayName}</span>
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                      {doneCount}/{total}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              สถานะการดื่มนม
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {statusButtons.map((btn) => {
                const active = dailyAllStatus === btn.key;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={() => setDailyAllStatus(btn.key)}
                    className={`h-10 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      active
                        ? btn.activeClass
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {btn.icon}
                    <span>{btn.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              หมายเหตุร่วม (ไม่บังคับ)
            </label>
            <input
              type="text"
              value={dailyAllNote}
              onChange={(e) => setDailyAllNote(e.target.value)}
              placeholder="เช่น เจ้าหน้าที่บันทึกประจำวัน..."
              className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82]"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dailyAllOverwrite}
              onChange={(e) => setDailyAllOverwrite(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-[#0C7C82] focus:ring-[#0C7C82]"
            />
            <span>
              <strong>บันทึกทับข้อมูลเดิม</strong> ของนักเรียนที่เช็คไว้แล้วในวันนี้ (หากไม่ติ๊ก จะเติมเฉพาะนักเรียนที่ยังไม่ได้เช็ค)
            </span>
          </label>

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDailyAllModalOpen(false)}
              className="h-10 px-4 rounded-lg border border-slate-200 text-slate-600 text-sm font-semibold cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={
                dailyAllRoomIds.length === 0 ||
                !dailyAllTermCheck.valid ||
                dailyAllHolidayInfo.isHoliday
              }
              className="h-10 px-5 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4" />
              <span>ยืนยันเช็ครายวัน</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
