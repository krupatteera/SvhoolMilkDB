import React, { useState } from 'react';
import { Plus, Pencil, Trash2, CheckCircle2, CalendarDays, Star } from 'lucide-react';
import { AcademicYear } from '../../types';
import { formatThaiDate } from '../../utils/thaiDate';
import { confirmAction, confirmDelete, showWarning } from '../../utils/swal';
import { Modal } from '../ui/Modal';
import { ThaiDatePicker } from '../ui/ThaiDatePicker';
import { generateId } from '../../services/sheetsDb';

interface AcademicYearsViewProps {
  academicYears: AcademicYear[];
  activeAcademicYearId: string;
  onSaveAcademicYears: (years: AcademicYear[], newActiveId: string) => Promise<void>;
}

export const AcademicYearsView: React.FC<AcademicYearsViewProps> = ({
  academicYears,
  activeAcademicYearId,
  onSaveAcademicYears,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AcademicYear | null>(null);

  const [name, setName] = useState('');
  const [term1Start, setTerm1Start] = useState('');
  const [term1End, setTerm1End] = useState('');
  const [term2Start, setTerm2Start] = useState('');
  const [term2End, setTerm2End] = useState('');
  const [setAsActive, setSetAsActive] = useState(true);

  const openAddModal = () => {
    setEditing(null);
    setName('');
    setTerm1Start('');
    setTerm1End('');
    setTerm2Start('');
    setTerm2End('');
    setSetAsActive(academicYears.length === 0);
    setModalOpen(true);
  };

  const openEditModal = (ay: AcademicYear) => {
    setEditing(ay);
    setName(ay.name);
    setTerm1Start(ay.term1Start);
    setTerm1End(ay.term1End);
    setTerm2Start(ay.term2Start);
    setTerm2End(ay.term2End);
    setSetAsActive(ay.id === activeAcademicYearId || ay.isActive);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      await showWarning('กรุณาระบุชื่อปีการศึกษา');
      return;
    }

    let updated: AcademicYear[];
    let nextActiveId = activeAcademicYearId;

    if (editing) {
      if (setAsActive) nextActiveId = editing.id;
      updated = academicYears.map((y) =>
        y.id === editing.id
          ? {
              ...y,
              name: name.trim(),
              term1Start,
              term1End,
              term2Start,
              term2End,
              isActive: setAsActive ? true : y.id === nextActiveId,
            }
          : { ...y, isActive: setAsActive ? false : y.id === nextActiveId }
      );
    } else {
      const newId = generateId('ay');
      if (setAsActive || !nextActiveId) nextActiveId = newId;
      const newItem: AcademicYear = {
        id: newId,
        name: name.trim(),
        term1Start,
        term1End,
        term2Start,
        term2End,
        isActive: nextActiveId === newId,
      };
      updated = [
        ...academicYears.map((y) => ({ ...y, isActive: y.id === nextActiveId })),
        newItem,
      ];
    }

    setModalOpen(false);
    await onSaveAcademicYears(updated, nextActiveId);
  };

  const handleSetActive = async (ay: AcademicYear) => {
    const ok = await confirmAction(
      `ตั้งปีการศึกษา ${ay.name} เป็นปีปัจจุบัน?`,
      'ข้อมูลชั้นเรียน ครู นักเรียน และหน้าบันทึกการดื่มนมของครูจะใช้ปีการศึกษานี้เป็นค่าเริ่มต้น'
    );
    if (!ok) return;

    const updated = academicYears.map((y) => ({
      ...y,
      isActive: y.id === ay.id,
    }));
    await onSaveAcademicYears(updated, ay.id);
  };

  const handleDelete = async (ay: AcademicYear) => {
    const ok = await confirmDelete(
      `ลบปีการศึกษา ${ay.name}?`,
      'คุณต้องการลบรายการปีการศึกษานี้ใช่หรือไม่'
    );
    if (!ok) return;

    const remaining = academicYears.filter((y) => y.id !== ay.id);
    let nextActiveId = activeAcademicYearId === ay.id ? remaining[0]?.id || '' : activeAcademicYearId;
    const updated = remaining.map((y) => ({ ...y, isActive: y.id === nextActiveId }));
    await onSaveAcademicYears(updated, nextActiveId);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">จัดการปีการศึกษา</h2>
          <p className="text-xs sm:text-sm text-slate-500">
            ข้อมูลชั้นเรียน, ห้องเรียน, ครู, ครูประจำชั้น และนักเรียน จะแยกเก็บตามปีการศึกษาที่ตั้งค่าไว้
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="h-10 px-4 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มปีการศึกษา</span>
        </button>
      </div>

      {/* List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FCFC] text-slate-600 text-xs border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">ปีการศึกษา</th>
                <th className="px-4 py-3 font-semibold">ภาคเรียนที่ 1 (เริ่มต้น - สิ้นสุด)</th>
                <th className="px-4 py-3 font-semibold">ภาคเรียนที่ 2 (เริ่มต้น - สิ้นสุด)</th>
                <th className="px-4 py-3 font-semibold text-center">สถานะ</th>
                <th className="px-4 py-3 font-semibold text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {academicYears.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                    <CalendarDays className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    ยังไม่มีข้อมูลปีการศึกษา กด "เพิ่มปีการศึกษา" เพื่อเริ่มต้น
                  </td>
                </tr>
              ) : (
                academicYears.map((ay) => {
                  const isCurrent = ay.id === activeAcademicYearId || ay.isActive;
                  return (
                    <tr key={ay.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 font-bold text-slate-900 tabular-nums">
                        {ay.name}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 tabular-nums whitespace-nowrap">
                        {ay.term1Start || ay.term1End
                          ? `${formatThaiDate(ay.term1Start)} - ${formatThaiDate(ay.term1End)}`
                          : '-'}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 tabular-nums whitespace-nowrap">
                        {ay.term2Start || ay.term2End
                          ? `${formatThaiDate(ay.term2Start)} - ${formatThaiDate(ay.term2End)}`
                          : '-'}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {isCurrent ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#26A69A]/15 text-[#0C7C82]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            ปีการศึกษาปัจจุบัน
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetActive(ay)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-200 text-slate-600 hover:border-[#0C7C82] hover:text-[#0C7C82] transition-colors cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                            ตั้งเป็นปีปัจจุบัน
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(ay)}
                            className="p-2 rounded-lg text-slate-600 hover:text-[#0C7C82] hover:bg-[#35B4B0]/12 transition-colors cursor-pointer"
                            title="แก้ไข"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(ay)}
                            className="p-2 rounded-lg text-slate-600 hover:text-[#D32F2F] hover:bg-[#EF5350]/12 transition-colors cursor-pointer"
                            title="ลบ"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'แก้ไขปีการศึกษา' : 'เพิ่มปีการศึกษา'}
        subtitle="ระบุชื่อปีการศึกษา และช่วงวันที่ของภาคเรียนที่ 1 และ 2 (พ.ศ.)"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              ชื่อปีการศึกษา <span className="text-[#D32F2F]">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น 2569"
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82]"
              required
            />
          </div>

          <div className="p-4 bg-[#F8FCFC] border border-slate-200 rounded-xl space-y-3">
            <h4 className="text-xs font-bold text-[#0C7C82]">ภาคเรียนที่ 1</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  วันที่เริ่มต้น
                </label>
                <ThaiDatePicker value={term1Start} onChange={setTerm1Start} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  วันที่สิ้นสุด
                </label>
                <ThaiDatePicker value={term1End} onChange={setTerm1End} />
              </div>
            </div>
          </div>

          <div className="p-4 bg-[#F8FCFC] border border-slate-200 rounded-xl space-y-3">
            <h4 className="text-xs font-bold text-[#0C7C82]">ภาคเรียนที่ 2</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  วันที่เริ่มต้น
                </label>
                <ThaiDatePicker value={term2Start} onChange={setTerm2Start} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  วันที่สิ้นสุด
                </label>
                <ThaiDatePicker value={term2End} onChange={setTerm2End} />
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={setAsActive}
              onChange={(e) => setSetAsActive(e.target.checked)}
              className="w-4 h-4 accent-[#0C7C82] rounded"
            />
            <span className="font-medium">ตั้งเป็นปีการศึกษาปัจจุบัน</span>
          </label>

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-10 px-4 rounded-lg border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-sm font-semibold cursor-pointer"
            >
              บันทึกข้อมูล
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
