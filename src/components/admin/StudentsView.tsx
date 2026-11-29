import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  FileSpreadsheet,
  Upload,
  Download,
  ListOrdered,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { AcademicYear, Classroom, Student } from '../../types';
import { confirmAction, confirmDelete, showError, showWarning } from '../../utils/swal';
import {
  downloadStudentTemplate,
  exportStudentsExcel,
  parseStudentsExcel,
} from '../../utils/excel';
import { Modal } from '../ui/Modal';
import { generateId } from '../../services/sheetsDb';

interface StudentsViewProps {
  academicYear?: AcademicYear;
  classrooms: Classroom[];
  students: Student[];
  onSaveStudents: (allStudents: Student[]) => Promise<void>;
}

const PAGE_SIZE = 45;

export const StudentsView: React.FC<StudentsViewProps> = ({
  academicYear,
  classrooms,
  students,
  onSaveStudents,
}) => {
  const yearId = academicYear?.id || '';

  const yearRooms = useMemo(
    () =>
      classrooms
        .filter((c) => c.academicYearId === yearId)
        .sort((a, b) => a.displayName.localeCompare(b.displayName, 'th')),
    [classrooms, yearId]
  );

  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [orderNo, setOrderNo] = useState(1);
  const [fullName, setFullName] = useState('');
  const [modalRoomId, setModalRoomId] = useState('');

  // Quick Order Edit Modal
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderTarget, setOrderTarget] = useState<Student | null>(null);
  const [newOrderValue, setNewOrderValue] = useState(1);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (yearRooms.length === 0) {
      setSelectedRoomId('');
    } else if (selectedRoomId !== 'ALL' && !yearRooms.some((r) => r.id === selectedRoomId)) {
      setSelectedRoomId(yearRooms[0].id);
    }
  }, [yearRooms, selectedRoomId]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedRoomId, search]);

  const yearStudents = useMemo(
    () => students.filter((s) => s.academicYearId === yearId),
    [students, yearId]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return yearStudents
      .filter((s) => (selectedRoomId === 'ALL' ? true : s.classroomId === selectedRoomId))
      .filter((s) => (q ? s.fullName.toLowerCase().includes(q) : true))
      .sort((a, b) => a.orderNo - b.orderNo);
  }, [yearStudents, selectedRoomId, search]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const paginatedStudents = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredStudents.slice(start, start + PAGE_SIZE);
  }, [filteredStudents, currentPage]);

  if (!academicYear) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500">
        กรุณาเพิ่มและเลือกปีการศึกษาปัจจุบันในเมนู <strong>จัดการปีการศึกษา</strong> ก่อนจัดการข้อมูลนักเรียน
      </div>
    );
  }

  const roomMap = new Map(yearRooms.map((r) => [r.id, r.displayName]));
  const selectedRoomObj = yearRooms.find((r) => r.id === selectedRoomId);

  const openAddModal = () => {
    if (yearRooms.length === 0) {
      showWarning('ยังไม่มีข้อมูลห้องเรียน', 'กรุณาเพิ่มชั้นเรียนและห้องเรียนก่อนเพิ่มนักเรียน');
      return;
    }
    const targetRoomId = selectedRoomId && selectedRoomId !== 'ALL' ? selectedRoomId : yearRooms[0].id;
    const roomStudents = yearStudents.filter((s) => s.classroomId === targetRoomId);
    const maxOrder = roomStudents.reduce((m, s) => Math.max(m, s.orderNo), 0);

    setEditing(null);
    setModalRoomId(targetRoomId);
    setOrderNo(maxOrder + 1);
    setFullName('');
    setModalOpen(true);
  };

  const openEditModal = (s: Student) => {
    setEditing(s);
    setOrderNo(s.orderNo);
    setFullName(s.fullName);
    setModalRoomId(s.classroomId);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !modalRoomId) {
      await showWarning('กรุณากรอกข้อมูลให้ครบถ้วน');
      return;
    }

    let updated: Student[];
    if (editing) {
      updated = students.map((s) =>
        s.id === editing.id
          ? {
              ...s,
              orderNo: Number(orderNo) || 1,
              fullName: fullName.trim(),
              classroomId: modalRoomId,
            }
          : s
      );
    } else {
      const newStudent: Student = {
        id: generateId('stu'),
        academicYearId: yearId,
        orderNo: Number(orderNo) || 1,
        fullName: fullName.trim(),
        classroomId: modalRoomId,
      };
      updated = [...students, newStudent];
    }

    setModalOpen(false);
    await onSaveStudents(updated);
  };

  const handleDelete = async (s: Student) => {
    const ok = await confirmDelete(
      `ลบนักเรียน "${s.fullName}"?`,
      `ข้อมูลของนักเรียนในห้อง ${roomMap.get(s.classroomId) || ''} จะถูกลบออก`
    );
    if (!ok) return;
    await onSaveStudents(students.filter((item) => item.id !== s.id));
  };

  const handleDeleteAll = async () => {
    const targetList = filteredStudents;
    if (targetList.length === 0) {
      await showWarning('ไม่มีข้อมูลนักเรียนให้ลบ');
      return;
    }
    const scopeLabel =
      selectedRoomId === 'ALL'
        ? `ทั้งหมดในระบบ (${targetList.length} คน)`
        : `ห้อง ${selectedRoomObj?.displayName || ''} (${targetList.length} คน)`;

    const ok = await confirmDelete(
      `ลบรายชื่อนักเรียน ${scopeLabel}?`,
      'ข้อมูลนักเรียนที่เลือกจะถูกลบออกจาก Google Sheets ถาวร'
    );
    if (!ok) return;

    const deleteIds = new Set(targetList.map((s) => s.id));
    await onSaveStudents(students.filter((s) => !deleteIds.has(s.id)));
  };

  const openOrderEdit = (s: Student) => {
    setOrderTarget(s);
    setNewOrderValue(s.orderNo);
    setOrderModalOpen(true);
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderTarget) return;
    const updated = students.map((s) =>
      s.id === orderTarget.id ? { ...s, orderNo: Number(newOrderValue) || 1 } : s
    );
    setOrderModalOpen(false);
    await onSaveStudents(updated);
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (yearRooms.length === 0) {
      await showWarning('ยังไม่มีห้องเรียน', 'กรุณาสร้างห้องเรียนก่อนนำเข้าข้อมูลนักเรียน');
      return;
    }

    try {
      const rows = await parseStudentsExcel(file);
      if (rows.length === 0) {
        await showWarning('ไม่พบข้อมูลในไฟล์ Excel', 'กรุณาตรวจสอบคอลัมน์ตาม Template');
        return;
      }

      const ok = await confirmAction(
        `นำเข้าข้อมูลนักเรียน ${rows.length} คน?`,
        `ข้อมูลจะถูกเพิ่มเข้าสู่ปีการศึกษา ${academicYear.name}`
      );
      if (!ok) return;

      const fallbackRoomId =
        selectedRoomId && selectedRoomId !== 'ALL' ? selectedRoomId : yearRooms[0].id;
      const roomByName = new Map(yearRooms.map((r) => [r.displayName.trim(), r.id]));

      const newItems: Student[] = rows.map((r, idx) => ({
        id: generateId('stu'),
        academicYearId: yearId,
        orderNo: r.orderNo || idx + 1,
        fullName: r.fullName,
        classroomId: (r.classroomName && roomByName.get(r.classroomName)) || fallbackRoomId,
      }));

      await onSaveStudents([...students, ...newItems]);
    } catch (err) {
      console.error(err);
      await showError('ไม่สามารถอ่านไฟล์ Excel ได้', 'กรุณาตรวจสอบไฟล์ .xlsx หรือ .xls');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Classroom Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              จัดการข้อมูลนักเรียน · ปีการศึกษา {academicYear.name}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              แสดงสูงสุด 45 รายการต่อหน้า · เลือกชั้นเรียนเพื่อดูและจัดการข้อมูลนักเรียน
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadStudentTemplate}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#0C7C82] text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#26A69A]" />
              <span>Template Excel</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#0C7C82] text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4 text-[#0288D1]" />
              <span>นำเข้า Excel</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImportExcel}
              className="hidden"
            />

            <button
              type="button"
              onClick={() =>
                exportStudentsExcel(
                  filteredStudents,
                  yearRooms,
                  academicYear.name,
                  selectedRoomObj?.displayName
                )
              }
              disabled={filteredStudents.length === 0}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#0C7C82] text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-[#0C7C82]" />
              <span>ส่งออก Excel</span>
            </button>

            <button
              type="button"
              onClick={handleDeleteAll}
              disabled={filteredStudents.length === 0}
              className="h-9 px-3 rounded-lg border border-[#EF5350]/40 text-[#D32F2F] hover:bg-[#EF5350]/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>ลบทั้งหมด</span>
            </button>

            <button
              type="button"
              onClick={openAddModal}
              className="h-9 px-4 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มนักเรียน</span>
            </button>
          </div>
        </div>

        {/* Classroom First Selector + Search */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 sm:w-72">
            <label className="text-xs font-bold text-[#0C7C82] whitespace-nowrap">
              เลือกชั้นเรียน:
            </label>
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="flex-1 h-9 px-3 bg-[#F8FCFC] border border-[#35B4B0]/50 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0C7C82]"
            >
              {yearRooms.length === 0 && <option value="">-- ยังไม่มีห้องเรียน --</option>}
              {yearRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.displayName} ({yearStudents.filter((s) => s.classroomId === r.id).length} คน)
                </option>
              ))}
              {yearRooms.length > 0 && (
                <option value="ALL">ทุกห้องเรียน ({yearStudents.length} คน)</option>
              )}
            </select>
          </div>

          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อนักเรียน..."
              className="w-full h-9 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:border-[#0C7C82]"
            />
          </div>

          <div className="text-xs text-slate-500 sm:ml-auto tabular-nums">
            พบทั้งหมด <strong>{filteredStudents.length}</strong> รายการ
          </div>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FCFC] text-slate-600 text-xs border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold w-28">ลำดับที่</th>
                <th className="px-4 py-3 font-semibold">ชื่อนักเรียน</th>
                <th className="px-4 py-3 font-semibold w-36">ชั้นเรียน</th>
                <th className="px-4 py-3 font-semibold text-right w-36">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedStudents.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-400">
                    ยังไม่มีรายชื่อนักเรียนในชั้นเรียนที่เลือก
                  </td>
                </tr>
              ) : (
                paginatedStudents.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 tabular-nums">
                      <button
                        type="button"
                        onClick={() => openOrderEdit(s)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-[#35B4B0]/20 text-slate-700 hover:text-[#0C7C82] text-xs font-bold transition-colors cursor-pointer"
                        title="คลิกเพื่อแก้ไขลำดับที่"
                      >
                        <span>{s.orderNo}</span>
                        <ListOrdered className="w-3 h-3 opacity-60" />
                      </button>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{s.fullName}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold bg-[#35B4B0]/15 text-[#0C7C82]">
                        {roomMap.get(s.classroomId) || '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openOrderEdit(s)}
                        className="p-2 rounded-lg text-slate-500 hover:text-[#0288D1] hover:bg-[#0288D1]/10 cursor-pointer"
                        title="แก้ไขลำดับที่"
                      >
                        <ListOrdered className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(s)}
                        className="p-2 rounded-lg text-slate-600 hover:text-[#0C7C82] hover:bg-[#35B4B0]/12 cursor-pointer"
                        title="แก้ไข"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(s)}
                        className="p-2 rounded-lg text-slate-600 hover:text-[#D32F2F] hover:bg-[#EF5350]/12 cursor-pointer"
                        title="ลบ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination (45 rows max per page) */}
        {filteredStudents.length > PAGE_SIZE && (
          <div className="px-5 py-3.5 border-t border-slate-100 bg-[#F8FCFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="text-slate-500 tabular-nums">
              แสดงรายการที่ {(currentPage - 1) * PAGE_SIZE + 1} -{' '}
              {Math.min(currentPage * PAGE_SIZE, filteredStudents.length)} จาก{' '}
              {filteredStudents.length} รายการ (หน้าละ {PAGE_SIZE} รายการ)
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-[#0C7C82] disabled:opacity-40 flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>ก่อนหน้า</span>
              </button>

              {Array.from({ length: totalPages }).map((_, idx) => {
                const pageNum = idx + 1;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`h-8 w-8 rounded-lg font-bold tabular-nums cursor-pointer ${
                      pageNum === currentPage
                        ? 'bg-[#0C7C82] text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-[#0C7C82]'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-[#0C7C82] disabled:opacity-40 flex items-center gap-1 cursor-pointer"
              >
                <span>ถัดไป</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Student Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'แก้ไขข้อมูลนักเรียน' : 'เพิ่มข้อมูลนักเรียน'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">ชั้นเรียน</label>
            <select
              value={modalRoomId}
              onChange={(e) => setModalRoomId(e.target.value)}
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82]"
              required
            >
              {yearRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.displayName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">ลำดับที่</label>
            <input
              type="number"
              min={1}
              value={orderNo}
              onChange={(e) => setOrderNo(Number(e.target.value) || 1)}
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#0C7C82]"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              ชื่อนักเรียน <span className="text-[#D32F2F]">*</span>
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="เช่น เด็กชายต้นกล้า รักเรียน"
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
              บันทึก
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Order Modal */}
      <Modal
        open={orderModalOpen}
        onClose={() => setOrderModalOpen(false)}
        title="แก้ไขลำดับที่นักเรียน"
        subtitle={orderTarget?.fullName}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveOrder} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              ลำดับที่ใหม่
            </label>
            <input
              type="number"
              min={1}
              value={newOrderValue}
              onChange={(e) => setNewOrderValue(Number(e.target.value) || 1)}
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#0C7C82]"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOrderModalOpen(false)}
              className="h-9 px-4 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-[#0C7C82] text-white text-xs font-semibold cursor-pointer"
            >
              บันทึกลำดับที่
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
