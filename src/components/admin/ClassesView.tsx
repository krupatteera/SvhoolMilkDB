import React, { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, Layers, DoorOpen } from 'lucide-react';
import { AcademicYear, Classroom, GradeLevel } from '../../types';
import { confirmDelete, showWarning } from '../../utils/swal';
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

  const yearId = academicYear?.id || '';

  const yearGrades = useMemo(
    () =>
      gradeLevels
        .filter((g) => g.academicYearId === yearId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [gradeLevels, yearId]
  );

  const yearRooms = useMemo(
    () =>
      classrooms
        .filter((c) => c.academicYearId === yearId)
        .sort((a, b) => a.displayName.localeCompare(b.displayName, 'th')),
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
    setEditingGrade(null);
    setGradeName('');
    setGradeSort(yearGrades.length + 1);
    setGradeModalOpen(true);
  };

  const openEditGrade = (g: GradeLevel) => {
    setEditingGrade(g);
    setGradeName(g.name);
    setGradeSort(g.sortOrder);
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
        g.id === editingGrade.id ? { ...g, name: trimmed, sortOrder: gradeSort } : g
      );
      // Also update displayName of linked classrooms if grade name changed
      const updatedRooms = classrooms.map((c) =>
        c.gradeLevelId === editingGrade.id
          ? { ...c, displayName: `${trimmed}/${c.roomNumber}` }
          : c
      );
      setGradeModalOpen(false);
      await onSaveGradeLevels(updatedGrades);
      await onSaveClassrooms(updatedRooms);
    } else {
      const newGrade: GradeLevel = {
        id: generateId('gr'),
        academicYearId: yearId,
        name: trimmed,
        sortOrder: gradeSort,
      };
      updatedGrades = [...gradeLevels, newGrade];
      setGradeModalOpen(false);
      await onSaveGradeLevels(updatedGrades);
    }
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
      await onSaveClassrooms(classrooms.filter((r) => r.gradeLevelId !== g.id));
    }
  };

  // --- Tab 2: Classrooms ---
  const openAddRoom = () => {
    if (yearGrades.length === 0) {
      showWarning('ยังไม่มีข้อมูลชั้นเรียน', 'กรุณาเพิ่มชั้นเรียนใน Tab 1 ก่อนเพิ่มห้องเรียน');
      return;
    }
    setEditingRoom(null);
    setSelectedGradeId(yearGrades[0].id);
    setRoomCountOrNumber('1');
    setRoomModalOpen(true);
  };

  const openEditRoom = (room: Classroom) => {
    setEditingRoom(room);
    setSelectedGradeId(room.gradeLevelId);
    setRoomCountOrNumber(room.roomNumber);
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
          ? { ...c, gradeLevelId: grade.id, roomNumber: val, displayName }
          : c
      );
      setRoomModalOpen(false);
      await onSaveClassrooms(updated);
    } else {
      // Support entering single room number OR total rooms (e.g. if user enters "3", check if they want room 3 or 3 rooms? Let's support clear room number OR comma/range, OR better: if user enters a number N like 3 and no rooms exist yet, create rooms 1..N OR let user choose! Let's provide a mode or clear label: "จำนวนห้อง หรือ เลขห้อง")
      // Let's keep it exact to prompt: "โดยดึงข้อมูลจาก Tab 1 ชั้นเรียน แล้วมาเพิ่มจำนวนห้องจากชั้นเรียน เพื่อแสดงผลข้อมูล เช่น ชั้นเรียน = ป.1 ห้องเรียน = 1 จะแสดงผลเป็น ป.1/1"
      // Let's create room `grade.name/val` directly, and if they type e.g. `1-3` support creating 1, 2, 3 too!
      const newRooms: Classroom[] = [];
      const rangeMatch = val.match(/^(\d+)\s*-\s*(\d+)$/);
      if (rangeMatch) {
        const start = Number(rangeMatch[1]);
        const end = Number(rangeMatch[2]);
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
            });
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

  const handleDeleteRoom = async (room: Classroom) => {
    const ok = await confirmDelete(
      `ลบห้องเรียน ${room.displayName}?`,
      'คุณต้องการลบห้องเรียนนี้ใช่หรือไม่'
    );
    if (!ok) return;
    await onSaveClassrooms(classrooms.filter((c) => c.id !== room.id));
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
            เพิ่มชั้นเรียนใน Tab 1 จากนั้นเพิ่มห้องเรียนใน Tab 2 เพื่อแสดงผลเป็น เช่น ป.1/1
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
            <h3 className="text-sm font-bold text-slate-900">รายการชั้นเรียน</h3>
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
                  <th className="px-4 py-3 font-semibold w-24">ลำดับ</th>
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
                    return (
                      <tr key={g.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 tabular-nums text-slate-500">{idx + 1}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">{g.name}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                          {roomCount} ห้อง
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditGrade(g)}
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
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">รายการห้องเรียน</h3>
            <button
              type="button"
              onClick={openAddRoom}
              className="h-9 px-3.5 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มห้องเรียน</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FCFC] text-slate-600 text-xs border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold w-24">ลำดับ</th>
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
                    return (
                      <tr key={room.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 tabular-nums text-slate-500">{idx + 1}</td>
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
                            onClick={() => openEditRoom(room)}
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
    </div>
  );
};
