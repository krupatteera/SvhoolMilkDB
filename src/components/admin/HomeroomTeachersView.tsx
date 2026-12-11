import React, { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, UserPlus, Users, Search, X } from 'lucide-react';
import { AcademicYear, Classroom, HomeroomTeacher, Teacher } from '../../types';
import { confirmDelete, showWarning } from '../../utils/swal';
import { sortClassrooms } from '../../utils/sort';
import { Modal } from '../ui/Modal';
import { generateId } from '../../services/sheetsDb';

interface HomeroomTeachersViewProps {
  academicYear?: AcademicYear;
  classrooms: Classroom[];
  teachers: Teacher[];
  homeroomTeachers: HomeroomTeacher[];
  onSaveHomeroomTeachers: (allItems: HomeroomTeacher[]) => Promise<void>;
}

export const HomeroomTeachersView: React.FC<HomeroomTeachersViewProps> = ({
  academicYear,
  classrooms,
  teachers,
  homeroomTeachers,
  onSaveHomeroomTeachers,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedClassroomId, setSelectedClassroomId] = useState('');
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<string[]>([]);
  const [editingClassroomId, setEditingClassroomId] = useState<string | null>(null);
  const [teacherSearch, setTeacherSearch] = useState('');

  const yearId = academicYear?.id || '';

  const yearRooms = useMemo(
    () => sortClassrooms(classrooms.filter((c) => c.academicYearId === yearId)),
    [classrooms, yearId]
  );

  const yearTeachers = useMemo(
    () =>
      teachers
        .filter((t) => t.academicYearId === yearId)
        .sort((a, b) => a.orderNo - b.orderNo),
    [teachers, yearId]
  );

  const yearAssignments = useMemo(
    () => homeroomTeachers.filter((h) => h.academicYearId === yearId),
    [homeroomTeachers, yearId]
  );

  const assignedToOtherRoomIds = useMemo(() => {
    return new Set(
      yearAssignments
        .filter((a) => a.classroomId !== selectedClassroomId)
        .map((a) => a.teacherId)
    );
  }, [yearAssignments, selectedClassroomId]);

  const availableTeachers = useMemo(
    () => yearTeachers.filter((t) => !assignedToOtherRoomIds.has(t.id)),
    [yearTeachers, assignedToOtherRoomIds]
  );

  const filteredAvailableTeachers = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    if (!q) return availableTeachers;
    return availableTeachers.filter(
      (t) =>
        t.fullName.toLowerCase().includes(q) ||
        t.username.toLowerCase().includes(q)
    );
  }, [availableTeachers, teacherSearch]);

  if (!academicYear) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500">
        กรุณาเพิ่มและเลือกปีการศึกษาปัจจุบันในเมนู <strong>จัดการปีการศึกษา</strong> ก่อนกำหนดครูประจำชั้น
      </div>
    );
  }

  const openAddModal = () => {
    if (yearRooms.length === 0 || yearTeachers.length === 0) {
      showWarning(
        'ข้อมูลไม่เพียงพอ',
        'กรุณาเพิ่มข้อมูลห้องเรียนและข้อมูลครูก่อนกำหนดครูประจำชั้น'
      );
      return;
    }
    setEditingClassroomId(null);
    setTeacherSearch('');
    const firstUnassignedRoom = yearRooms.find(
      (r) => !yearAssignments.some((a) => a.classroomId === r.id)
    );
    const defaultRoom = firstUnassignedRoom?.id || yearRooms[0].id;
    setSelectedClassroomId(defaultRoom);
    const existingIds = yearAssignments
      .filter((a) => a.classroomId === defaultRoom)
      .map((a) => a.teacherId);
    setSelectedTeacherIds(existingIds);
    setModalOpen(true);
  };

  const openEditModal = (classroomId: string) => {
    setEditingClassroomId(classroomId);
    setTeacherSearch('');
    setSelectedClassroomId(classroomId);
    const existingIds = yearAssignments
      .filter((a) => a.classroomId === classroomId)
      .map((a) => a.teacherId);
    setSelectedTeacherIds(existingIds);
    setModalOpen(true);
  };

  const handleRoomSelectionChange = (newRoomId: string) => {
    setSelectedClassroomId(newRoomId);
    const existingIds = yearAssignments
      .filter((a) => a.classroomId === newRoomId)
      .map((a) => a.teacherId);
    setSelectedTeacherIds(existingIds);
  };

  const toggleTeacher = (teacherId: string) => {
    setSelectedTeacherIds((prev) =>
      prev.includes(teacherId) ? prev.filter((id) => id !== teacherId) : [...prev, teacherId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassroomId) {
      await showWarning('กรุณาเลือกห้องเรียน');
      return;
    }
    if (selectedTeacherIds.length === 0) {
      await showWarning('กรุณาเลือกครูประจำชั้นอย่างน้อย 1 คน');
      return;
    }

    const others = homeroomTeachers.filter(
      (h) => !(h.academicYearId === yearId && h.classroomId === selectedClassroomId)
    );
    const created: HomeroomTeacher[] = selectedTeacherIds.map((teacherId) => ({
      id: generateId('hr'),
      academicYearId: yearId,
      classroomId: selectedClassroomId,
      teacherId,
    }));

    setModalOpen(false);
    await onSaveHomeroomTeachers([...others, ...created]);
  };

  const handleRemoveSingleTeacher = async (assignment: HomeroomTeacher, teacherName: string, roomName: string) => {
    const ok = await confirmDelete(
      `นำครู "${teacherName}" ออกจาก ${roomName}?`,
      'ต้องการลบครูประจำชั้นท่านนี้ออกจากห้องเรียนใช่หรือไม่'
    );
    if (!ok) return;
    await onSaveHomeroomTeachers(homeroomTeachers.filter((h) => h.id !== assignment.id));
  };

  const handleDeleteClassroomAssignments = async (room: Classroom) => {
    const ok = await confirmDelete(
      `ลบครูประจำชั้นทั้งหมดของ ${room.displayName}?`,
      'รายชื่อครูประจำชั้นทั้งหมดในห้องนี้จะถูกยกเลิก'
    );
    if (!ok) return;
    await onSaveHomeroomTeachers(
      homeroomTeachers.filter(
        (h) => !(h.academicYearId === yearId && h.classroomId === room.id)
      )
    );
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            กำหนดครูประจำชั้น · ปีการศึกษา {academicYear.name}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            สามารถเลือกครูประจำชั้นได้มากกว่า 1 คนต่อ 1 ห้องเรียน (ครูที่ถูกกำหนดประจำชั้นแล้วจะไม่แสดงซ้ำในห้องอื่น)
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="h-10 px-4 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>กำหนดครูประจำชั้น</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FCFC] text-slate-600 text-xs border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold w-36">ชั้นเรียน / ห้อง</th>
                <th className="px-4 py-3 font-semibold">ครูประจำชั้น (รองรับหลายคน)</th>
                <th className="px-4 py-3 font-semibold w-28 text-center">จำนวนครู</th>
                <th className="px-4 py-3 font-semibold text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {yearRooms.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-400">
                    ยังไม่มีข้อมูลห้องเรียนในปีการศึกษา {academicYear.name}
                  </td>
                </tr>
              ) : (
                yearRooms.map((room) => {
                  const roomAssignments = yearAssignments.filter((a) => a.classroomId === room.id);
                  return (
                    <tr key={room.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 font-bold text-slate-900">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold bg-[#35B4B0]/15 text-[#0C7C82]">
                          {room.displayName}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {roomAssignments.length === 0 ? (
                          <span className="text-xs text-slate-400">ยังไม่ได้กำหนดครูประจำชั้น</span>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {roomAssignments.map((assign, idx) => {
                              const teacher = yearTeachers.find((t) => t.id === assign.teacherId);
                              if (!teacher) return null;
                              return (
                                <span
                                  key={assign.id}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-medium text-slate-800"
                                >
                                  <span className="text-[#0C7C82] font-bold">
                                    ครูคนที่ {idx + 1}:
                                  </span>
                                  <span>{teacher.fullName}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveSingleTeacher(
                                        assign,
                                        teacher.fullName,
                                        room.displayName
                                      )
                                    }
                                    className="ml-1 text-slate-400 hover:text-[#D32F2F] cursor-pointer"
                                    title="นำครูท่านนี้ออก"
                                  >
                                    ×
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center tabular-nums font-semibold text-slate-700">
                        {roomAssignments.length} คน
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(room.id)}
                          className="p-2 rounded-lg text-slate-600 hover:text-[#0C7C82] hover:bg-[#35B4B0]/12 cursor-pointer"
                          title="แก้ไข / เพิ่มครูประจำชั้น"
                        >
                          {roomAssignments.length > 0 ? (
                            <Pencil className="w-4 h-4" />
                          ) : (
                            <UserPlus className="w-4 h-4" />
                          )}
                        </button>
                        {roomAssignments.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteClassroomAssignments(room)}
                            className="p-2 rounded-lg text-slate-600 hover:text-[#D32F2F] hover:bg-[#EF5350]/12 cursor-pointer"
                            title="ลบครูประจำชั้นทั้งหมดในห้องนี้"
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

      {/* Assign Multiple Teachers Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingClassroomId ? 'แก้ไขครูประจำชั้น' : 'กำหนดครูประจำชั้น'}
        subtitle="เลือกห้องเรียนและติ๊กเลือกครูประจำชั้น (เลือกได้มากกว่า 1 คน)"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">ห้องเรียน</label>
            <select
              value={selectedClassroomId}
              disabled={Boolean(editingClassroomId)}
              onChange={(e) => handleRoomSelectionChange(e.target.value)}
              className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82] disabled:bg-slate-50"
            >
              {yearRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.displayName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#0C7C82]" />
                <span>เลือกครูประจำชั้น (เลือกแล้ว {selectedTeacherIds.length} คน)</span>
              </label>
            </div>
            <div className="relative mb-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={teacherSearch}
                onChange={(e) => setTeacherSearch(e.target.value)}
                placeholder="ค้นหาชื่อครู หรือ @username..."
                className="w-full h-9 pl-9 pr-8 border border-slate-200 rounded-lg text-sm text-slate-800 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#0C7C82]"
              />
              {teacherSearch && (
                <button
                  type="button"
                  onClick={() => setTeacherSearch('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
              {availableTeachers.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-400">
                  ครูทุกคนในปีการศึกษา {academicYear.name} ถูกกำหนดเป็นครูประจำชั้นห้องอื่นครบแล้ว
                </div>
              ) : filteredAvailableTeachers.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-400">
                  ไม่พบรายชื่อครูที่ตรงกับ &ldquo;{teacherSearch}&rdquo;
                </div>
              ) : (
                filteredAvailableTeachers.map((teacher) => {
                  const checked = selectedTeacherIds.includes(teacher.id);
                  return (
                    <label
                      key={teacher.id}
                      className={`flex items-center justify-between px-3.5 py-2.5 cursor-pointer transition-colors ${
                        checked ? 'bg-[#35B4B0]/10' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTeacher(teacher.id)}
                          className="w-4 h-4 accent-[#0C7C82] rounded"
                        />
                        <div>
                          <div className="text-sm font-semibold text-slate-800">
                            {teacher.fullName}
                          </div>
                          <div className="text-xs text-slate-400">@{teacher.username}</div>
                        </div>
                      </div>
                      {checked && (
                        <span className="text-xs font-bold text-[#0C7C82]">
                          ครูคนที่ {selectedTeacherIds.indexOf(teacher.id) + 1}
                        </span>
                      )}
                    </label>
                  );
                })
              )}
            </div>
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
              บันทึกครูประจำชั้น
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
