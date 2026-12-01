import React, { useState, useMemo, useRef } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  FileSpreadsheet,
  Upload,
  Download,
  ListOrdered,
  Eye,
  EyeOff,
  Search,
} from 'lucide-react';
import { AcademicYear, Teacher } from '../../types';
import { confirmAction, confirmDelete, showError, showWarning } from '../../utils/swal';
import {
  downloadTeacherTemplate,
  exportTeachersExcel,
  parseTeachersExcel,
} from '../../utils/excel';
import { Modal } from '../ui/Modal';
import { generateId } from '../../services/sheetsDb';

interface TeachersViewProps {
  academicYear?: AcademicYear;
  teachers: Teacher[];
  onSaveTeachers: (allTeachers: Teacher[]) => Promise<void>;
}

export const TeachersView: React.FC<TeachersViewProps> = ({
  academicYear,
  teachers,
  onSaveTeachers,
}) => {
  const [search, setSearch] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [orderNo, setOrderNo] = useState(1);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isStaff, setIsStaff] = useState(false);

  // Quick Order Edit Modal
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderTarget, setOrderTarget] = useState<Teacher | null>(null);
  const [newOrderValue, setNewOrderValue] = useState(1);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const yearId = academicYear?.id || '';

  const yearTeachers = useMemo(
    () =>
      teachers
        .filter((t) => t.academicYearId === yearId)
        .sort((a, b) => a.orderNo - b.orderNo),
    [teachers, yearId]
  );

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return yearTeachers;
    return yearTeachers.filter(
      (t) =>
        t.fullName.toLowerCase().includes(q) || t.username.toLowerCase().includes(q)
    );
  }, [yearTeachers, search]);

  if (!academicYear) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500">
        กรุณาเพิ่มและเลือกปีการศึกษาปัจจุบันในเมนู <strong>จัดการปีการศึกษา</strong> ก่อนจัดการข้อมูลครู
      </div>
    );
  }

  const openAddModal = () => {
    const maxOrder = yearTeachers.reduce((max, t) => Math.max(max, t.orderNo), 0);
    setEditing(null);
    setOrderNo(maxOrder + 1);
    setFullName('');
    setUsername('');
    setPassword('');
    setIsStaff(false);
    setModalOpen(true);
  };

  const openEditModal = (t: Teacher) => {
    setEditing(t);
    setOrderNo(t.orderNo);
    setFullName(t.fullName);
    setUsername(t.username);
    setPassword(t.password);
    setIsStaff(Boolean(t.isStaff));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !username.trim() || !password.trim()) {
      await showWarning('กรุณากรอกข้อมูลให้ครบถ้วน');
      return;
    }

    const dup = yearTeachers.some(
      (t) =>
        t.username.toLowerCase() === username.trim().toLowerCase() &&
        t.id !== editing?.id
    );
    if (dup) {
      await showWarning('รหัสผู้ใช้งาน (Username) ซ้ำ', 'กรุณาใช้รหัสผู้ใช้งานอื่น');
      return;
    }

    let updated: Teacher[];
    if (editing) {
      updated = teachers.map((t) =>
        t.id === editing.id
          ? {
              ...t,
              orderNo: Number(orderNo) || 1,
              fullName: fullName.trim(),
              username: username.trim(),
              password: password.trim(),
              isStaff,
            }
          : t
      );
    } else {
      const newTeacher: Teacher = {
        id: generateId('tch'),
        academicYearId: yearId,
        orderNo: Number(orderNo) || yearTeachers.length + 1,
        fullName: fullName.trim(),
        username: username.trim(),
        password: password.trim(),
        isStaff,
      };
      updated = [...teachers, newTeacher];
    }

    setModalOpen(false);
    await onSaveTeachers(updated);
  };

  const handleToggleStaff = async (teacher: Teacher) => {
    const nextVal = !Boolean(teacher.isStaff);
    const updated = teachers.map((t) =>
      t.id === teacher.id ? { ...t, isStaff: nextVal } : t
    );
    await onSaveTeachers(updated);
  };

  const handleDelete = async (t: Teacher) => {
    const ok = await confirmDelete(
      `ลบข้อมูลครู "${t.fullName}"?`,
      `รหัสผู้ใช้งาน ${t.username} จะถูกลบออกจากปีการศึกษา ${academicYear.name}`
    );
    if (!ok) return;
    await onSaveTeachers(teachers.filter((item) => item.id !== t.id));
  };

  const handleDeleteAll = async () => {
    if (yearTeachers.length === 0) {
      await showWarning('ไม่มีข้อมูลครูให้ลบ');
      return;
    }
    const ok = await confirmDelete(
      `ลบรายชื่อครูทั้งหมด (${yearTeachers.length} คน)?`,
      `รายชื่อครูทั้งหมดในปีการศึกษา ${academicYear.name} จะถูกลบถาวร`
    );
    if (!ok) return;
    await onSaveTeachers(teachers.filter((t) => t.academicYearId !== yearId));
  };

  const openOrderEdit = (t: Teacher) => {
    setOrderTarget(t);
    setNewOrderValue(t.orderNo);
    setOrderModalOpen(true);
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderTarget) return;
    const updated = teachers.map((t) =>
      t.id === orderTarget.id ? { ...t, orderNo: Number(newOrderValue) || 1 } : t
    );
    setOrderModalOpen(false);
    await onSaveTeachers(updated);
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const rows = await parseTeachersExcel(file);
      if (rows.length === 0) {
        await showWarning('ไม่พบข้อมูลในไฟล์ Excel', 'กรุณาตรวจสอบชื่อคอลัมน์ตาม Template');
        return;
      }

      const ok = await confirmAction(
        `นำเข้าข้อมูลครู ${rows.length} รายการ?`,
        `ข้อมูลครูจะถูกเพิ่มเข้าสู่ปีการศึกษา ${academicYear.name}`
      );
      if (!ok) return;

      const existingMax = yearTeachers.reduce((m, t) => Math.max(m, t.orderNo), 0);
      const newItems: Teacher[] = rows.map((r, idx) => ({
        id: generateId('tch'),
        academicYearId: yearId,
        orderNo: r.orderNo || existingMax + idx + 1,
        fullName: r.fullName,
        username: r.username,
        password: r.password,
        isStaff: Boolean(r.isStaff),
      }));

      await onSaveTeachers([...teachers, ...newItems]);
    } catch (err) {
      console.error(err);
      await showError('ไม่สามารถอ่านไฟล์ Excel ได้', 'กรุณาตรวจสอบรูปแบบไฟล์ .xlsx หรือ .xls');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              จัดการข้อมูลครู · ปีการศึกษา {academicYear.name}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              ทั้งหมด {yearTeachers.length} คน · สิทธิ์เจ้าหน้าที่ {yearTeachers.filter((t) => t.isStaff).length} คน · รองรับนำเข้า/ส่งออกไฟล์ Excel และแก้ไขลำดับที่
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadTeacherTemplate}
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
              onClick={() => exportTeachersExcel(yearTeachers, academicYear.name)}
              disabled={yearTeachers.length === 0}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#0C7C82] text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-[#0C7C82]" />
              <span>ส่งออก Excel</span>
            </button>

            <button
              type="button"
              onClick={handleDeleteAll}
              disabled={yearTeachers.length === 0}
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
              <span>เพิ่มครู</span>
            </button>
          </div>
        </div>

        {/* Search & Password toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อครู หรือ Username..."
              className="w-full h-9 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:border-[#0C7C82]"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="text-xs font-semibold text-slate-600 hover:text-[#0C7C82] flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span>{showPasswords ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FCFC] text-slate-600 text-xs border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold w-28">ลำดับที่</th>
                <th className="px-4 py-3 font-semibold">ชื่อ-นามสกุล</th>
                <th className="px-4 py-3 font-semibold">รหัสผู้ใช้งาน</th>
                <th className="px-4 py-3 font-semibold">รหัสผ่าน</th>
                <th className="px-4 py-3 font-semibold text-center">เจ้าหน้าที่</th>
                <th className="px-4 py-3 font-semibold text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTeachers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    ยังไม่มีข้อมูลครูในปีการศึกษา {academicYear.name}
                  </td>
                </tr>
              ) : (
                filteredTeachers.map((t) => {
                  const staffOn = Boolean(t.isStaff);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 tabular-nums">
                        <button
                          type="button"
                          onClick={() => openOrderEdit(t)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-[#35B4B0]/20 text-slate-700 hover:text-[#0C7C82] text-xs font-bold transition-colors cursor-pointer"
                          title="คลิกเพื่อแก้ไขลำดับที่"
                        >
                          <span>{t.orderNo}</span>
                          <ListOrdered className="w-3 h-3 opacity-60" />
                        </button>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{t.fullName}</td>
                      <td className="px-4 py-3 font-mono-num text-slate-700">{t.username}</td>
                      <td className="px-4 py-3 font-mono-num text-slate-600">
                        {showPasswords ? t.password : '••••••'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={staffOn}
                            onClick={() => handleToggleStaff(t)}
                            title={
                              staffOn
                                ? 'เปิดสิทธิ์เจ้าหน้าที่ (เช็คดื่มนมได้ทุกห้องและทั้งเดือน)'
                                : 'ปิดสิทธิ์เจ้าหน้าที่ (เช็คได้เฉพาะห้องประจำชั้น)'
                            }
                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0C7C82]/30 ${
                              staffOn
                                ? 'bg-[#0C7C82] border-[#0C7C82]'
                                : 'bg-slate-200 border-slate-300'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                staffOn ? 'translate-x-5' : 'translate-x-1'
                              }`}
                            />
                          </button>
                          <span
                            className={`text-xs font-semibold min-w-[30px] text-left ${
                              staffOn ? 'text-[#0C7C82]' : 'text-slate-400'
                            }`}
                          >
                            {staffOn ? 'เปิด' : 'ปิด'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openOrderEdit(t)}
                          className="p-2 rounded-lg text-slate-500 hover:text-[#0288D1] hover:bg-[#0288D1]/10 cursor-pointer"
                          title="แก้ไขลำดับที่"
                        >
                          <ListOrdered className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(t)}
                          className="p-2 rounded-lg text-slate-600 hover:text-[#0C7C82] hover:bg-[#35B4B0]/12 cursor-pointer"
                          title="แก้ไขข้อมูล"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(t)}
                          className="p-2 rounded-lg text-slate-600 hover:text-[#D32F2F] hover:bg-[#EF5350]/12 cursor-pointer"
                          title="ลบ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Teacher Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'แก้ไขข้อมูลครู' : 'เพิ่มข้อมูลครู'}
      >
        <form onSubmit={handleSave} className="space-y-4">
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
              ชื่อ-นามสกุล <span className="text-[#D32F2F]">*</span>
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="เช่น นางสาวสมศรี ใจดี"
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82]"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              รหัสผู้ใช้งาน (Username) <span className="text-[#D32F2F]">*</span>
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="เช่น teacher01"
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82]"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              รหัสผ่าน (Password) <span className="text-[#D32F2F]">*</span>
            </label>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="ระบุรหัสผ่านสำหรับเข้าสู่ระบบ"
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82]"
              required
            />
          </div>
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F8FCFC] border border-slate-200">
            <div>
              <div className="text-sm font-semibold text-slate-800">สิทธิ์เจ้าหน้าที่</div>
              <div className="text-xs text-slate-500">
                สามารถเช็คการดื่มนมได้ทุกห้องเรียน และเช็คดื่มนมทั้งเดือนในครั้งเดียว
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isStaff}
              onClick={() => setIsStaff((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                isStaff ? 'bg-[#0C7C82] border-[#0C7C82]' : 'bg-slate-200 border-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  isStaff ? 'translate-x-5' : 'translate-x-1'
                }`}
              />
            </button>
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
        title="แก้ไขลำดับที่"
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
