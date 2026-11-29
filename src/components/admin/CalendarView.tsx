import React, { useState, useMemo } from 'react';
import {
  CalendarCheck,
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  CalendarOff,
} from 'lucide-react';
import { AcademicYear, Holiday } from '../../types';
import {
  THAI_DAYS_SHORT,
  THAI_MONTHS_FULL,
  buildIsoDate,
  formatThaiDate,
  getDaysInMonth,
  getTodayIsoDate,
  isWeekendIso,
  toBuddhistYear,
} from '../../utils/thaiDate';
import { confirmDelete, showWarning } from '../../utils/swal';
import { Modal } from '../ui/Modal';
import { ThaiDatePicker } from '../ui/ThaiDatePicker';
import { generateId } from '../../services/sheetsDb';

interface CalendarViewProps {
  academicYear?: AcademicYear;
  holidays: Holiday[];
  onSaveHolidays: (allHolidays: Holiday[]) => Promise<void>;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  academicYear,
  holidays,
  onSaveHolidays,
}) => {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Holiday | null>(null);
  const [dateInput, setDateInput] = useState('');
  const [nameInput, setNameInput] = useState('');

  const yearId = academicYear?.id || '';

  const yearHolidays = useMemo(
    () => holidays.filter((h) => h.academicYearId === yearId),
    [holidays, yearId]
  );

  const sortedHolidays = useMemo(
    () => [...yearHolidays].sort((a, b) => a.date.localeCompare(b.date)),
    [yearHolidays]
  );

  const holidayMap = useMemo(
    () => new Map(yearHolidays.map((h) => [h.date, h])),
    [yearHolidays]
  );

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const todayIso = getTodayIsoDate();

  if (!academicYear) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500">
        กรุณาเพิ่มและเลือกปีการศึกษาปัจจุบันในเมนู <strong>จัดการปีการศึกษา</strong> ก่อนจัดการปฏิทินวันหยุด
      </div>
    );
  }

  const openAddModal = (presetIso = '') => {
    setEditing(null);
    setDateInput(presetIso);
    setNameInput('');
    setModalOpen(true);
  };

  const openEditModal = (h: Holiday) => {
    setEditing(h);
    setDateInput(h.date);
    setNameInput(h.name);
    setModalOpen(true);
  };

  const handleDayClick = (iso: string) => {
    const existing = holidayMap.get(iso);
    if (existing) {
      openEditModal(existing);
      return;
    }
    const weekend = isWeekendIso(iso);
    if (weekend.isWeekend) {
      showWarning(
        `${formatThaiDate(iso)} เป็น${weekend.label}`,
        'ระบบกำหนดให้วันเสาร์-อาทิตย์เป็นวันหยุดอัตโนมัติอยู่แล้ว'
      );
      return;
    }
    openAddModal(iso);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateInput) {
      await showWarning('กรุณาเลือกวันที่วันหยุด');
      return;
    }
    if (!nameInput.trim()) {
      await showWarning('กรุณาระบุชื่อวันหยุดหรือเหตุผล');
      return;
    }

    const dup = yearHolidays.some((h) => h.date === dateInput && h.id !== editing?.id);
    if (dup) {
      await showWarning(
        'วันที่นี้ถูกกำหนดเป็นวันหยุดไว้แล้ว',
        'กรุณาแก้ไขรายการเดิมหรือเลือกวันที่อื่น'
      );
      return;
    }

    let updated: Holiday[];
    if (editing) {
      updated = holidays.map((h) =>
        h.id === editing.id
          ? { ...h, date: dateInput, name: nameInput.trim() }
          : h
      );
    } else {
      const newHoliday: Holiday = {
        id: generateId('hol'),
        academicYearId: yearId,
        date: dateInput,
        name: nameInput.trim(),
      };
      updated = [...holidays, newHoliday];
    }

    setModalOpen(false);
    await onSaveHolidays(updated);
  };

  const handleDelete = async (h: Holiday) => {
    const ok = await confirmDelete(
      `ลบวันหยุด "${h.name}"?`,
      `วันที่ ${formatThaiDate(h.date)} จะกลับมาเป็นวันเปิดเรียนปกติ`
    );
    if (!ok) return;
    await onSaveHolidays(holidays.filter((item) => item.id !== h.id));
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const yearOptions = Array.from({ length: 12 }, (_, i) => new Date().getFullYear() - 4 + i);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            ปฏิทินวันหยุดราชการและวันหยุดพิเศษ · ปีการศึกษา {academicYear.name}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            วันเสาร์-อาทิตย์ถูกกำหนดเป็นวันหยุดอัตโนมัติ · วันหยุดทั้งหมดจะแยกตามปีการศึกษา ไม่สามารถเช็คการดื่มนมและไม่แสดงในตารางรายงาน
          </p>
        </div>
        <button
          type="button"
          onClick={() => openAddModal('')}
          className="h-10 px-4 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>กำหนดวันหยุด</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Monthly Calendar */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-[#0C7C82]" />
              <h3 className="text-base font-bold text-slate-900">
                {THAI_MONTHS_FULL[viewMonth]} พ.ศ. {toBuddhistYear(viewYear)}
              </h3>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                aria-label="เดือนก่อนหน้า"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 cursor-pointer"
              >
                {THAI_MONTHS_FULL.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-[#0C7C82] tabular-nums cursor-pointer"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {toBuddhistYear(y)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                aria-label="เดือนถัดไป"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 mb-1.5">
            {THAI_DAYS_SHORT.map((d, idx) => (
              <div
                key={d}
                className={`text-center text-xs font-bold py-1.5 rounded-md ${
                  idx === 0 || idx === 6
                    ? 'bg-[#EF5350]/10 text-[#C62828]'
                    : 'bg-slate-50 text-slate-600'
                }`}
              >
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-16 rounded-xl bg-slate-50/40" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const iso = buildIsoDate(viewYear, viewMonth, day);
              const custom = holidayMap.get(iso);
              const weekend = isWeekendIso(iso);
              const isToday = iso === todayIso;

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleDayClick(iso)}
                  className={`h-16 p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                    custom
                      ? 'bg-[#FF8A65]/15 border-[#FF8A65]/60 hover:bg-[#FF8A65]/25'
                      : weekend.isWeekend
                      ? 'bg-[#EF5350]/8 border-[#EF5350]/25 text-[#C62828]'
                      : isToday
                      ? 'bg-[#35B4B0]/12 border-[#0C7C82] hover:bg-[#35B4B0]/20'
                      : 'bg-white border-slate-200 hover:border-[#35B4B0] hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      custom
                        ? 'text-[#C64B1B]'
                        : weekend.isWeekend
                        ? 'text-[#C62828]'
                        : isToday
                        ? 'text-[#0C7C82]'
                        : 'text-slate-700'
                    }`}
                  >
                    {day}
                  </span>
                  {custom ? (
                    <span className="text-[10px] font-semibold text-[#C64B1B] leading-tight line-clamp-2">
                      {custom.name}
                    </span>
                  ) : weekend.isWeekend ? (
                    <span className="text-[10px] text-[#C62828]/80 leading-tight">
                      หยุด ส-อา
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#EF5350]/20 border border-[#EF5350]/40 inline-block" />
              เสาร์-อาทิตย์ (วันหยุดอัตโนมัติ)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#FF8A65]/30 border border-[#FF8A65] inline-block" />
              วันหยุดที่กำหนดเพิ่มเติม (คลิกที่วันเพื่อเพิ่ม/แก้ไข)
            </span>
          </div>
        </div>

        {/* Custom Holidays List */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 bg-[#F8FCFC] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">รายการวันหยุดที่กำหนดเพิ่ม</h3>
              <p className="text-xs text-slate-500">ทั้งหมด {sortedHolidays.length} วัน</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[480px] divide-y divide-slate-100">
            {sortedHolidays.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-sm">
                <CalendarOff className="w-8 h-8 mx-auto mb-2 opacity-50" />
                ยังไม่มีวันหยุดที่กำหนดเพิ่มเติม (เสาร์-อาทิตย์เป็นวันหยุดอัตโนมัติ)
              </div>
            ) : (
              sortedHolidays.map((h) => (
                <div
                  key={h.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0C7C82] tabular-nums">
                      {formatThaiDate(h.date)}
                    </div>
                    <div className="text-sm font-semibold text-slate-800 truncate">{h.name}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(h)}
                      className="p-2 rounded-lg text-slate-500 hover:text-[#0C7C82] hover:bg-[#35B4B0]/12 cursor-pointer"
                      title="แก้ไข"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(h)}
                      className="p-2 rounded-lg text-slate-500 hover:text-[#D32F2F] hover:bg-[#EF5350]/12 cursor-pointer"
                      title="ลบ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Add/Edit Holiday Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'แก้ไขวันหยุด' : 'กำหนดวันหยุดเพิ่มเติม'}
        subtitle="วันเสาร์-อาทิตย์เป็นวันหยุดอัตโนมัติอยู่แล้ว"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              วันที่ (พ.ศ.) <span className="text-[#D32F2F]">*</span>
            </label>
            <ThaiDatePicker
              value={dateInput}
              onChange={setDateInput}
              holidays={yearHolidays}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              ชื่อวันหยุด / เหตุผล <span className="text-[#D32F2F]">*</span>
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="เช่น วันวิสาขบูชา, วันหยุดพิเศษ"
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82]"
              required
            />
          </div>
          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-10 px-4 rounded-lg border border-slate-200 text-slate-600 text-sm font-semibold cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-lg bg-[#0C7C82] text-white text-sm font-semibold cursor-pointer"
            >
              บันทึกวันหยุด
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
