import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  THAI_DAYS_SHORT,
  THAI_MONTHS_FULL,
  buildIsoDate,
  formatThaiDate,
  getDaysInMonth,
  getHolidayInfo,
  getTodayIsoDate,
  isDateInAcademicYear,
  toBuddhistYear,
} from '../../utils/thaiDate';
import { AcademicYear, Holiday } from '../../types';

interface ThaiDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  placeholder?: string;
  disabled?: boolean;
  holidays?: Holiday[];
  disableHolidays?: boolean;
  academicYear?: AcademicYear;
  restrictToAcademicYear?: boolean;
  className?: string;
}

export const ThaiDatePicker: React.FC<ThaiDatePickerProps> = ({
  value,
  onChange,
  placeholder = 'เลือกวันที่ (พ.ศ.)',
  disabled = false,
  holidays = [],
  disableHolidays = false,
  academicYear,
  restrictToAcademicYear = false,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const initialDate = (() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  })();

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);

  useEffect(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split('-').map(Number);
      setViewYear(y);
      setViewMonth(m - 1);
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const todayIso = getTodayIsoDate();
  const todayHolidayInfo = getHolidayInfo(todayIso, holidays);
  const todayTermInfo = restrictToAcademicYear
    ? isDateInAcademicYear(todayIso, academicYear)
    : { valid: true, termLabel: '', reason: '' };
  const todayBlocked =
    (disableHolidays && todayHolidayInfo.isHoliday) ||
    (restrictToAcademicYear && !todayTermInfo.valid);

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

  const yearOptions = Array.from({ length: 15 }, (_, i) => new Date().getFullYear() - 5 + i);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="w-full h-[42px] px-3.5 bg-white border border-slate-200 hover:border-[#35B4B0] rounded-lg flex items-center justify-between gap-2 text-sm text-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-[#35B4B0]/30 disabled:opacity-60 cursor-pointer"
      >
        <span className={`tabular-nums ${value ? 'font-medium text-slate-800' : 'text-slate-400'}`}>
          {value ? formatThaiDate(value) : placeholder}
        </span>
        <Calendar className="w-4 h-4 text-[#0C7C82] shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 top-[46px] z-50 w-[308px] bg-white border border-slate-200 rounded-xl shadow-xl p-3.5">
          {/* Header navigation */}
          <div className="flex items-center justify-between gap-1 mb-3">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
              aria-label="เดือนก่อนหน้า"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="text-sm font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 focus:outline-none cursor-pointer"
              >
                {THAI_MONTHS_FULL.map((mName, idx) => (
                  <option key={mName} value={idx}>
                    {mName}
                  </option>
                ))}
              </select>
              <select
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="text-sm font-semibold text-[#0C7C82] bg-slate-50 border border-slate-200 rounded-md px-2 py-1 tabular-nums focus:outline-none cursor-pointer"
              >
                {yearOptions.map((ceYear) => (
                  <option key={ceYear} value={ceYear}>
                    {toBuddhistYear(ceYear)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
              aria-label="เดือนถัดไป"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {THAI_DAYS_SHORT.map((d, idx) => (
              <div
                key={d}
                className={`text-center text-xs font-semibold py-1 ${
                  idx === 0 || idx === 6 ? 'text-[#D32F2F]' : 'text-slate-500'
                }`}
              >
                {d}
              </div>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const iso = buildIsoDate(viewYear, viewMonth, day);
              const isSelected = value === iso;
              const isToday = todayIso === iso;
              const hInfo = getHolidayInfo(iso, holidays);
              const termInfo = restrictToAcademicYear
                ? isDateInAcademicYear(iso, academicYear)
                : { valid: true, termLabel: '', reason: '' };
              const isOutOfTerm = restrictToAcademicYear && !termInfo.valid;
              const isBlocked = (disableHolidays && hInfo.isHoliday) || isOutOfTerm;

              const tooltip = hInfo.isHoliday
                ? `วันหยุด: ${hInfo.reason}`
                : isOutOfTerm
                ? termInfo.reason
                : formatThaiDate(iso);

              return (
                <button
                  key={day}
                  type="button"
                  disabled={isBlocked}
                  title={tooltip}
                  onClick={() => {
                    if (isBlocked) return;
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`h-8 rounded-lg text-xs font-medium tabular-nums transition-colors ${
                    isBlocked
                      ? hInfo.isHoliday
                        ? 'bg-[#EF5350]/10 text-[#D32F2F]/50 line-through cursor-not-allowed'
                        : 'bg-slate-100 text-slate-300 cursor-not-allowed'
                      : isSelected
                      ? 'bg-[#0C7C82] text-white font-bold shadow-sm cursor-pointer'
                      : hInfo.isHoliday
                      ? 'bg-[#EF5350]/12 text-[#C62828] font-semibold hover:bg-[#EF5350]/20 cursor-pointer'
                      : isToday
                      ? 'bg-[#35B4B0]/20 text-[#0C7C82] font-bold border border-[#35B4B0]/40 cursor-pointer'
                      : 'text-slate-700 hover:bg-slate-100 cursor-pointer'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Footer shortcuts */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={todayBlocked}
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
              }}
              className="text-[#0C7C82] hover:underline font-semibold cursor-pointer disabled:text-slate-400 disabled:no-underline disabled:cursor-not-allowed"
            >
              วันนี้ ({formatThaiDate(todayIso)})
              {disableHolidays && todayHolidayInfo.isHoliday
                ? ' · วันหยุด'
                : restrictToAcademicYear && !todayTermInfo.valid
                ? ' · นอกภาคเรียน'
                : ''}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ล้างค่า
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
