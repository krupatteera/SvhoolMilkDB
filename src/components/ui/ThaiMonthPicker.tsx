import React from 'react';
import { THAI_MONTHS_FULL, toBuddhistYear } from '../../utils/thaiDate';

interface ThaiMonthPickerProps {
  value: string; // YYYY-MM
  onChange: (yearMonth: string) => void;
  className?: string;
}

export const ThaiMonthPicker: React.FC<ThaiMonthPickerProps> = ({
  value,
  onChange,
  className = '',
}) => {
  const [ceYearStr, monthStr] = (value || '').split('-');
  const currentYear = Number(ceYearStr) || new Date().getFullYear();
  const currentMonth = Number(monthStr) || new Date().getMonth() + 1;

  const yearOptions = Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - 4 + i);

  const handleChange = (newYear: number, newMonth: number) => {
    onChange(`${newYear}-${String(newMonth).padStart(2, '0')}`);
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <select
        value={currentMonth}
        onChange={(e) => handleChange(currentYear, Number(e.target.value))}
        className="h-[42px] px-3 bg-white border border-slate-200 hover:border-[#35B4B0] rounded-lg text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#35B4B0]/30 cursor-pointer"
      >
        {THAI_MONTHS_FULL.map((name, idx) => (
          <option key={name} value={idx + 1}>
            {name}
          </option>
        ))}
      </select>
      <select
        value={currentYear}
        onChange={(e) => handleChange(Number(e.target.value), currentMonth)}
        className="h-[42px] px-3 bg-white border border-slate-200 hover:border-[#35B4B0] rounded-lg text-sm font-semibold text-[#0C7C82] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#35B4B0]/30 cursor-pointer"
      >
        {yearOptions.map((y) => (
          <option key={y} value={y}>
            พ.ศ. {toBuddhistYear(y)}
          </option>
        ))}
      </select>
    </div>
  );
};
