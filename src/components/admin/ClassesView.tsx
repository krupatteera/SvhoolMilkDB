import React, { useState, useMemo, useRef } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Layers,
  DoorOpen,
  ArrowUp,
  ArrowDown,
  ListOrdered,
  FileSpreadsheet,
  Upload,
  Download,
} from 'lucide-react';
import { AcademicYear, Classroom, GradeLevel } from '../../types';
import { confirmAction, confirmDelete, showError, showWarning } from '../../utils/swal';
import { sortClassrooms, sortGradeLevels } from '../../utils/sort';
import {
  downloadClassroomTemplate,
  exportClassroomsExcel,
  parseClassroomsExcel,
} from '../../utils/excel';
import { Modal } from '../ui/Modal';
import { generateId } from '../../services/sheetsDb';

interface ClassesViewProps {
  academicYear?: AcademicYear;
  gradeLevels: GradeLevel[];
  classrooms: Classroom[];
  onSaveGradeLevels: (allGradeLevels: GradeLevel[]) => Promise<void>;
  onSaveClassrooms: (allClassrooms: Classroom[]) => Promise<void>;
}

export const ClassesView: React.FC<ClassesViewProps> = ({
  academicYear,
  gradeLevels,
  classrooms,
  onSaveGradeLevels,
  onSaveClassrooms,
}) => {
  const [activeTab, setActiveTab] = useState<'grades' | 'rooms'>('grades');

  // Grade Level Modal state
  const [gradeModalOpen, setGradeModalOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<GradeLevel | null>(null);
  const [gradeName, setGradeName] = useState('');
  const [gradeSort, setGradeSort] = useState(1);

  // Classroom Modal state
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Classroom | null>(null);
  const [selectedGradeId, setSelectedGradeId] = useState('');
  const [roomCountOrNumber, setRoomCountOrNumber] = useState('1');
  const [roomSort, setRoomSort] = useState(1);

  // Quick Order Edit Modal (shared for Tab 1 & Tab 2)
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderTarget, setOrderTarget] = useState<
    { type: 'grade'; item: GradeLevel } | { type: 'room'; item: Classroom } | null
  >(null);
  const [newOrderValue, setNewOrderValue] = useState(1);

  const roomFileInputRef = useRef<HTMLInputElement | null>(null);

  const yearId = academicYear?.id || '';

  const yearGrades = useMemo(
    () => sortGradeLevels(gradeLevels.filter((g) => g.academicYearId === yearId)),
    [gradeLevels, yearId]
  );

  const yearRooms = useMemo(
    () => sortClassrooms(classrooms.filter((c) => c.academicYearId === yearId)),
    [classrooms, yearId]
  );

  if (!academicYear) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500">
        กรุณาเพิ่มและเลือกปีการศึกษาปัจจุบันในเมนู <strong>จัดการปีการศึกษา</strong> ก่อนจัดการชั้นเรียน
      </div>
    );
  }

  // --- Tab 1: Grade Levels ---
  const openAddGrade = () => {
    const maxSort = yearGrades.reduce((m, g, idx) => Math.max(m, g.sortOrder || idx + 1), 0);
    setEditingGrade(null);
    setGradeName('');
    setGradeSort(maxSort + 1);
    setGradeModalOpen(true);
  };

  const openEditGrade = (g: GradeLevel, fallbackOrder: number) => {
    setEditingGrade(g);
    setGradeName(g.name);
    setGradeSort(g.sortOrder > 0 ? g.sortOrder : fallbackOrder);
    setGradeModalOpen(true);
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = gradeName.trim();
    if (!trimmed) {
      await showWarning('กรุณาระบุชื่อชั้นเรียน เช่น ป.1');
      return;
    }

    let updatedGrades: GradeLevel[];
    if (editingGrade) {
      updatedGrades = gradeLevels.map((g) =>
        g.id === editingGrade.id
          ? { ...g, name: trimmed, sortOrder: Number(gradeSort) || 1 }
          : g
      );
      const updatedRooms = classrooms.map((c) =>
        c.academicYearId === yearId && c.gradeLevelId === editingGrade.id
          ? { ...c, displayName: `${trimmed}/${c.roomNumber}` }
          : c
      );
      setGradeModalOpen(false);
      await onSaveGradeLevels(updatedGrades);
      if (editingGrade.name !== trimmed) {
        await onSaveClassrooms(updatedRooms);
      }
    } else {
      const newGrade: GradeLevel = {
        id: generateId('gr'),
        academicYearId: yearId,
        name: trimmed,
        sortOrder: Number(gradeSort) || yearGrades.length + 1,
      };
      updatedGrades = [...gradeLevels, newGrade];
      setGradeModalOpen(false);
      await onSaveGradeLevels(updatedGrades);
    }
  };

  const handleMoveGrade = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= yearGrades.length) return;

    const reordered = [...yearGrades];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const orderMap = new Map(reordered.map((g, i) => [g.id, i + 1]));
    const updated = gradeLevels.map((g) =>
      g.academicYearId === yearId && orderMap.has(g.id)
        ? { ...g, sortOrder: orderMap.get(g.id)! }
        : g
    );
    await onSaveGradeLevels(updated);
  };

  const handleDeleteGrade = async (g: GradeLevel) => {
    const linkedCount = yearRooms.filter((r) => r.gradeLevelId === g.id).length;
    const ok = await confirmDelete(
      `ลบชั้นเรียน ${g.name}?`,
      linkedCount > 0
        ? `มีห้องเรียนที่เชื่อมโยงอยู่ ${linkedCount} ห้อง ห้องเรียนเหล่านั้นจะถูกลบออกด้วย`
        : 'คุณต้องการลบชั้นเรียนนี้ใช่หรือไม่'
    );
    if (!ok) return;

    await onSaveGradeLevels(gradeLevels.filter((item) => item.id !== g.id));
    if (linkedCount > 0) {
      await onSaveClassrooms(
        classrooms.filter((r) => !(r.academicYearId === yearId && r.gradeLevelId === g.id))
      );
    }
  };

  // --- Tab 2: Classrooms ---
  const openAddRoom = () => {
    if (yearGrades.length === 0) {
      showWarning('ยังไม่มีข้อมูลชั้นเรียน', 'กรุณาเพิ่มชั้นเรียนใน Tab 1 ก่อนเพิ่มห้องเรียน');
      return;
    }
    const maxSort = yearRooms.reduce((m, r, idx) => Math.max(m, r.sortOrder || idx + 1), 0);
    setEditingRoom(null);
    setSelectedGradeId(yearGrades[0].id);
    setRoomCountOrNumber('1');
    setRoomSort(maxSort + 1);
    setRoomModalOpen(true);
  };

  const openEditRoom = (room: Classroom, fallbackOrder: number) => {
    setEditingRoom(room);
    setSelectedGradeId(room.gradeLevelId);
    setRoomCountOrNumber(room.roomNumber);
    setRoomSort(room.sortOrder > 0 ? room.sortOrder : fallbackOrder);
    setRoomModalOpen(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const grade = yearGrades.find((g) => g.id === selectedGradeId);
    if (!grade) {
      await showWarning('กรุณาเลือกชั้นเรียน');
      return;
    }
    const val = roomCountOrNumber.trim();
    if (!val) {
      await showWarning('กรุณาระบุเลขห้อง หรือจำนวนห้อง');
      return;
    }

    if (editingRoom) {
      const displayName = `${grade.name}/${val}`;
      const updated = classrooms.map((c) =>
        c.id === editingRoom.id
          ? {
              ...c,
              gradeLevelId: grade.id,
              roomNumber: val,
              displayName,
              sortOrder: Number(roomSort) || 1,
            }
          : c
      );
      setRoomModalOpen(false);
      await onSaveClassrooms(updated);
    } else {
      const newRooms: Classroom[] = [];
      const baseSort = Number(roomSort) || yearRooms.length + 1;
      const rangeMatch = val.match(/^(\d+)\s*-\s*(\d+)$/);
      if (rangeMatch) {
        const start = Number(rangeMatch[1]);
        const end = Number(rangeMatch[2]);
        let offset = 0;
        for (let r = start; r <= end; r++) {
          const roomStr = String(r);
          const exists = yearRooms.some(
            (existing) => existing.gradeLevelId === grade.id && existing.roomNumber === roomStr
          );
          if (!exists) {
            newRooms.push({
              id: generateId('rm'),
              academicYearId: yearId,
              gradeLevelId: grade.id,
              roomNumber: roomStr,
              displayName: `${grade.name}/${roomStr}`,
              sortOrder: baseSort + offset,
            });
            offset += 1;
          }
        }
      } else {
        const exists = yearRooms.some(
          (existing) => existing.gradeLevelId === grade.id && existing.roomNumber === val
        );
        if (exists) {
          await showWarning('ห้องเรียนนี้มีอยู่แล้ว', `${grade.name}/${val} มีในระบบแล้ว`);
          return;
        }
        newRooms.push({
          id: generateId('rm'),
          academicYearId: yearId,
          gradeLevelId: grade.id,
          roomNumber: val,
          displayName: `${grade.name}/${val}`,
          sortOrder: baseSort,
        });
      }

      if (newRooms.length === 0) {
        await showWarning('ห้องเรียนทั้งหมดมีอยู่ในระบบแล้ว');
        return;
      }

      setRoomModalOpen(false);
      await onSaveClassrooms([...classrooms, ...newRooms]);
    }
  };

  const handleMoveRoom = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= yearRooms.length) return;

    const reordered = [...yearRooms];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const orderMap = new Map(reordered.map((r, i) => [r.id, i + 1]));
    const updated = classrooms.map((c) =>
      c.academicYearId === yearId && orderMap.has(c.id)
        ? { ...c, sortOrder: orderMap.get(c.id)! }
        : c
    );
    await onSaveClassrooms(updated);
  };

  const handleDeleteRoom = async (room: Classroom) => {
    const ok = await confirmDelete(
      `ลบห้องเรียน ${room.displayName}?`,
      'คุณต้องการลบห้องเรียนนี้ใช่หรือไม่'
    );
    if (!ok) return;
    await onSaveClassrooms(classrooms.filter((c) => c.id !== room.id));
  };

  const handleDeleteAllRooms = async () => {
    if (yearRooms.length === 0) {
      await showWarning('ไม่มีข้อมูลห้องเรียนให้ลบ');
      return;
    }
    const ok = await confirmDelete(
      `ลบห้องเรียนทั้งหมด (${yearRooms.length} ห้อง)?`,
      `ห้องเรียนทั้งหมดในปีการศึกษา ${academicYear.name} จะถูกลบออกจากระบบถาวร`
    );
    if (!ok) return;
    await onSaveClassrooms(classrooms.filter((c) => c.academicYearId !== yearId));
  };

  const handleImportRoomsExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const rows = await parseClassroomsExcel(file);
      if (rows.length === 0) {
        await showWarning('ไม่พบข้อมูลในไฟล์ Excel', 'กรุณาตรวจสอบคอลัมน์ตาม Template');
        return;
      }

      const existingGradeByName = new Map(
        yearGrades.map((g) => [g.name.trim().toLowerCase(), g])
      );
      const missingGradeNames: string[] = [];
      rows.forEach((r) => {
        const key = r.gradeName.trim().toLowerCase();
        if (!existingGradeByName.has(key) && !missingGradeNames.some((n) => n.toLowerCase() === key)) {
          missingGradeNames.push(r.gradeName.trim());
        }
      });

      const confirmSubtext =
        missingGradeNames.length > 0
          ? `ข้อมูลจะถูกเพิ่มเข้าสู่ปีการศึกษา ${academicYear.name} (และสร้างชั้นเรียนใหม่ ${missingGradeNames.length} ชั้นอัตโนมัติ: ${missingGradeNames.join(', ')})`
          : `ข้อมูลจะถูกเพิ่มเข้าสู่ปีการศึกษา ${academicYear.name}`;

      const ok = await confirmAction(
        `นำเข้าข้อมูลห้องเรียน ${rows.length} รายการ?`,
        confirmSubtext
      );
      if (!ok) return;

      let nextGrades = [...gradeLevels];
      const gradeLookup = new Map(existingGradeByName);
      if (missingGradeNames.length > 0) {
        let maxGradeSort = yearGrades.reduce((m, g, idx) => Math.max(m, g.sortOrder || idx + 1), 0);
        const createdGrades: GradeLevel[] = missingGradeNames.map((name) => {
          maxGradeSort += 1;
          const newGrade: GradeLevel = {
            id: generateId('gr'),
            academicYearId: yearId,
            name,
            sortOrder: maxGradeSort,
          };
          gradeLookup.set(name.toLowerCase(), newGrade);
          return newGrade;
        });
        nextGrades = [...gradeLevels, ...createdGrades];
      }

      const existingRoomKeys = new Set(
        yearRooms.map((r) => `${r.gradeLevelId}::${r.roomNumber.trim().toLowerCase()}`)
      );
      const maxRoomSort = yearRooms.reduce((m, r, idx) => Math.max(m, r.sortOrder || idx + 1), 0);
      const newRooms: Classroom[] = [];

      rows.forEach((r, idx) => {
        const grade = gradeLookup.get(r.gradeName.trim().toLowerCase());
        if (!grade) return;
        const roomNo = r.roomNumber.trim();
        const key = `${grade.id}::${roomNo.toLowerCase()}`;
        if (existingRoomKeys.has(key)) return;
        existingRoomKeys.add(key);

        newRooms.push({
          id: generateId('rm'),
          academicYearId: yearId,
          gradeLevelId: grade.id,
          roomNumber: roomNo,
          displayName: `${grade.name}/${roomNo}`,
          sortOrder: r.orderNo > 0 ? r.orderNo : maxRoomSort + idx + 1,
        });
      });

      if (newRooms.length === 0) {
        await showWarning('ห้องเรียนทั้งหมดในไฟล์มีอยู่ในระบบแล้ว');
        return;
      }

      if (missingGradeNames.length > 0) {
        await onSaveGradeLevels(nextGrades);
      }
      await onSaveClassrooms([...classrooms, ...newRooms]);
    } catch (err) {
      console.error(err);
      await showError('ไม่สามารถอ่านไฟล์ Excel ได้', 'กรุณาตรวจสอบไฟล์ .xlsx หรือ .xls');
    }
  };

  // --- Shared Quick Order Edit Modal ---
  const openGradeOrderModal = (g: GradeLevel, fallbackOrder: number) => {
    setOrderTarget({ type: 'grade', item: g });
    setNewOrderValue(g.sortOrder > 0 ? g.sortOrder : fallbackOrder);
    setOrderModalOpen(true);
  };

  const openRoomOrderModal = (room: Classroom, fallbackOrder: number) => {
    setOrderTarget({ type: 'room', item: room });
    setNewOrderValue(room.sortOrder > 0 ? room.sortOrder : fallbackOrder);
    setOrderModalOpen(true);
  };

  const handleSaveQuickOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderTarget) return;
    const nextOrder = Math.max(1, Number(newOrderValue) || 1);

    setOrderModalOpen(false);
    if (orderTarget.type === 'grade') {
      const updated = gradeLevels.map((g) =>
        g.id === orderTarget.item.id ? { ...g, sortOrder: nextOrder } : g
      );
      await onSaveGradeLevels(updated);
    } else {
      const updated = classrooms.map((c) =>
        c.id === orderTarget.item.id ? { ...c, sortOrder: nextOrder } : c
      );
      await onSaveClassrooms(updated);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            จัดการชั้นเรียนและห้องเรียน · ปีการศึกษา {academicYear.name}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            เพิ่มชั้นเรียนใน Tab 1 จากนั้นเพิ่มห้องเรียนใน Tab 2 และจัดเรียงลำดับการแสดงผลได้ทั้งสองแท็บ
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('grades')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'grades'
                ? 'bg-white text-[#0C7C82] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Tab 1: ชั้นเรียน ({yearGrades.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rooms')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'rooms'
                ? 'bg-white text-[#0C7C82] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <DoorOpen className="w-4 h-4" />
            <span>Tab 2: ห้องเรียน ({yearRooms.length})</span>
          </button>
        </div>
      </div>

      {/* Tab 1 Content */}
      {activeTab === 'grades' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">รายการชั้นเรียน (คลิกลำดับหรือลูกศรเพื่อจัดเรียง)</h3>
            <button
              type="button"
              onClick={openAddGrade}
              className="h-9 px-3.5 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มชั้นเรียน</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FCFC] text-slate-600 text-xs border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold w-40">ลำดับที่</th>
                  <th className="px-4 py-3 font-semibold">ชื่อชั้นเรียน</th>
                  <th className="px-4 py-3 font-semibold text-right">จำนวนห้อง</th>
                  <th className="px-4 py-3 font-semibold text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {yearGrades.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-12 text-center text-slate-400">
                      ยังไม่มีข้อมูลชั้นเรียนในปีการศึกษา {academicYear.name}
                    </td>
                  </tr>
                ) : (
                  yearGrades.map((g, idx) => {
                    const roomCount = yearRooms.filter((r) => r.gradeLevelId === g.id).length;
                    const displayOrder = g.sortOrder > 0 ? g.sortOrder : idx + 1;
                    return (
                      <tr key={g.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 tabular-nums">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openGradeOrderModal(g, idx + 1)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-[#35B4B0]/20 text-slate-700 hover:text-[#0C7C82] text-xs font-bold transition-colors cursor-pointer"
                              title="คลิกเพื่อแก้ไขลำดับที่"
                            >
                              <span>{displayOrder}</span>
                              <ListOrdered className="w-3 h-3 opacity-60" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveGrade(idx, -1)}
                              className="p-1.5 rounded-md border border-slate-200 text-slate-500 hover:text-[#0C7C82] hover:border-[#0C7C82] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                              title="เลื่อนขึ้น"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === yearGrades.length - 1}
                              onClick={() => handleMoveGrade(idx, 1)}
                              className="p-1.5 rounded-md border border-slate-200 text-slate-500 hover:text-[#0C7C82] hover:border-[#0C7C82] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                              title="เลื่อนลง"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">{g.name}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                          {roomCount} ห้อง
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openGradeOrderModal(g, idx + 1)}
                            className="p-2 rounded-lg text-slate-500 hover:text-[#0288D1] hover:bg-[#0288D1]/10 cursor-pointer"
                            title="แก้ไขลำดับที่"
                          >
                            <ListOrdered className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditGrade(g, idx + 1)}
                            className="p-2 rounded-lg text-slate-600 hover:text-[#0C7C82] hover:bg-[#35B4B0]/12 cursor-pointer"
                            title="แก้ไข"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGrade(g)}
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
      )}

      {/* Tab 2 Content */}
      {activeTab === 'rooms' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">รายการห้องเรียน (คลิกลำดับหรือลูกศรเพื่อจัดเรียง)</h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadClassroomTemplate}
                className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#0C7C82] text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#26A69A]" />
                <span>Template Excel</span>
              </button>

              <button
                type="button"
                onClick={() => roomFileInputRef.current?.click()}
                className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#0C7C82] text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-4 h-4 text-[#0288D1]" />
                <span>นำเข้า Excel</span>
              </button>
              <input
                ref={roomFileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleImportRoomsExcel}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => exportClassroomsExcel(yearRooms, yearGrades, academicYear.name)}
                disabled={yearRooms.length === 0}
                className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#0C7C82] text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Download className="w-4 h-4 text-[#0C7C82]" />
                <span>ส่งออก Excel</span>
              </button>

              <button
                type="button"
                onClick={handleDeleteAllRooms}
                disabled={yearRooms.length === 0}
                className="h-9 px-3 rounded-lg border border-[#EF5350]/40 text-[#D32F2F] hover:bg-[#EF5350]/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>ลบทั้งหมด</span>
              </button>

              <button
                type="button"
                onClick={openAddRoom}
                className="h-9 px-3.5 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มห้องเรียน</span>
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FCFC] text-slate-600 text-xs border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold w-40">ลำดับที่</th>
                  <th className="px-4 py-3 font-semibold">ชั้นเรียน</th>
                  <th className="px-4 py-3 font-semibold">ห้องเรียน</th>
                  <th className="px-4 py-3 font-semibold">การแสดงผล</th>
                  <th className="px-4 py-3 font-semibold text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {yearRooms.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                      ยังไม่มีข้อมูลห้องเรียนในปีการศึกษา {academicYear.name}
                    </td>
                  </tr>
                ) : (
                  yearRooms.map((room, idx) => {
                    const grade = yearGrades.find((g) => g.id === room.gradeLevelId);
                    const displayOrder = room.sortOrder > 0 ? room.sortOrder : idx + 1;
                    return (
                      <tr key={room.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 tabular-nums">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openRoomOrderModal(room, idx + 1)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-[#35B4B0]/20 text-slate-700 hover:text-[#0C7C82] text-xs font-bold transition-colors cursor-pointer"
                              title="คลิกเพื่อแก้ไขลำดับที่"
                            >
                              <span>{displayOrder}</span>
                              <ListOrdered className="w-3 h-3 opacity-60" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveRoom(idx, -1)}
                              className="p-1.5 rounded-md border border-slate-200 text-slate-500 hover:text-[#0C7C82] hover:border-[#0C7C82] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                              title="เลื่อนขึ้น"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === yearRooms.length - 1}
                              onClick={() => handleMoveRoom(idx, 1)}
                              className="p-1.5 rounded-md border border-slate-200 text-slate-500 hover:text-[#0C7C82] hover:border-[#0C7C82] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                              title="เลื่อนลง"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{grade?.name || '-'}</td>
                        <td className="px-4 py-3 tabular-nums text-slate-700">{room.roomNumber}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold bg-[#35B4B0]/15 text-[#0C7C82]">
                            {room.displayName}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openRoomOrderModal(room, idx + 1)}
                            className="p-2 rounded-lg text-slate-500 hover:text-[#0288D1] hover:bg-[#0288D1]/10 cursor-pointer"
                            title="แก้ไขลำดับที่"
                          >
                            <ListOrdered className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditRoom(room, idx + 1)}
                            className="p-2 rounded-lg text-slate-600 hover:text-[#0C7C82] hover:bg-[#35B4B0]/12 cursor-pointer"
                            title="แก้ไข"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRoom(room)}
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
      )}

      {/* Modal Grade Level */}
      <Modal
        open={gradeModalOpen}
        onClose={() => setGradeModalOpen(false)}
        title={editingGrade ? 'แก้ไขชั้นเรียน' : 'เพิ่มชั้นเรียน'}
      >
        <form onSubmit={handleSaveGrade} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              ชื่อชั้นเรียน <span className="text-[#D32F2F]">*</span>
            </label>
            <input
              type="text"
              value={gradeName}
              onChange={(e) => setGradeName(e.target.value)}
              placeholder="เช่น อ.1, ป.1, ป.2"
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82]"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">ลำดับการแสดงผล</label>
            <input
              type="number"
              min={1}
              value={gradeSort}
              onChange={(e) => setGradeSort(Number(e.target.value) || 1)}
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#0C7C82]"
            />
          </div>
          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setGradeModalOpen(false)}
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

      {/* Modal Classroom */}
      <Modal
        open={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title={editingRoom ? 'แก้ไขห้องเรียน' : 'เพิ่มห้องเรียน'}
        subtitle="ตัวอย่าง: ชั้นเรียน ป.1 ห้องเรียน 1 จะแสดงผลเป็น ป.1/1 (หรือใส่ 1-3 เพื่อสร้างหลายห้องพร้อมกัน)"
      >
        <form onSubmit={handleSaveRoom} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              เลือกชั้นเรียน (จาก Tab 1)
            </label>
            <select
              value={selectedGradeId}
              onChange={(e) => setSelectedGradeId(e.target.value)}
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82]"
            >
              {yearGrades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              ห้องเรียน <span className="text-[#D32F2F]">*</span>
            </label>
            <input
              type="text"
              value={roomCountOrNumber}
              onChange={(e) => setRoomCountOrNumber(e.target.value)}
              placeholder={editingRoom ? 'เช่น 1' : 'เช่น 1 หรือ 1-3'}
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82]"
              required
            />
            {selectedGradeId && roomCountOrNumber && (
              <p className="text-xs text-[#0C7C82] mt-1.5 font-medium">
                ตัวอย่างผลลัพธ์:{' '}
                {yearGrades.find((g) => g.id === selectedGradeId)?.name}/{roomCountOrNumber}
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">ลำดับการแสดงผล</label>
            <input
              type="number"
              min={1}
              value={roomSort}
              onChange={(e) => setRoomSort(Number(e.target.value) || 1)}
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#0C7C82]"
            />
          </div>
          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRoomModalOpen(false)}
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

      {/* Quick Order Edit Modal */}
      <Modal
        open={orderModalOpen}
        onClose={() => setOrderModalOpen(false)}
        title={orderTarget?.type === 'grade' ? 'แก้ไขลำดับชั้นเรียน' : 'แก้ไขลำดับห้องเรียน'}
        subtitle={
          orderTarget?.type === 'grade'
            ? orderTarget.item.name
            : orderTarget?.type === 'room'
            ? orderTarget.item.displayName
            : ''
        }
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveQuickOrder} className="space-y-4">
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
