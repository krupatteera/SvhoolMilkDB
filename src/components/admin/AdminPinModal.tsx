import React, { useState, useEffect } from 'react';
import { Delete, ShieldCheck, X, RotateCcw } from 'lucide-react';

interface AdminPinModalProps {
  open: boolean;
  onClose: () => void;
  onVerify: (pin: string) => boolean | Promise<boolean>;
  title?: string;
  subtitle?: string;
}

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  open,
  onClose,
  onVerify,
  title = 'เข้าสู่ระบบผู้ดูแลระบบ',
  subtitle = 'กรุณากรอกรหัสผ่าน PIN 6 หลัก (ค่าเริ่มต้น 000000)',
}) => {
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (open) {
      setPin('');
      setErrorMsg('');
    }
  }, [open]);

  if (!open) return null;

  const handleDigit = async (digit: string) => {
    if (pin.length >= 6) return;
    setErrorMsg('');
    const next = pin + digit;
    setPin(next);

    if (next.length === 6) {
      const ok = await onVerify(next);
      if (!ok) {
        setErrorMsg('รหัส PIN 6 หลักไม่ถูกต้อง กรุณาลองใหม่');
        setTimeout(() => setPin(''), 350);
      }
    }
  };

  const handleBackspace = () => {
    setErrorMsg('');
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setErrorMsg('');
    setPin('');
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[3px] no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0C7C82] to-[#35B4B0] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight">{title}</h3>
              <p className="text-xs text-white/85">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {/* 6-digit PIN display */}
          <div className="flex items-center justify-center gap-2.5 mb-3">
            {Array.from({ length: 6 }).map((_, idx) => {
              const filled = idx < pin.length;
              return (
                <div
                  key={idx}
                  className={`w-10 h-12 rounded-xl border-2 flex items-center justify-center transition-all ${
                    errorMsg
                      ? 'border-[#D32F2F] bg-[#EF5350]/10'
                      : filled
                      ? 'border-[#0C7C82] bg-[#35B4B0]/10'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  {filled ? (
                    <span className="w-3 h-3 rounded-full bg-[#0C7C82]" />
                  ) : (
                    <span className="w-2 h-0.5 bg-slate-300 rounded" />
                  )}
                </div>
              );
            })}
          </div>

          <div className="h-5 text-center mb-4">
            {errorMsg && <p className="text-xs font-semibold text-[#D32F2F]">{errorMsg}</p>}
          </div>

          {/* Numeric Keypad */}
          <div className="grid grid-cols-3 gap-2.5">
            {digits.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="h-13 rounded-xl bg-slate-50 hover:bg-[#35B4B0]/15 active:scale-95 border border-slate-200 hover:border-[#35B4B0] text-xl font-bold text-slate-800 tabular-nums transition-all cursor-pointer"
              >
                {d}
              </button>
            ))}

            <button
              type="button"
              onClick={handleClear}
              className="h-13 rounded-xl bg-slate-50 hover:bg-slate-100 active:scale-95 border border-slate-200 text-slate-500 flex items-center justify-center gap-1 text-xs font-semibold transition-all cursor-pointer"
              title="ล้างทั้งหมด"
            >
              <RotateCcw className="w-4 h-4" />
              ล้าง
            </button>

            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-13 rounded-xl bg-slate-50 hover:bg-[#35B4B0]/15 active:scale-95 border border-slate-200 hover:border-[#35B4B0] text-xl font-bold text-slate-800 tabular-nums transition-all cursor-pointer"
            >
              0
            </button>

            <button
              type="button"
              onClick={handleBackspace}
              className="h-13 rounded-xl bg-slate-50 hover:bg-[#EF5350]/10 hover:text-[#D32F2F] active:scale-95 border border-slate-200 text-slate-600 flex items-center justify-center transition-all cursor-pointer"
              aria-label="ลบตัวเลข"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
